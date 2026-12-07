import { newSessionToken, sessionSeconds } from './learning.mjs';
import { privacyEvent, privacyState, signupConsent } from './privacy.mjs';
import { privacyVersion } from '../public/privacy-policy.mjs';

const callbackPath = '/api/account/google/callback';
const temporaryCookieAge = 600;
const cookieValue = (request,name) => request.headers.get('Cookie')?.split(';')
  .map((part)=>part.trim()).find((part)=>part.startsWith(name+'='))?.slice(name.length+1);
const cookieName = (request) => new URL(request.url).protocol === 'https:' ? '__Host-cezo_google' : 'cezo_google';

export function googleSettings(env,url) {
  if (!env.GOOGLE_CLIENT_ID?.trim() || !env.GOOGLE_CLIENT_SECRET?.trim() || !env.GOOGLE_REDIRECT_URI) return null;
  let redirect;
  try { redirect = new URL(env.GOOGLE_REDIRECT_URI); } catch { return null; }
  const local = ['localhost','127.0.0.1','[::1]'].includes(redirect.hostname);
  if (redirect.origin !== url.origin || redirect.pathname !== callbackPath || redirect.search || redirect.hash
    || redirect.username || redirect.password || (redirect.protocol !== 'https:' && !local)) return null;
  return { id:env.GOOGLE_CLIENT_ID, secret:env.GOOGLE_CLIENT_SECRET, redirect:redirect.href };
}

function redirectTo(location,cookies=[]) {
  const headers = new Headers({ Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer' });
  for (const cookie of cookies) headers.append('Set-Cookie',cookie);
  return new Response(null,{status:303,headers});
}

async function challenge(verifier) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

async function googleIdentity(settings,code,verifier,fetchPage) {
  const token = await fetchPage('https://oauth2.googleapis.com/token',{
    method:'POST',signal:AbortSignal.timeout(10_000),redirect:'error',
    body:new URLSearchParams({client_id:settings.id,client_secret:settings.secret,redirect_uri:settings.redirect,
      grant_type:'authorization_code',code,code_verifier:verifier}),
  });
  if (!token.ok) throw Error('Google token exchange failed');
  const {access_token:access} = await token.json();
  if (typeof access !== 'string' || !access) throw Error('Google access token missing');
  // The access token comes directly from a client-bound code exchange. Only Google's UserInfo endpoint supplies identity.
  const profile = await fetchPage('https://openidconnect.googleapis.com/v1/userinfo',{
    headers:{Authorization:'Bearer '+access},signal:AbortSignal.timeout(10_000),redirect:'error',
  });
  if (!profile.ok) throw Error('Google identity lookup failed');
  const {sub:subject,email,email_verified:verified} = await profile.json();
  if (verified !== true || typeof email !== 'string' || !/^[^@\s]+@[^@\s]+$/.test(email)
    || email.length > 254 || typeof subject !== 'string' || !/^[A-Za-z0-9_-]{1,255}$/.test(subject)) return null;
  return {subject,email:email.toLowerCase()};
}

async function consentSignature(secret,state,verifier,locale) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw',encoder.encode(secret),{ name:'HMAC',hash:'SHA-256' },false,['sign']);
  const message = encoder.encode(['cezo-google-consent',privacyVersion,state,verifier,locale].join(':'));
  const signature = await crypto.subtle.sign('HMAC',key,message);
  return Array.from(new Uint8Array(signature), (byte)=>byte.toString(16).padStart(2,'0')).join('');
}

async function signInGoogle(request,db,identity,http,locale) {
  const {identify,tokenHash} = http;
  const {subject,email} = identity;
  const current = await identify(request,db,true);
  const access = newSessionToken();
  const now = Date.now();
  const accessHash = await tokenHash(access);
  const lookup = db.prepare('SELECT owner FROM student_google_accounts WHERE subject = ?').bind(subject);
  const revoke = current.account
    ? [db.prepare('DELETE FROM student_sessions WHERE token_hash = ?').bind(await tokenHash(current.access))] : [];
  const session = (owner) => db.prepare(`INSERT INTO student_sessions (token_hash,owner,expires,auth_method)
    VALUES (?,?,?,'google')`).bind(accessHash,owner,now+sessionSeconds*1000);
  const existing = async ({owner}) => {
    const mayUpdate = !http.privacyEnforced || (await privacyState(db,owner)).account;
    const update = db.prepare('UPDATE student_google_accounts SET email = ? WHERE subject = ?').bind(email,subject);
    await db.batch([...(mayUpdate ? [update] : []),...revoke,session(owner)]);
  };
  const account = await lookup.first();
  if (account) await existing(account);
  else {
    if (http.privacyEnforced && !locale) return null;
    // A recovery profile already signed in on this device remains independent of a new Google account.
    const owner = current.account ? await tokenHash(newSessionToken()) : current.owner;
    const unpublishedCodeHash = await tokenHash(newSessionToken());
    try {
      await db.batch([
        db.prepare('INSERT INTO student_profiles (owner,code_hash,created) VALUES (?,?,?)').bind(owner,unpublishedCodeHash,now),
        db.prepare('INSERT INTO student_google_accounts (subject,owner,email) VALUES (?,?,?)').bind(subject,owner,email),
        ...(locale ? [privacyEvent(db,owner,'account','accepted','google',locale,now)] : []),
        ...revoke,session(owner),
      ]);
    } catch (error) {
      const winner = await lookup.first();
      if (!winner) throw error;
      await existing(winner);
    }
  }
  return access;
}

export async function googleRoute(request,env,url,http,fetchPage=fetch) {
  const {setCookie,notFound,json} = http;
  const name = cookieName(request);
  const temporary = (value,seconds) => setCookie(request,name,value,seconds);
  const settings = googleSettings(env,url);
  const done = (status,cookies=[]) => redirectTo(env.CEZO_REQUIRE_ACCOUNT === 'true'
    ? '/dang-nhap?google='+(status || 'ok') : '/ho-so'+(status ? '?google='+status : ''),
    [temporary('',0),...cookies]);
  if (url.pathname === '/api/account/google/start' && request.method === 'POST') {
    if (!settings) return json({error:'Đăng nhập Google chưa được bật.'},503);
    const state = newSessionToken();
    const verifier = newSessionToken();
    const body = http.privacyEnforced ? await http.bodyOf(request) : {};
    const locale = body.signup === true ? signupConsent(body,http.fail) : null;
    const consent = locale ? `.${locale}.${await consentSignature(settings.secret,state,verifier,locale)}` : '';
    const authorization = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authorization.search = new URLSearchParams({client_id:settings.id,redirect_uri:settings.redirect,response_type:'code',
      scope:'openid email',state,code_challenge:await challenge(verifier),code_challenge_method:'S256',prompt:'select_account'});
    return json({authorization:authorization.href},200,{
      'Set-Cookie':temporary(`${state}.${verifier}${consent}`,temporaryCookieAge),
    });
  }
  if (url.pathname !== callbackPath || request.method !== 'GET') return notFound();
  const flow = cookieValue(request,name)?.match(/^([a-f0-9]{64})\.([a-f0-9]{64})(?:\.(vi|en|zh-Hans)\.([a-f0-9]{64}))?$/);
  if (!settings) return done('unavailable');
  if (!flow || url.searchParams.get('state') !== flow[1]) return done('expired');
  if (url.searchParams.has('error')) return done('cancelled');
  const code = url.searchParams.get('code');
  if (!code || code.length > 4096) return done('failed');
  const locale = flow[3];
  if (locale && flow[4] !== await consentSignature(settings.secret,flow[1],flow[2],locale)) return done('expired');
  let identity;
  try { identity = await googleIdentity(settings,code,flow[2],fetchPage); }
  catch { return done('failed'); }
  if (!identity) return done('unverified');
  const access = await signInGoogle(request,env.DB,identity,http,locale);
  if (!access) return done('signup');
  return done('',[setCookie(request,'cezo_account',access,sessionSeconds)]);
}
