import { subjects } from '../public/catalog.mjs';
import { flashcards } from '../public/flashcards.mjs';

export const sessionSeconds = 30 * 24 * 60 * 60;
const day = 86_400_000;
const localDay = 7 * 3_600_000;
const recoveryAlphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const compactRecoveryPattern = /^[0-9A-HJKMNP-TV-Z]{20}$/;
export const newSessionToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2,'0')).join('');
const validSubject = (id) => subjects.some((subject) => subject.id === id);

function newRecoveryCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) => recoveryAlphabet[byte & 31]).join('');
}

function normalizeRecoveryCode(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^[a-f0-9]{64}$/i.test(trimmed)) return trimmed.toLowerCase();
  const compact = trimmed.replace(/[\s-]/g,'').toUpperCase().replace(/O/g,'0').replace(/[IL]/g,'1');
  return compactRecoveryPattern.test(compact) ? compact : null;
}

export async function accountRoute(request, db, action, http) {
  const { json, fail, notFound, bodyOf, identify, tokenHash, setCookie } = http;
  if (action === 'profile' && request.method === 'PUT') {
    const session = await identify(request,db);
    if (!session?.account) fail(401,'Đăng nhập để sửa hồ sơ.');
    const {displayName:value} = await bodyOf(request);
    if (typeof value !== 'string' || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value)) {
      fail(400,'Tên hiển thị không hợp lệ.');
    }
    const displayName = value.normalize('NFC').trim().replace(/\s+/gu,' ');
    if (displayName.length > 60) fail(400,'Tên hiển thị tối đa 60 ký tự.');
    await db.prepare('UPDATE student_profiles SET display_name=? WHERE owner=?').bind(displayName,session.owner).run();
    return json({displayName});
  }
  if (request.method !== 'POST') notFound();
  const now = Date.now();
  if (action === 'logout') {
    const session = await identify(request,db);
    if (session?.account) await db.prepare('DELETE FROM student_sessions WHERE token_hash = ?').bind(await tokenHash(session.access)).run();
    return json({ signedIn:false },200,{ 'Set-Cookie':setCookie(request,'cezo_account','',0) });
  }
  let owner;
  let code;
  let legacyHash;
  if (action === 'register') {
    const session = await identify(request,db,true);
    if (session.account) fail(409,'Thiết bị đang dùng một hồ sơ đã đồng bộ.');
    owner = session.owner;
    code = newRecoveryCode();
  } else if (action === 'login') {
    const body = await bodyOf(request);
    const provided = normalizeRecoveryCode(body.code);
    if (!provided) fail(400,'Kiểm tra lại định dạng mã khôi phục.');
    legacyHash = await tokenHash(provided);
    const profile = await db.prepare('SELECT owner FROM student_profiles WHERE code_hash = ?').bind(legacyHash).first();
    if (!profile) fail(401,'Mã khôi phục không hợp lệ.');
    owner = profile.owner;
  } else notFound();
  const access = newSessionToken();
  const createSession = db.prepare('INSERT INTO student_sessions (token_hash,owner,expires) VALUES (?,?,?)')
    .bind(await tokenHash(access),owner,now + sessionSeconds*1000);
  if (code) {
    try {
      await db.batch([
        db.prepare('INSERT INTO student_profiles (owner,code_hash,created) VALUES (?,?,?)').bind(owner,await tokenHash(code),now),
        createSession,
      ]);
    } catch (error) {
      if (await db.prepare('SELECT owner FROM student_profiles WHERE owner = ?').bind(owner).first()) {
        fail(409,'Hồ sơ của phiên này đã được tạo. Hãy dùng mã khôi phục đã cấp.');
      }
      throw error;
    }
  } else {
    const session = await db.prepare(`INSERT INTO student_sessions (token_hash,owner,expires)
      SELECT ?,owner,? FROM student_profiles WHERE owner=? AND code_hash=? RETURNING owner`)
      .bind(await tokenHash(access),now+sessionSeconds*1000,owner,legacyHash).first();
    if (!session) fail(401,'Mã khôi phục không hợp lệ.');
  }
  return json({ signedIn:true, ...(code && { code:code.match(/.{5}/g).join('-') }) }, code ? 201 : 200,
    { 'Set-Cookie':setCookie(request,'cezo_account',access,sessionSeconds) });
}

// The most recent graded response for a question determines whether it needs review.
export async function wrongQuestions(db, owner, subject = '') {
  const { results } = await db.prepare(`WITH recent AS (
    SELECT id, subject, finished, items, answers FROM attempts
    WHERE owner = ? AND finished IS NOT NULL AND subject = ? ORDER BY finished DESC, id DESC LIMIT 30
  ), graded AS (
    SELECT recent.id AS attempt, recent.subject, recent.finished, json_extract(item.value,'$.id') AS id,
      json_extract(item.value,'$.topic') AS topic, json_extract(item.value,'$.prompt') AS prompt,
      answer.value AS chosen, json_extract(item.value,'$.answer') AS answer,
      row_number() OVER (PARTITION BY json_extract(item.value,'$.id') ORDER BY recent.finished DESC,recent.id DESC) AS rank
    FROM recent, json_each(recent.items) item
    JOIN json_each(recent.answers) answer ON answer.key = json_extract(item.value,'$.id')
  )
  SELECT graded.id, attempt, graded.subject, topic, prompt,
    CASE WHEN questions.status = 'published' THEN 1 ELSE 0 END AS available
  FROM graded LEFT JOIN questions ON questions.id = graded.id AND questions.subject = graded.subject
  WHERE rank = 1 AND chosen != graded.answer ORDER BY graded.finished DESC, attempt DESC, graded.id LIMIT 100`).bind(owner,subject).all();
  return results;
}

async function dashboard(db, owner) {
  const now = Date.now();
  const startOfDay = Math.floor((now + localDay) / day) * day - localDay;
  const [aggregate, activity, plan] = await Promise.all([
    db.prepare(`WITH recent AS (
      SELECT subject, items, answers FROM attempts WHERE owner = ? AND finished IS NOT NULL ORDER BY finished DESC LIMIT 30
    )
    SELECT subject, json_extract(item.value,'$.topic') AS topic, count(*) AS answered,
      sum(recorded.value = json_extract(item.value,'$.answer')) AS correct
    FROM recent, json_each(recent.items) item JOIN json_each(recent.answers) recorded
      ON recorded.key = json_extract(item.value,'$.id')
    GROUP BY subject, topic ORDER BY 1,2`).bind(owner).all(),
    db.prepare(`SELECT subject,
      date((finished+25200000)/1000,'unixepoch') AS day,
      sum((SELECT count(*) FROM json_each(answers))) AS answered, sum(score) AS correct, count(*) AS attempts
      FROM attempts WHERE owner = ? AND finished >= ? GROUP BY day,subject ORDER BY day`).bind(owner,startOfDay-6*day).all(),
    db.prepare('SELECT subject,daily_target,exam_date FROM study_plans WHERE owner = ?').bind(owner).first(),
  ]);
  return { topics:aggregate.results, days:activity.results, plan, today:new Date(now+localDay).toISOString().slice(0,10) };
}

export async function learningRoute(request,db,action,http) {
  const { json, fail, notFound, bodyOf, identify } = http;
  if (request.method === 'GET') {
    const session = await identify(request,db);
    if (action === 'dashboard') return json(session ? await dashboard(db, session.owner)
      : { topics:[], days:[], plan:null, today:new Date(Date.now()+localDay).toISOString().slice(0,10) });
    if (action === 'mistakes') {
      const subject = new URL(request.url).searchParams.get('subject');
      if (!validSubject(subject)) fail(400,'Chọn một môn hợp lệ.');
      return json({ items: session ? await wrongQuestions(db,session.owner,subject) : [] });
    }
    if (action === 'bookmarks') {
      const entries = session ? await db.prepare(`SELECT question_id AS id, subject, status,
        json_extract(content,'$.prompt') AS prompt, json_extract(content,'$.topic') AS topic
        FROM bookmarks JOIN questions ON questions.id = bookmarks.question_id
        WHERE owner = ? ORDER BY bookmarks.created DESC LIMIT 100`).bind(session.owner).all() : { results:[] };
      return json({ items: entries.results });
    }
    if (action === 'cards') {
      const entries = session ? await db.prepare('SELECT card_id,level,due FROM card_reviews WHERE owner = ?')
        .bind(session.owner).all() : { results:[] };
      return json({ reviews:entries.results, now:Date.now() });
    }
    notFound();
  }
  if (request.method !== 'PUT') notFound();
  const body = await bodyOf(request);
  const session = await identify(request,db,true);
  const { owner, headers } = session;
  if (action === 'plan') {
    const { subject, daily, date } = body;
    if (!validSubject(subject) || !Number.isInteger(daily) || daily < 5 || daily > 80
      || (date && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
        || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date))) {
      fail(400,'Kế hoạch cần môn hợp lệ, mục tiêu 5–80 câu và ngày hợp lệ.');
    }
    await db.prepare(`INSERT INTO study_plans (owner,subject,daily_target,exam_date) VALUES (?,?,?,?)
      ON CONFLICT(owner) DO UPDATE SET subject=excluded.subject,daily_target=excluded.daily_target,exam_date=excluded.exam_date`)
      .bind(owner,subject,daily,date || null).run();
  } else if (action === 'bookmarks') {
    if (typeof body.question !== 'string' || !/^[a-z0-9-]{1,50}$/.test(body.question) || typeof body.saved !== 'boolean') fail(400,'Câu hỏi không hợp lệ.');
    if (body.saved) {
      const question = await db.prepare('SELECT id FROM questions WHERE id = ? AND status = ?').bind(body.question,'published').first();
      if (!question) notFound();
      await db.prepare('INSERT OR IGNORE INTO bookmarks (owner,question_id,created) VALUES (?,?,?)').bind(owner,body.question,Date.now()).run();
    } else await db.prepare('DELETE FROM bookmarks WHERE owner = ? AND question_id = ?').bind(owner,body.question).run();
  } else if (action === 'cards') {
    if (!flashcards.some(({ id }) => id === body.card) || typeof body.known !== 'boolean'
      || !Number.isSafeInteger(body.prior ?? 0) || (body.prior ?? 0) < 0) fail(400,'Lượt ôn thẻ không hợp lệ.');
    const now = Date.now();
    const prior = await db.prepare('SELECT level,due FROM card_reviews WHERE owner = ? AND card_id = ?').bind(owner,body.card).first();
    if ((prior?.due ?? 0) !== (body.prior ?? 0)) fail(409,'Lịch thẻ đã thay đổi. Hãy mở lại bộ thẻ.');
    const level = body.known ? Math.min((prior?.level ?? 0)+1,5) : 0;
    const due = now + (body.known ? [0,1,3,7,14,30][level]*day : 10*60_000);
    const saved = prior
      ? await db.prepare('UPDATE card_reviews SET level = ?, due = ? WHERE owner = ? AND card_id = ? AND due = ?')
        .bind(level,due,owner,body.card,prior.due).run()
      : await db.prepare('INSERT OR IGNORE INTO card_reviews (owner,card_id,level,due) VALUES (?,?,?,?)').bind(owner,body.card,level,due).run();
    if (!saved.meta.changes) fail(409,'Lịch thẻ đã thay đổi. Hãy mở lại bộ thẻ.');
    return json({ card_id: body.card, level, due },200,headers);
  } else notFound();
  return json({ saved:true },200,headers);
}
