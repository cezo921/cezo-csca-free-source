import { mockChineseFormats, mockModuleFloor, mockModules, sources, subjects } from '../public/catalog.mjs';
import { readOfficialUpdates, readScholarshipUpdates, syncOfficialUpdates, syncScholarshipUpdates } from './official-updates.mjs';
import { accountRoute, learningRoute, wrongQuestions } from './learning.mjs';
import { teacherAdmin, teacherRoute } from './review.mjs';
import { isSitePage, publicPage } from './public-pages.mjs';
import { googleRoute, googleSettings } from './google-auth.mjs';
import { manageMembers, memberAuth } from './member-auth.mjs';
import { siteAppearance } from './site-appearance.mjs';
import { learningApi, privacyRoute, privacySafeApi, privacyState } from './privacy.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const maxQuestions = 8;
const sessionAge = 365 * 24 * 60 * 60;
const questionFields = 'id, subject, status, version, content_revision, content, updated';
const openAccountEndpoints = new Set([
  'GET /api/account/status', 'GET /api/site-appearance', 'GET /api/account/google/callback',
  'POST /api/account/signin', 'POST /api/account/signup', 'POST /api/account/google/start',
  'POST /api/account/login', 'POST /api/account/logout',
]);
const protectedAssets = new Set(['/app.mjs','/curriculum.mjs','/library.mjs','/flashcards.mjs']);
const security = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function fail(status, message) {
  throw new RequestError(status, message);
}

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: {
    ...security, 'Cache-Control': 'no-store', ...headers,
  } });
}

function notFound() {
  fail(404, 'Không tìm thấy nội dung này.');
}

function readCookie(request) {
  const value = request.headers.get('Cookie')?.match(/(?:^|;\s*)cezo_session=([^;]*)/)?.[1];
  return uuid.test(value ?? '') ? value : null;
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

function setCookie(request, name, value, age = sessionAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return name + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + secure;
}

async function tokenHash(token) {
  return Array.from(await digest(token), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function identify(request, db, create = false) {
  const access = request.headers.get('Cookie')?.match(/(?:^|;\s*)cezo_account=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (access) {
    const session = await db.prepare(`SELECT s.owner,s.auth_method,s.password_session,g.email,p.display_name,p.role,c.username FROM student_sessions s
      JOIN student_profiles p ON p.owner=s.owner
      LEFT JOIN student_google_accounts g ON g.owner=s.owner
      LEFT JOIN member_credentials c ON c.owner=s.owner
      WHERE s.token_hash = ? AND s.expires > ?`)
      .bind(await tokenHash(access), Date.now()).first();
    if (session) {
      const authMethod = session.password_session ? 'password' : session.auth_method;
      return { owner: session.owner, headers: {}, account: true, access, authMethod,
        email:session.email,displayName:session.display_name,username:session.username,role:authMethod === 'recovery' ? 'member' : session.role };
    }
  }
  let prior = readCookie(request);
  let owner = prior && await tokenHash(prior);
  if (owner && await db.prepare('SELECT owner FROM student_profiles WHERE owner = ?').bind(owner).first()) {
    prior = null;
    owner = null;
  }
  if (!prior && !create) return null;
  const token = prior ?? crypto.randomUUID();
  return { owner: owner ?? await tokenHash(token), headers: prior ? {} : {
    'Set-Cookie': setCookie(request, 'cezo_session', token),
  }, account: false };
}

async function bodyOf(request,limit = 24_000) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
    fail(415, 'Yêu cầu phải dùng dữ liệu JSON.');
  }
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'Thiếu dữ liệu.');
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      fail(413, 'Dữ liệu quá dài.');
    }
    text += decoder.decode(value, { stream: true });
  }
  let value;
  try { value = JSON.parse(text + decoder.decode()); }
  catch { fail(400, 'Dữ liệu JSON không hợp lệ.'); }
  if (!value || Array.isArray(value) || typeof value !== 'object') fail(400, 'Dữ liệu không hợp lệ.');
  return value;
}

function question(row) {
  const { content, ...fields } = row;
  return { ...JSON.parse(content), ...fields };
}

function studentAttempt(row) {
  const answers = JSON.parse(row.answers);
  const finished = row.finished !== null;
  const items = JSON.parse(row.items).map(({ answer, explanation, translations, ...prompt }) =>
    finished ? { ...prompt, answer, explanation, translations, correct: answers[prompt.id] === answer } : prompt,
  );
  return {
    id: row.id, subject: row.subject, mode: row.mode, kind: row.kind, created: row.created, deadline: row.deadline,
    finished: row.finished, score: row.score, total: row.total, items, answers, marked: Object.keys(JSON.parse(row.marked ?? '{}')), serverNow: Date.now(),
  };
}

function finishAttempt(db, id, owner) {
  return db.prepare(`UPDATE attempts SET finished = ?, score = (
    SELECT count(*) FROM json_each(items) item JOIN json_each(answers) recorded
      ON recorded.key = json_extract(item.value, '$.id')
     AND recorded.value = json_extract(item.value, '$.answer')
  ) WHERE id = ? AND owner = ? AND finished IS NULL`).bind(Date.now(), id, owner).run();
}

async function getAttempt(db, id, owner) {
  const read = db.prepare('SELECT * FROM attempts WHERE id = ? AND owner = ?').bind(id, owner);
  const row = await read.first();
  if (!row) notFound();
  if (row.finished === null && row.deadline !== null && row.deadline <= Date.now()) {
    await finishAttempt(db, id, owner);
    return read.first();
  }
  return row;
}

async function start(request, db) {
  const body = await bodyOf(request);
  const subject = subjects.find(({ id }) => id === body.subject);
  const kind = body.mode;
  const fullMock = kind === 'mock' || kind === 'simulation';
  if (!subject || !['practice', 'timed', 'mock', 'simulation', 'diagnostic', 'mistakes', 'similar', 'saved'].includes(kind)) fail(400, 'Chọn môn và chế độ hợp lệ.');
  const chinese = ['humanities', 'stem'].includes(subject.id);
  const language = body.language ?? (chinese ? 'zh' : 'en');
  const level = body.level ?? '';
  const topic = body.topic ?? '';
  if (!(chinese ? ['zh'] : ['en','zh']).includes(language) || !['','basic','core','advanced'].includes(level)
    || typeof topic !== 'string' || topic.length > 100 || ((fullMock || kind === 'diagnostic') && (topic || level))) {
    fail(400,'Bộ lọc của bài luyện không hợp lệ.');
  }
  const { owner, headers } = await identify(request, db, true);
  const mode = kind === 'timed' || fullMock ? 'timed' : 'practice';
  let similarTo = null;
  if (kind === 'similar') {
    if (!uuid.test(body.attempt ?? '') || typeof body.question !== 'string') fail(400,'Thiếu câu hỏi gốc.');
    const old = await getAttempt(db, body.attempt, owner);
    if (!old.finished || old.subject !== subject.id) notFound();
    similarTo = JSON.parse(old.items).find(({ id }) => id === body.question);
    if (!similarTo) notFound();
  }
  const naturalLanguage = language === (chinese ? 'zh' : 'en');
  const track = ['practice','timed'].includes(kind) && naturalLanguage && !level && !topic
    ? '' : JSON.stringify([kind, language, level, topic, similarTo?.id]);
  const existing = db.prepare('SELECT * FROM attempts WHERE owner = ? AND subject = ? AND mode = ? AND track = ? AND finished IS NULL')
    .bind(owner, subject.id, mode, track);
  const open = await existing.first();
  if (open?.deadline != null && open.deadline <= Date.now()) await finishAttempt(db, open.id, owner);
  else if (open) return json(studentAttempt(open), 200, headers);
  const size = fullMock ? subject.count : kind === 'diagnostic' ? 10 : maxQuestions;
  const restricted = ['mistakes','saved'].includes(kind);
  const selected = kind === 'mistakes' ? (await wrongQuestions(db, owner, subject.id)).filter(({ available }) => available).map(({ id }) => id)
    : kind === 'saved' ? (await db.prepare(`SELECT question_id AS id FROM bookmarks JOIN questions ON questions.id = question_id
      WHERE bookmarks.owner = ? AND questions.subject = ? AND questions.status = 'published'
      ORDER BY bookmarks.created DESC LIMIT 100`).bind(owner,subject.id).all()).results.map(({ id }) => id) : [];
  if (restricted && !selected.length) fail(409, 'Chưa có câu đang mở trong sổ cho môn này.');
  const modules = fullMock ? (chinese ? mockChineseFormats : mockModules[subject.id]) : null;
  const moduleFloor = chinese ? 1 : mockModuleFloor;
  const moduleLookup = modules?.flatMap((topics,index) => topics.map((name) => [name,index]));
  // Keep syllabus floors first and avoid oversampling foundational variants.
  const difficultyTargets = chinese ? {basic:16,core:44,advanced:20} : {basic:10,core:28,advanced:10};
  const selection = fullMock ? `
    SELECT * FROM (
      SELECT ranked.*, row_number() OVER (PARTITION BY difficulty ORDER BY
        CASE WHEN module_rank <= ? AND module IS NOT NULL THEN 0 ELSE 1 END, family_rank, random()) AS difficulty_rank
      FROM ranked
    ) ORDER BY CASE WHEN module_rank <= ? AND module IS NOT NULL THEN 0 ELSE 1 END,
      CASE WHEN difficulty='basic' AND difficulty_rank > ? THEN 1 ELSE 0 END,
      family_rank, CASE WHEN difficulty_rank <= json_extract(?, '$.' || difficulty) THEN 0 ELSE 1 END, random() LIMIT ?`
    : 'SELECT * FROM ranked ORDER BY family_rank, random() LIMIT ?';
  const count = similarTo ? 4 : size;
  const selectionParameters = fullMock ? [moduleFloor,moduleFloor,difficultyTargets.basic,JSON.stringify(difficultyTargets),count] : [count];
  const { results } = await db.prepare(`WITH eligible AS (
    SELECT ${questionFields}, coalesce(json_extract(content,'$.level'),'core') AS difficulty, row_number() OVER (
      PARTITION BY coalesce(json_extract(content, '$.family'), id) ORDER BY random()
    ) AS family_rank FROM questions WHERE subject = ? AND status = 'published'
    AND (? = 0 OR json_type(content, '$.zh') = 'text') AND (? = '' OR json_extract(content, '$.topic') = ?)
    AND (? = '' OR coalesce(json_extract(content, '$.level'), 'core') = ?)
    AND (? = '' OR id != ?)
    AND (? = '' OR (CASE WHEN ? = 1 THEN json_extract(content, '$.family') ELSE json_extract(content, '$.topic') END) = ?)
    AND (? = 0 OR id IN (SELECT value FROM json_each(?)))
  ), module_topics AS (
    SELECT json_extract(value,'$[0]') AS topic, json_extract(value,'$[1]') AS module FROM json_each(?)
  ), ranked AS (
    SELECT eligible.*, module, row_number() OVER (PARTITION BY module ORDER BY family_rank,random()) AS module_rank
    FROM eligible LEFT JOIN module_topics ON module_topics.topic=json_extract(content,'$.topic')
  ), picked AS (
    ${selection}
  ) SELECT picked.*, EXISTS (
    SELECT 1 FROM teacher_reviews r WHERE r.question_id=picked.id AND r.content_revision=picked.content_revision
    GROUP BY r.question_id HAVING sum(r.verdict='approve')>0 AND sum(r.verdict='revise')=0
  ) AS teacher_reviewed FROM picked`).bind(
    subject.id, language === 'zh' && !chinese ? 1 : 0, topic, topic, level, level,
    similarTo?.id ?? '', similarTo?.id ?? '', similarTo?.family ?? similarTo?.topic ?? '', similarTo?.family ? 1 : 0,
    similarTo?.family ?? similarTo?.topic ?? '', restricted ? 1 : 0, JSON.stringify(selected),
    JSON.stringify(moduleLookup ?? []), ...selectionParameters,
  ).all();
  if (!results.length) fail(409, 'Không có câu hỏi phù hợp với bộ lọc đã chọn. Hãy đổi chủ đề, độ khó hoặc ngôn ngữ.');
  if (fullMock && results.length !== size) fail(409, 'Ngân hàng hiện chưa đủ câu cho đề thi đủ thời lượng bằng ngôn ngữ đã chọn.');
  if (modules?.some((_,index) => results.filter(({module}) => module === index).length < moduleFloor)) {
    fail(409, 'Ngân hàng chưa đủ câu theo từng mảng đề cương để tạo đề thi thử cho ngôn ngữ này.');
  }
  if (fullMock) {
    for (let i = results.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [results[i],results[j]] = [results[j],results[i]];
    }
  }
  const items = results.map(({ id, content, teacher_reviewed }) => {
    const { zh, ...item } = JSON.parse(content);
    if (fullMock) {
      const order = item.options.map((_option, index) => index);
      for (let i = order.length - 1; i > 0; i--) {
        const swap = Math.floor(Math.random()*(i+1));
        [order[i],order[swap]] = [order[swap],order[i]];
      }
      const options = order.map((index) => item.options[index]);
      item.answer = order.indexOf(item.answer);
      item.options = options;
    }
    const translations = typeof zh === 'string' && !chinese ? { en: item.prompt, zh } : undefined;
    return { id, ...item, prompt: language === 'zh' && !chinese ? zh : item.prompt, language, translations, teacherReviewed:Boolean(teacher_reviewed) };
  });
  const now = Date.now();
  const deadline = mode === 'timed' ? now + Math.round(subject.minutes * items.length / subject.count * 60_000) : null;
  const id = crypto.randomUUID();
  await db.prepare(`INSERT OR IGNORE INTO attempts (id, owner, subject, mode, created, deadline, total, items, track, kind)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, owner, subject.id, mode, now, deadline, items.length, JSON.stringify(items), track, kind).run();
  const active = await existing.first();
  return json(studentAttempt(active ?? await getAttempt(db, id, owner)), 200, headers);
}

async function attemptRoute(request, db, id, action) {
  const session = await identify(request, db);
  if (!session) notFound();
  const { owner } = session;
  if (request.method === 'GET' && !action) return json(studentAttempt(await getAttempt(db, id, owner)));
  if (request.method === 'POST' && action === 'finish') {
    const row = await getAttempt(db, id, owner);
    if (row.kind === 'simulation') {
      if (row.finished === null) fail(409, 'Bài mô phỏng sẽ tự nộp khi hết giờ.');
      return json(studentAttempt(row));
    }
    await finishAttempt(db, id, owner);
    return json(studentAttempt(await getAttempt(db, id, owner)));
  }
  if (request.method === 'POST' && action === 'report') {
    const row = await getAttempt(db,id,owner);
    const body = await bodyOf(request);
    if (!row.finished || !JSON.parse(row.items).some((item) => item.id === body.question)) notFound();
    if (!['answer','wording','translation','other'].includes(body.reason) || typeof body.note !== 'string' || body.note.trim().length > 500) {
      fail(400,'Chọn loại lỗi và ghi chú tối đa 500 ký tự.');
    }
    await db.prepare(`INSERT OR IGNORE INTO question_reports (id,owner,attempt_id,question_id,reason,note,created)
      VALUES (?,?,?,?,?,?,?)`).bind(crypto.randomUUID(),owner,id,body.question,body.reason,body.note.trim(),Date.now()).run();
    return json({ received: true });
  }
  if (request.method === 'PUT' && action === 'mark') {
    const body = await bodyOf(request);
    const row = await getAttempt(db,id,owner);
    if (typeof body.marked !== 'boolean' || !JSON.parse(row.items).some((item) => item.id === body.question)) {
      fail(400,'Câu cần đánh dấu không hợp lệ.');
    }
    const key = '$.' + body.question;
    const next = await db.prepare(`UPDATE attempts SET marked = CASE WHEN ?=1
      THEN json_set(marked,?,1) ELSE json_remove(marked,?) END
      WHERE id=? AND owner=? AND finished IS NULL AND (deadline IS NULL OR deadline>?)
      RETURNING marked`).bind(Number(body.marked),key,key,id,owner,Date.now()).first();
    if (!next) fail(409,'Bài đã kết thúc.');
    return json({ marked:Object.keys(JSON.parse(next.marked)) });
  }
  if (request.method !== 'PUT' || action !== 'answer') notFound();
  const body = await bodyOf(request);
  const row = await getAttempt(db, id, owner);
  const item = JSON.parse(row.items).find(({ id: itemId }) => itemId === body.question);
  if (!item || !Number.isInteger(body.answer) || body.answer < 0 || body.answer >= item.options.length) {
    fail(400, 'Đáp án hoặc câu hỏi không hợp lệ.');
  }
  const result = await db.prepare(`UPDATE attempts SET answers = json_set(answers, ?, ?)
    WHERE id = ? AND owner = ? AND finished IS NULL AND (deadline IS NULL OR deadline > ?)`)
    .bind('$.' + item.id, body.answer, id, owner, Date.now()).run();
  if (!result.meta.changes) fail(409, 'Bài đã kết thúc. Hãy tải lại để xem kết quả.');
  if (new URL(request.url).searchParams.has('compact')) {
    const saved = await db.prepare('SELECT answers, finished FROM attempts WHERE owner = ? AND id = ?').bind(owner,id).first();
    return json({ answers: JSON.parse(saved.answers), finished: saved.finished, serverNow: Date.now() });
  }
  return json(studentAttempt(await getAttempt(db, id, owner)));
}

async function requireAdmin(request, env) {
  const session = await identify(request,env.DB);
  if (session?.role === 'admin') return;
  const configured = env.ADMIN_TOKEN;
  const token = request.headers.get('Authorization')?.match(/^Bearer (.{1,200})$/)?.[1];
  if (session?.account && !token) fail(403,'Tài khoản chưa có quyền quản trị.');
  if (typeof configured !== 'string' || configured.length < 32) {
    fail(503, 'Quản trị chưa được cấu hình.');
  }
  if (!token) fail(401, 'Cần khóa quản trị hợp lệ.');
  const [actual, expected] = await Promise.all([digest(token), digest(configured)]);
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  if (diff) fail(401, 'Khóa quản trị không hợp lệ.');
}

function parseQuestion(body) {
  const subject = subjects.find(({ id }) => id === body.subject);
  const clean = (value, max, min = 1) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
  if (!subject || !['draft', 'published', 'archived'].includes(body.status)
    || !clean(body.topic, 100) || !clean(body.prompt, 1800, 5) || !clean(body.explanation, 1800, 8)
    || !clean(body.origin, 250, 8) || !Array.isArray(body.options) || body.options.length !== 4
    || body.options.some((value) => !clean(value, 350)) || new Set(body.options.map((value) => value.trim())).size !== 4
    || !Number.isInteger(body.answer) || body.answer < 0 || body.answer > 3
    || typeof body.source !== 'string' || body.source !== subject.source || !Object.hasOwn(sources, body.source)) {
    fail(400, 'Kiểm tra môn, chủ đề, bốn lựa chọn khác nhau, đáp án, lời giải và ghi chú biên soạn.');
  }
  const { topic, prompt, options, answer, explanation, source, origin, level, zh, family } = body;
  if (level !== undefined && !['basic','core','advanced'].includes(level)) fail(400,'Mức độ câu hỏi không hợp lệ.');
  if (zh && (!clean(zh,1800,3) || ['humanities','stem'].includes(subject.id))) fail(400,'Bản câu hỏi tiếng Trung không hợp lệ.');
  if (family !== undefined && (typeof family !== 'string' || !/^[a-z0-9-]{1,50}$/.test(family))) fail(400,'Nhóm câu hỏi không hợp lệ.');
  return JSON.stringify({
    topic: topic.trim(), prompt: prompt.trim(), options: options.map((value) => value.trim()),
    answer, explanation: explanation.trim(), source, origin: origin.trim(), level: level ?? 'core',
    ...(zh && { zh: zh.trim() }), ...(family && { family }),
  });
}

function sameQuestion(previous, next) {
  const fields = ['topic','prompt','options','answer','explanation','source','origin','level','zh','family'];
  const read = (question,field) => question[field] ?? (field === 'level' ? 'core' : null);
  return fields.every((field) => JSON.stringify(read(previous,field)) === JSON.stringify(read(next,field)));
}

async function adminRoute(request, env, id) {
  await requireAdmin(request, env);
  const db = env.DB;
  if (request.method === 'GET' && !id) {
    const url = new URL(request.url);
    const after = url.searchParams.get('after') || '';
    const subject = (url.searchParams.get('subject') ?? '').slice(0,20);
    const status = (url.searchParams.get('status') ?? '').slice(0,20);
    const search = (url.searchParams.get('search') ?? '').trim().slice(0,100);
    const { results } = await db.prepare(`SELECT ${questionFields} FROM questions WHERE id > ?
      AND (?='' OR subject=?) AND (?='' OR status=?)
      AND (?='' OR instr(lower(json_extract(content,'$.prompt')),lower(?))>0 OR instr(lower(json_extract(content,'$.topic')),lower(?))>0)
      ORDER BY id LIMIT 51`).bind(after,subject,subject,status,status,search,search,search).all();
    const items = results.slice(0, 50).map(question);
    return json({ questions: items, next: results.length > 50 ? items.at(-1).id : null });
  }
  if (request.method === 'GET' && id) {
    const row = await db.prepare(`SELECT ${questionFields} FROM questions WHERE id = ?`).bind(id).first();
    if (!row) notFound();
    return json(question(row));
  }
  if (request.method === 'POST' && !id) {
    const body = await bodyOf(request);
    const content = parseQuestion(body);
    if (body.status !== 'draft') fail(400, 'Câu mới phải được lưu nháp trước.');
    await ensureUnique(db,body.subject,body.prompt);
    const newId = crypto.randomUUID();
    await db.prepare('INSERT INTO questions (id, subject, status, content, updated) VALUES (?, ?, ?, ?, ?)')
      .bind(newId, body.subject, body.status, content, Date.now()).run();
    return json({ id: newId }, 201);
  }
  if (request.method === 'PUT' && id) {
    const body = await bodyOf(request);
    const content = parseQuestion(body);
    if (!Number.isSafeInteger(body.version) || body.version < 1) fail(400, 'Thiếu phiên bản câu hỏi.');
    const existing = await db.prepare('SELECT subject,content FROM questions WHERE id=? AND version=?').bind(id,body.version).first();
    if (!existing) fail(409,'Câu hỏi đã thay đổi. Tải lại danh sách rồi thử lại.');
    await ensureUnique(db,body.subject,body.prompt,id);
    const changed = existing.subject !== body.subject || !sameQuestion(JSON.parse(existing.content),JSON.parse(content));
    const result = await db.prepare(`UPDATE questions SET subject=?,status=?,content=?,updated=?,version=version+1,
      content_revision=content_revision+?
      WHERE id=? AND version=? AND (? != 'published' OR ?=1 OR NOT EXISTS (
        SELECT 1 FROM teacher_reviews WHERE question_id=questions.id AND content_revision=questions.content_revision AND verdict='revise'
      ))`).bind(body.subject,body.status,changed ? content : existing.content,Date.now(),Number(changed),id,body.version,
      body.status,Number(changed)).run();
    if (!result.meta.changes) fail(409,'Câu hỏi vừa thay đổi hoặc đang có yêu cầu sửa. Tải lại và cập nhật nội dung trước khi mở.');
    return json({ id });
  }
  notFound();
}

async function ensureUnique(db,subject,prompt,id = '') {
  const match = await db.prepare(`SELECT id FROM questions
    WHERE subject = ? AND lower(trim(json_extract(content,'$.prompt'))) = lower(trim(?)) AND id != ?`)
    .bind(subject,prompt,id).first();
  if (match) fail(409,'Trong ngân hàng đã có câu hỏi giống hệt.');
}

async function editorialRoute(request,env,pathname) {
  await requireAdmin(request,env);
  const { DB:db } = env;
  if (pathname === '/api/admin/overview' && request.method === 'GET') {
    const [questions,activity] = await Promise.all([
      db.prepare('SELECT status,count(*) AS count FROM questions GROUP BY status').all(),
      db.prepare(`SELECT
        (SELECT count(*) FROM question_reports WHERE state='open') AS openReports,
        (SELECT count(*) FROM reviewers WHERE revoked IS NULL) AS activeReviewers,
        (SELECT count(*) FROM student_profiles) AS profiles,
        (SELECT count(*) FROM student_google_accounts) AS googleProfiles`).first(),
    ]);
    return json({questions:questions.results,...activity});
  }
  if (pathname === '/api/admin/import' && request.method === 'POST') {
    const { questions } = await bodyOf(request);
    if (!Array.isArray(questions) || !questions.length || questions.length > 20) fail(400,'Mỗi lượt nhập cần 1–20 câu.');
    const rows = questions.map((item) => {
      if (!item || typeof item !== 'object') fail(400, 'Câu nhập không hợp lệ.');
      const content = parseQuestion({ ...item, status:'draft', source:subjects.find(({ id }) => id === item.subject)?.source });
      return { id:crypto.randomUUID(), subject:item.subject, prompt:item.prompt.trim(), content };
    });
    const keys = rows.map(({ subject,prompt }) => subject + ':' + prompt.toLowerCase());
    if (new Set(keys).size !== rows.length) fail(409,'Tệp có câu hỏi trùng nhau.');
    await Promise.all(rows.map(({ subject,prompt }) => ensureUnique(db,subject,prompt)));
    const now = Date.now();
    await db.batch(rows.map(({ id,subject,content }) => db.prepare(
      "INSERT INTO questions (id,subject,status,content,updated) VALUES (?,?,'draft',?,?)",
    ).bind(id,subject,content,now)));
    return json({ count:rows.length },201);
  }
  if (pathname === '/api/admin/editorial' && request.method === 'GET') {
    const [queue,log,counts] = await Promise.all([
      db.prepare(`SELECT id, attempt_id, question_id, reason, note, state, created
        FROM question_reports ORDER BY state='open' DESC, created DESC LIMIT 50`).all(),
      db.prepare('SELECT item,action,version,created FROM editorial_log ORDER BY id DESC LIMIT 50').all(),
      db.prepare('SELECT status,count(*) AS count FROM questions GROUP BY status').all(),
    ]);
    return json({ reports:queue.results, log:log.results, counts:counts.results });
  }
  const match = pathname.match(/^\/api\/admin\/reports\/([a-f0-9-]+)$/);
  if (match && uuid.test(match[1]) && request.method === 'PUT') {
    const { state } = await bodyOf(request);
    if (!['open','resolved'].includes(state)) fail(400,'Trạng thái báo lỗi không hợp lệ.');
    const update = await db.prepare('UPDATE question_reports SET state = ? WHERE id = ?').bind(state,match[1]).run();
    if (!update.meta.changes) notFound();
    return json({ saved:true });
  }
  notFound();
}

async function api(request, env, url) {
  const { pathname } = url;
  const { method } = request;
  if (method !== 'GET') {
    const origin = request.headers.get('Origin');
    if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
      fail(403, 'Yêu cầu khác nguồn bị từ chối.');
    }
  }
  const privacyEnforced = env.CEZO_PRIVACY_ENFORCE === 'true';
  if (privacySafeApi(pathname)) return privacyRoute(request,env.DB,url,{json,fail,notFound,bodyOf,identify});
  if (env.CEZO_REQUIRE_ACCOUNT === 'true' && !openAccountEndpoints.has(`${method} ${pathname}`)) {
    const session = await identify(request,env.DB);
    if (!session?.account || session.authMethod === 'recovery') fail(401,'Vui lòng đăng nhập.');
    if (privacyEnforced) {
      const consent = await privacyState(env.DB,session.owner);
      if (!consent.account || (learningApi(pathname) && !consent.learning)) {
        return json({error:'Bạn có thể cập nhật lựa chọn trong trang Quản lý dữ liệu.',privacy:'/quyen-rieng-tu/du-lieu'},403);
      }
    }
  }
  if (pathname === '/api/catalog' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT subject,topic,count,zh FROM question_inventory ORDER BY topic').all();
    const counts = {}, translations = {}, topics = {};
    for (const row of results) {
      counts[row.subject] = (counts[row.subject] ?? 0) + row.count;
      translations[row.subject] = (translations[row.subject] ?? 0) + row.zh;
      (topics[row.subject] ??= []).push({ topic: row.topic, count: row.count });
    }
    return json({ counts, translations, topics, maxQuestions });
  }
  if (pathname === '/api/official-updates' && method === 'GET') return json(await readOfficialUpdates(env.DB));
  if (pathname === '/api/scholarship-updates' && method === 'GET') return json(await readScholarshipUpdates(env.DB));
  if (pathname === '/api/account/status' && method === 'GET') {
    const session = await identify(request,env.DB);
    const googleEnabled = Boolean(googleSettings(env,url));
    return json({signedIn:Boolean(session?.account),googleEnabled,authMethod:session?.authMethod ?? null,
      email:session?.authMethod === 'google' ? session.email : null,displayName:session?.displayName ?? '',
      username:session?.username ?? null,role:session?.role ?? null,
      ...(privacyEnforced && session?.account && session.authMethod !== 'recovery'
        ? {privacy:await privacyState(env.DB,session.owner)} : {})});
  }
  const accountHttp = { json,fail,notFound,bodyOf,identify,tokenHash,setCookie,privacyEnforced };
  if (pathname === '/api/site-appearance' && method === 'GET') return siteAppearance(request,env.DB,accountHttp,false);
  if (pathname === '/api/admin/appearance' && ['GET','PUT'].includes(method)) return siteAppearance(request,env.DB,accountHttp,true);
  if (method === 'POST' && ['/api/account/signup','/api/account/signin'].includes(pathname)) {
    return memberAuth(request,env.DB,pathname.endsWith('/signup'),accountHttp);
  }
  if (method === 'POST' && pathname === '/api/account/register' && env.CEZO_ALLOW_LEGACY_REGISTRATION !== true) notFound();
  if (pathname === '/api/admin/members') return manageMembers(request,env.DB,url,accountHttp);
  if (pathname.startsWith('/api/account/google/')) return googleRoute(request,env,url,accountHttp);
  if (pathname.startsWith('/api/account/')) return accountRoute(request,env.DB,pathname.split('/').at(-1),accountHttp);
  if (pathname.startsWith('/api/learn/')) return learningRoute(request,env.DB,pathname.split('/').at(-1),{ json, fail, notFound, bodyOf, identify });
  if (pathname.startsWith('/api/teacher/')) return teacherRoute(request, env.DB, url, { json,fail,notFound,bodyOf,tokenHash });
  if (/^\/api\/admin\/reviewers(?:\/[a-zA-Z0-9-]+)?$/.test(pathname)) {
    return teacherAdmin(request,env,pathname,{ requireAdmin,json,fail,notFound,bodyOf,tokenHash });
  }
  if (pathname === '/api/history' && method === 'GET') {
    const session = await identify(request, env.DB);
    if (!session) return json({ attempts: [] });
    const { results } = await env.DB.prepare(`SELECT id, subject, mode, kind, created, deadline, finished, score, total
      FROM attempts WHERE owner = ? ORDER BY created DESC LIMIT 30`).bind(session.owner).all();
    return json({ attempts: results });
  }
  if (pathname === '/api/attempts' && method === 'POST') return start(request, env.DB);
  const facets = pathname.match(/^\/api\/practice-options\/(math|physics|chemistry|humanities|stem)$/);
  if (facets && method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT json_extract(content,'$.topic') AS topic,
      coalesce(json_extract(content,'$.level'),'core') AS level,count(*) AS count,
      sum(json_type(content,'$.zh') IS 'text') AS zh
      FROM questions WHERE subject=? AND status='published' GROUP BY topic,level`).bind(facets[1]).all();
    return json({ options:results });
  }
  const attempt = pathname.match(/^\/api\/attempts\/([\da-f-]+)(?:\/(answer|finish|report|mark))?$/);
  if (attempt && uuid.test(attempt[1])) return attemptRoute(request, env.DB, attempt[1], attempt[2]);
  const admin = pathname.match(/^\/api\/admin\/questions(?:\/([a-z0-9-]{1,50}))?$/);
  if (admin) return adminRoute(request, env, admin[1]);
  if (pathname.startsWith('/api/admin/')) return editorialRoute(request,env,pathname);
  notFound();
}

export default {
  async scheduled(_event, env) {
    await Promise.all([syncOfficialUpdates(env.DB),syncScholarshipUpdates(env.DB),
      env.DB.prepare('DELETE FROM member_auth_limits WHERE bucket IN (SELECT bucket FROM member_auth_limits WHERE expires<=? LIMIT 1000)').bind(Date.now()).run(),
      env.DB.prepare('DELETE FROM student_sessions WHERE token_hash IN (SELECT token_hash FROM student_sessions WHERE expires<=? LIMIT 1000)').bind(Date.now()).run()]);
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (!url.pathname.startsWith('/api/')) {
        const requireAccount = env.CEZO_REQUIRE_ACCOUNT === 'true';
        const privacyEnforced = env.CEZO_PRIVACY_ENFORCE === 'true';
        const path = url.pathname.replace(/\/+$/,'') || '/';
        const asset = protectedAssets.has(path);
        if (requireAccount && (asset || isSitePage(path))) {
          const session = await identify(request,env.DB);
          const migration = session?.authMethod === 'recovery';
          if (!session?.account || (migration && !asset && path !== '/ho-so')) {
            if (asset) fail(401,'Vui lòng đăng nhập.');
            const entry = new URL('/dang-nhap',url.origin);
            if (path !== '/' || url.search) entry.searchParams.set('next',url.pathname+url.search);
            const lang = url.searchParams.get('lang');
            if (['vi','en','zh-Hans'].includes(lang)) entry.searchParams.set('lang',lang);
            return new Response(null,{status:302,headers:{Location:entry.href,'Cache-Control':'no-store'}});
          }
          if (path === '/quan-tri' && session.role !== 'admin') fail(403,'Tài khoản chưa có quyền quản trị.');
          if (privacyEnforced && !asset && !migration) {
            const consent = await privacyState(env.DB,session.owner);
            const needsLearning = ['/luyen-thi-csca','/thi-thu-csca','/giao-trinh-csca','/ho-so'].includes(path);
            if (!consent.account || (needsLearning && !consent.learning)) {
              const target = new URL('/quyen-rieng-tu/du-lieu',url.origin);
              target.searchParams.set('next',url.pathname+url.search);
              const lang = url.searchParams.get('lang');
              if (['vi','en','zh-Hans'].includes(lang)) target.searchParams.set('lang',lang);
              return new Response(null,{status:302,headers:{Location:target.href,'Cache-Control':'no-store'}});
            }
          }
          if (asset) {
            const response = await env.ASSETS.fetch(request);
            const headers = new Headers(response.headers);
            headers.set('Cache-Control','private, no-store');
            return new Response(response.body,{status:response.status,headers});
          }
        }
        return await publicPage(request,env.ASSETS,url,requireAccount,privacyEnforced);
      }
      return await api(request, env, url);
    } catch (error) {
      if (error instanceof RequestError) return json({ error: error.message }, error.status);
      if (String(error.message).includes('questions_unique_prompt')) return json({ error:'Trong ngân hàng đã có câu hỏi giống hệt.' },409);
      console.error(error);
      return json({ error: 'Dịch vụ đang bận. Vui lòng thử lại.' }, 500);
    }
  },
};
