import { newSessionToken, sessionSeconds } from './learning.mjs';
import { privacyEvent, signupConsent } from './privacy.mjs';

const usernamePattern = /^[a-z0-9][a-z0-9_.-]{2,31}$/;
const passwordIterations = 100_000;
const encoder = new TextEncoder();
const windowMs = 10 * 60_000;
const hex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2,'0')).join('');

async function passwordHash(password,salt) {
  const key = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  const bytes = new Uint8Array(salt.match(/../g).map((pair) => Number.parseInt(pair,16)));
  const hash = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:passwordIterations},key,256);
  return hex(new Uint8Array(hash));
}

function sameHash(actual,expected) {
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function consumeAttempt(db,bucket,limit,now,fail) {
  const result = await db.prepare(`INSERT INTO member_auth_limits (bucket,expires,uses) VALUES (?,?,1)
    ON CONFLICT (bucket) DO UPDATE SET
      uses=CASE WHEN expires<=? THEN 1 ELSE uses+1 END,
      expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END
    WHERE expires<=? OR uses<? RETURNING uses`).bind(bucket,now+windowMs,now,now,now,limit).first();
  if (!result) fail(429,'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 10 phút.');
}

export async function memberAuth(request,db,creating,http) {
  const {json,fail,bodyOf,identify,tokenHash,setCookie} = http;
  const body = await bodyOf(request);
  const locale = creating && http.privacyEnforced ? signupConsent(body,fail) : null;
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const {password} = body;
  if (!usernamePattern.test(username) || typeof password !== 'string' || password.length < 12 || password.length > 128) {
    fail(400,'Dùng tên đăng nhập 3–32 ký tự và mật khẩu 12–128 ký tự.');
  }
  const now = Date.now();
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const ipBucket = await tokenHash((creating ? 'signup:' : 'signin:') + ip);
  await consumeAttempt(db,ipBucket,creating ? 8 : 25,now,fail);
  const lookup = () => db.prepare('SELECT owner,salt,password_hash FROM member_credentials WHERE username=?').bind(username).first();
  const access = newSessionToken();
  const accessHash = await tokenHash(access);
  const newSession = (owner) => db.prepare(`INSERT INTO student_sessions
    (token_hash,owner,expires,password_session) VALUES (?,?,?,1)`).bind(accessHash,owner,now+sessionSeconds*1000);
  if (creating) {
    const session = await identify(request,db,true);
    if (session.username) fail(409,'Hồ sơ này đã có tên đăng nhập.');
    if (await lookup()) fail(409,'Tên đăng nhập đã được sử dụng.');
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await passwordHash(password,salt);
    const legacyLock = await tokenHash(newSessionToken());
    try {
      await db.batch([
        db.prepare(`INSERT INTO student_profiles (owner,code_hash,created,display_name) VALUES (?,?,?,?)
          ON CONFLICT(owner) DO UPDATE SET code_hash=excluded.code_hash`).bind(session.owner,legacyLock,now,username),
        db.prepare('INSERT INTO member_credentials (username,owner,salt,password_hash) VALUES (?,?,?,?)')
          .bind(username,session.owner,salt,hash),
        ...(locale ? [privacyEvent(db,session.owner,'account','accepted','password',locale,now)] : []),
        db.prepare("DELETE FROM student_sessions WHERE owner=? AND auth_method='recovery' AND password_session=0").bind(session.owner),
        newSession(session.owner),
      ]);
    } catch (error) {
      if (await lookup()) fail(409,'Tên đăng nhập đã được sử dụng.');
      if (await db.prepare('SELECT username FROM member_credentials WHERE owner=?').bind(session.owner).first()) {
        fail(409,'Hồ sơ này đã có tên đăng nhập.');
      }
      throw error;
    }
  } else {
    await consumeAttempt(db,await tokenHash('username:' + username),12,now,fail);
    const account = await lookup();
    const hash = await passwordHash(password,account?.salt ?? '0'.repeat(32));
    if (!sameHash(hash,account?.password_hash ?? '0'.repeat(64)) || !account) {
      fail(401,'Tên đăng nhập hoặc mật khẩu chưa đúng.');
    }
    await newSession(account.owner).run();
  }
  return json({signedIn:true},creating ? 201 : 200,{'Set-Cookie':setCookie(request,'cezo_account',access,sessionSeconds)});
}

export async function manageMembers(request,db,url,http) {
  const {json,fail,notFound,bodyOf,identify} = http;
  const actor = await identify(request,db);
  if (!actor?.account) fail(401,'Vui lòng đăng nhập.');
  if (actor.role !== 'admin') fail(403,'Tài khoản chưa có quyền quản trị.');
  if (request.method === 'GET') {
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const query = (url.searchParams.get('q') ?? '').trim().toLowerCase().slice(0,100);
    if (!Number.isSafeInteger(offset) || offset < 0) fail(400,'Trang tài khoản không hợp lệ.');
    const {results} = await db.prepare(`SELECT p.owner AS id,p.display_name AS displayName,p.role,
      c.username,g.email,p.owner=? AS isCurrent
      FROM student_profiles p LEFT JOIN member_credentials c ON c.owner=p.owner
      LEFT JOIN student_google_accounts g ON g.owner=p.owner
      WHERE (c.username IS NOT NULL OR g.email IS NOT NULL)
      AND (instr(coalesce(c.username,''),?)>0 OR instr(lower(coalesce(g.email,'')),?)>0)
      ORDER BY p.created DESC,p.owner LIMIT 51 OFFSET ?`).bind(actor.owner,query,query,offset).all();
    return json({members:results.slice(0,50),hasMore:results.length>50});
  }
  if (request.method !== 'PUT') notFound();
  const {id,role} = await bodyOf(request);
  if (!/^[a-f0-9]{64}$/.test(id ?? '') || !['member','admin'].includes(role)) fail(400,'Phân quyền không hợp lệ.');
  if (id === actor.owner) fail(409,'Bạn không thể đổi quyền của chính mình.');
  const updated = await db.prepare(`UPDATE student_profiles SET role=? WHERE owner=?
    AND (EXISTS(SELECT 1 FROM member_credentials WHERE owner=?) OR EXISTS(SELECT 1 FROM student_google_accounts WHERE owner=?))
    AND EXISTS(SELECT 1 FROM student_profiles WHERE owner=? AND role='admin') RETURNING role`)
    .bind(role,id,id,id,actor.owner).first();
  if (!updated) notFound();
  return json(updated);
}
