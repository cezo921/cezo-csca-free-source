import { subjects } from '../public/catalog.mjs';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const questionIdPattern = /^[a-z0-9-]{1,50}$/;
const tokenPattern = /^Bearer (cezo-review-[0-9a-f]{64})$/;
const reviewed = (key) => Array.from(key,(byte) => byte.toString(16).padStart(2,'0')).join('');

export async function teacherAdmin(request,env,path,http) {
  const { requireAdmin,json,fail,notFound,bodyOf,tokenHash } = http;
  await requireAdmin(request,env);
  const { DB:db } = env;
  if (request.method === 'GET' && path === '/api/admin/reviewers') {
    const [reviewers,reviews] = await Promise.all([
      db.prepare('SELECT id,name,subject,created,revoked FROM reviewers ORDER BY created DESC LIMIT 100').all(),
      db.prepare(`SELECT teacher_reviews.question_id, teacher_reviews.content_revision, verdict,note,teacher_reviews.created,
        reviewers.name, questions.content_revision AS current_revision
        FROM teacher_reviews JOIN reviewers ON reviewers.id = reviewer_id JOIN questions ON questions.id = question_id
        ORDER BY teacher_reviews.created DESC LIMIT 50`).all(),
    ]);
    return json({ reviewers:reviewers.results,reviews:reviews.results });
  }
  if (request.method === 'POST' && path === '/api/admin/reviewers') {
    const body = await bodyOf(request);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 100 || !subjects.some(({id}) => id === body.subject)) {
      fail(400,'Nhập tên giáo viên và chọn một môn hợp lệ.');
    }
    const id = crypto.randomUUID();
    const key = 'cezo-review-'+reviewed(crypto.getRandomValues(new Uint8Array(32)));
    await db.prepare('INSERT INTO reviewers (id,name,subject,key_hash,created) VALUES (?,?,?,?,?)')
      .bind(id,name,body.subject,await tokenHash(key),Date.now()).run();
    return json({ id,key },201);
  }
  const id = path.split('/').at(-1);
  if (request.method === 'PUT' && uuidPattern.test(id)) {
    const update = await db.prepare('UPDATE reviewers SET revoked = coalesce(revoked,?) WHERE id = ?').bind(Date.now(),id).run();
    if (!update.meta.changes) notFound();
    return json({ revoked:true });
  }
  notFound();
}

export async function teacherRoute(request,db,url,http) {
  const { json,fail,notFound,bodyOf,tokenHash } = http;
  const token = request.headers.get('Authorization')?.match(tokenPattern)?.[1];
  if (!token) fail(401,'Cần mã thẩm định do quản trị cấp.');
  const reviewer = await db.prepare('SELECT id,name,subject FROM reviewers WHERE key_hash = ? AND revoked IS NULL')
    .bind(await tokenHash(token)).first();
  if (!reviewer) fail(401,'Mã thẩm định không hợp lệ hoặc đã bị thu hồi.');
  if (request.method === 'GET' && url.pathname === '/api/teacher/queue') {
    const after = url.searchParams.get('after') ?? '';
    const { results } = await db.prepare(`SELECT q.id,q.subject,q.status,q.content,q.content_revision FROM questions q
      WHERE q.subject=? AND q.status != 'archived' AND q.id>?
      AND NOT EXISTS (SELECT 1 FROM teacher_reviews r WHERE r.question_id=q.id AND r.content_revision=q.content_revision AND r.reviewer_id=?)
      ORDER BY q.id LIMIT 13`).bind(reviewer.subject,after.slice(0,50),reviewer.id).all();
    const items = results.slice(0,12).map(({ content,...fields }) => ({ ...JSON.parse(content),...fields }));
    return json({ name:reviewer.name,subject:reviewer.subject,items,next:results.length>12 ? items.at(-1).id : null });
  }
  const questionId = url.pathname.split('/').at(-1);
  if (request.method !== 'POST' || !url.pathname.startsWith('/api/teacher/reviews/') || !questionIdPattern.test(questionId)) notFound();
  const body = await bodyOf(request);
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (!['approve','revise'].includes(body.verdict) || !Number.isSafeInteger(body.revision) || body.revision<1
    || note.length>1000 || (body.verdict==='revise' && note.length<10)) fail(400,'Chọn kết luận và ghi góp ý cụ thể khi yêu cầu sửa.');
  const now = Date.now();
  const statements = [db.prepare(`INSERT OR IGNORE INTO teacher_reviews (question_id,content_revision,reviewer_id,verdict,note,created)
    SELECT q.id,q.content_revision,r.id,?,?,? FROM questions q JOIN reviewers r ON r.id=? AND r.revoked IS NULL
    WHERE q.id=? AND q.subject=r.subject AND q.content_revision=? AND q.status!='archived'`)
    .bind(body.verdict,note,now,reviewer.id,questionId,body.revision)];
  if (body.verdict === 'revise') {
    statements.push(db.prepare(`UPDATE questions SET status='draft',version=version+1,updated=? WHERE id=?
      AND content_revision=? AND status='published' AND EXISTS (
      SELECT 1 FROM teacher_reviews WHERE question_id=questions.id AND content_revision=questions.content_revision
      AND reviewer_id=? AND verdict='revise')`).bind(now,questionId,body.revision,reviewer.id));
  }
  const outcome = await db.batch(statements);
  if (!outcome[0].meta.changes) fail(409,'Câu hỏi đã thay đổi hoặc bạn đã thẩm định phiên bản này. Tải lại danh sách.');
  return json({ saved:true,held:Boolean(outcome[1]?.meta.changes) },201);
}
