import { privacyLocale, privacyVersion } from '../public/privacy-policy.mjs';

const fields = 'id,kind,note,status,created,acknowledged,closed';
const kinds = new Set(['access','correction','deletion','withdrawal','restriction','objection','protection']);
const purposes = new Set(['account','learning']);
const idPattern = /^[0-9a-f-]{36}$/;
const inboxSize = 25;

export function signupConsent(body,fail) {
  if (body.version !== privacyVersion || body.account !== true || body.age !== true) {
    fail(400,'Đọc thông báo quyền riêng tư, xác nhận đủ tuổi và chủ động đồng ý dữ liệu tài khoản.');
  }
  return privacyLocale(body.locale);
}

export function privacyEvent(db,owner,purpose,action,source,locale,now=Date.now()) {
  return db.prepare(`INSERT INTO privacy_events(owner,version,purpose,action,source,locale,created)
    VALUES (?,?,?,?,?,?,?)`).bind(owner,privacyVersion,purpose,action,source,locale,now);
}

export async function privacyState(db,owner) {
  const {results} = await db.prepare(`SELECT purpose,action,version FROM privacy_events WHERE id IN (
    SELECT max(id) FROM privacy_events WHERE owner=? GROUP BY purpose
  )`).bind(owner).all();
  const accepted = (purpose) => results.some((event)=>event.purpose === purpose
    && event.action === 'accepted' && event.version === privacyVersion);
  return {account:accepted('account'),learning:accepted('account') && accepted('learning')};
}

export const privacySafeApi = (path) => path === '/api/account/privacy' || path === '/api/admin/privacy';
export const learningApi = (path) => path === '/api/history' || /^\/api\/(attempts|learn)(?:\/|$)/.test(path);

const requestInsert = (db,id,owner,kind,note,now) => db.prepare(`INSERT OR IGNORE
  INTO privacy_requests(id,owner,kind,note,created) VALUES (?,?,?,?,?)`).bind(id,owner,kind,note,now);

function readOffset(url) {
  const value = url.searchParams.get('offset') ?? '';
  return /^\d{1,6}$/.test(value) ? Number(value) : 0;
}

async function eraseAccount(db,body,now,fail) {
  const id = body.id;
  if (typeof id !== 'string' || !idPattern.test(id) || body.confirmation !== id || body.verified !== true) {
    fail(400,'Xác minh và nhập đúng mã yêu cầu trước khi xóa.');
  }
  const account = await db.prepare(`SELECT r.owner FROM privacy_requests r JOIN student_profiles p ON p.owner=r.owner
    WHERE r.id=? AND r.kind='deletion' AND r.status='acknowledged' AND p.role='member'`).bind(id).first();
  if (!account) fail(409,'Chỉ xóa hồ sơ thành viên có yêu cầu đã được phản hồi.');
  const marker = crypto.randomUUID();
  const guard = 'EXISTS (SELECT 1 FROM privacy_requests WHERE id=? AND erasure_marker=?)';
  const change = (sql,...parameters) => db.prepare(sql+' AND '+guard).bind(...parameters,id,marker);
  const {owner} = account;
  const results = await db.batch([
    db.prepare(`UPDATE privacy_requests SET status='closed',closed=?,erasure_marker=?
      WHERE id=? AND owner=? AND kind='deletion' AND status='acknowledged'
        AND EXISTS (SELECT 1 FROM student_profiles WHERE owner=? AND role='member')`).bind(now,marker,id,owner,owner),
    change(`DELETE FROM editorial_log WHERE item IN (SELECT id FROM question_reports
      WHERE owner=? OR attempt_id IN (SELECT id FROM attempts WHERE owner=?))`,owner,owner),
    change(`DELETE FROM question_reports WHERE (owner=? OR attempt_id IN (SELECT id FROM attempts WHERE owner=?))`,owner,owner),
    ...['attempts','bookmarks','card_reviews','study_plans','student_sessions','member_credentials','student_google_accounts','privacy_events']
      .map((table)=>change(`DELETE FROM ${table} WHERE owner=?`,owner)),
    change('DELETE FROM privacy_replies WHERE request_id IN (SELECT id FROM privacy_requests WHERE owner=?)',owner),
    change("UPDATE privacy_requests SET owner=NULL,note='',status='closed',closed=coalesce(closed,?) WHERE owner=?",now,owner),
    change("DELETE FROM student_profiles WHERE owner=? AND role='member'",owner),
  ]);
  if (!results[0].meta.changes) fail(409,'Yêu cầu đã thay đổi. Tải lại danh sách.');
}

export async function privacyRoute(request,db,url,http) {
  const {json,fail,identify,bodyOf,notFound} = http;
  const session = await identify(request,db);
  if (!session?.account) fail(401,'Vui lòng đăng nhập.');
  const {owner} = session;
  const admin = url.pathname === '/api/admin/privacy';
  if (admin && session.role !== 'admin') fail(403,'Tài khoản chưa có quyền quản trị.');
  // A withdrawn administrator may exercise their own rights, but may not operate the data queue.
  if (admin && !(await privacyState(db,owner)).account) fail(403,'Xác nhận quyền riêng tư của tài khoản để tiếp tục.');
  const offset = readOffset(url);
  if (request.method === 'GET') {
    if (admin) {
      const {results} = await db.prepare(`SELECT r.id,r.kind,r.note,r.status,r.created,r.acknowledged,r.closed,
        r.erasure_marker IS NOT NULL AS erased,p.display_name,c.username FROM privacy_requests r
        LEFT JOIN student_profiles p ON p.owner=r.owner LEFT JOIN member_credentials c ON c.owner=r.owner
        ORDER BY CASE r.status WHEN 'received' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END,
        CASE WHEN r.status='closed' THEN -r.created ELSE r.created END,r.id LIMIT ? OFFSET ?`)
        .bind(inboxSize+1,offset).all();
      return json({requests:results.slice(0,inboxSize),hasMore:results.length>inboxSize});
    }
    const [consent,inbox,replies] = await Promise.all([
      privacyState(db,owner),
      db.prepare(`SELECT ${fields} FROM privacy_requests WHERE owner=? ORDER BY created DESC,id LIMIT ? OFFSET ?`)
        .bind(owner,inboxSize+1,offset).all(),
      db.prepare(`SELECT request_id,r.status,r.message,r.created FROM privacy_replies r JOIN (
        SELECT id FROM privacy_requests WHERE owner=? ORDER BY created DESC,id LIMIT ? OFFSET ?
      ) page ON r.request_id=page.id ORDER BY r.id`).bind(owner,inboxSize,offset).all(),
    ]);
    return json({version:privacyVersion,consent,subject:{username:session.username,email:session.email,displayName:session.displayName},
      requests:inbox.results.slice(0,inboxSize),replies:replies.results,hasMore:inbox.results.length>inboxSize});
  }
  if (request.method !== 'POST') return notFound();
  const body = await bodyOf(request,3500);
  const now = Date.now();
  if (admin) {
    if (body.action === 'erase') {
      await eraseAccount(db,body,now,fail);
      return json({ok:true});
    }
    const {id,status} = body;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!idPattern.test(id ?? '') || !['acknowledged','closed'].includes(status) || !message || message.length>650) {
      fail(400,'Chọn trạng thái và nhập phản hồi cho người dùng.');
    }
    const previous = status === 'closed' ? 'acknowledged' : 'received';
    const timeColumn = status === 'closed' ? 'closed' : 'acknowledged';
    const results = await db.batch([
      db.prepare(`INSERT INTO privacy_replies(request_id,actor,status,message,created)
        SELECT id,?,?,?,? FROM privacy_requests WHERE id=? AND status=?`).bind(owner,status,message,now,id,previous),
      db.prepare(`UPDATE privacy_requests SET status=?,${timeColumn}=? WHERE id=? AND status=?`).bind(status,now,id,previous),
    ]);
    const changed = results[1].meta.changes;
    if (!changed) fail(409,'Trạng thái yêu cầu đã thay đổi. Tải lại danh sách.');
    return json({ok:true});
  }
  const locale = privacyLocale(body.locale);
  if (body.action === 'accept') {
    if (session.authMethod === 'recovery') fail(403,'Hãy chuyển sang tài khoản để dùng dịch vụ học tập.');
    if (!purposes.has(body.purpose) || body.version !== privacyVersion || body.confirmed !== true) {
      fail(400,'Hãy xác nhận lựa chọn sau khi đọc thông báo quyền riêng tư.');
    }
    if (body.purpose === 'account') signupConsent({...body,account:body.confirmed},fail);
    if (body.purpose === 'learning') {
      const result = await db.prepare(`INSERT INTO privacy_events(owner,version,purpose,action,source,locale,created)
        SELECT ?,?,'learning','accepted','settings',?,? WHERE EXISTS (
          SELECT 1 FROM privacy_events WHERE id=(SELECT max(id) FROM privacy_events WHERE owner=? AND purpose='account')
            AND version=? AND action='accepted'
        )`).bind(owner,privacyVersion,locale,now,owner,privacyVersion).run();
      if (!result.meta.changes) fail(409,'Hãy xác nhận mục đích tài khoản trước.');
    } else {
      await privacyEvent(db,owner,'account','accepted','settings',locale,now).run();
    }
    return json({ok:true});
  }
  if (body.action === 'withdraw') {
    if (!purposes.has(body.purpose) || body.confirmed !== true) fail(400,'Hãy xác nhận mục đích muốn rút lại.');
    const revoked = body.purpose === 'account' ? ['account','learning'] : ['learning'];
    await db.batch([
      ...revoked.map((purpose)=>privacyEvent(db,owner,purpose,'withdrawn','settings',locale,now)),
      requestInsert(db,crypto.randomUUID(),owner,'withdrawal','',now),
    ]);
    return json({ok:true});
  }
  if (body.action !== 'request' || !kinds.has(body.kind)) return notFound();
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (note.length>500) fail(400,'Mô tả tối đa 500 ký tự.');
  await requestInsert(db,crypto.randomUUID(),owner,body.kind,note,now).run();
  const record = await db.prepare(`SELECT ${fields} FROM privacy_requests
    WHERE owner=? AND kind=? ORDER BY status='closed',created DESC LIMIT 1`).bind(owner,body.kind).first();
  return json({request:record},201);
}
