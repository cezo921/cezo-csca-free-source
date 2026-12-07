import { examSessions, officialCheckInterval, sources } from '../public/catalog.mjs';
import { dateInZone, scholarshipChecked } from '../public/scholarships.mjs';
import { scholarships } from './scholarship-catalog.mjs';

const noticeIndex = sources.ustbNotices.url;
const scholarshipCheckInterval = 5 * 60_000 - 10_000;

function plain(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160|#x[aA]0);/g,' ')
    .replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
}

function iso(year,month,day) {
  const value = [year,month,day].map((part) => String(part).padStart(2,'0')).join('-');
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0,10) !== value) throw new Error('Invalid date');
  return value;
}

export function parseSchedule(html) {
  const table = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)]
    .find((match) => /(?:考试|测试)(?:时间|日期|安排)/.test(plain(match[1])))?.[1];
  if (!table) throw new Error('Schedule table missing');
  const sessions = [];
  for (const [,row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const first = row.match(/<td\b[^>]*>([\s\S]*?)<\/td>/i);
    if (!first) continue;
    const value = plain(first[1]).replace(/\s+/g,'');
    if (!/^20\d{2}年/.test(value)) continue;
    const date = value.match(/^(20\d{2})年(\d{1,2})月(\d{1,2})日(?:[—–－~～至-]+(?:(20\d{2})年)?(?:(\d{1,2})月)?(\d{1,2})日)?$/);
    if (!date) throw new Error('Unknown schedule row');
    const [,y,m,d,endYear,endMonth,endDay] = date;
    const start = iso(y,m,d), end = iso(endYear ?? y,endMonth ?? m,endDay ?? d);
    if (start > end || sessions.some(([existing]) => existing === start)) throw new Error('Invalid schedule range');
    sessions.push([start,end]);
  }
  if (sessions.length < 2) throw new Error('Incomplete schedule');
  return sessions.sort(([a],[b]) => a.localeCompare(b));
}

export function parseNotices(html) {
  const notices = new Map();
  for (const [,href,body] of html.matchAll(/<a\b[^>]*href\s*=\s*['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi)) {
    const title = plain(body);
    if (!/\bCSCA\b|学业水平测试/i.test(title) || title.length > 160) continue;
    let url;
    try { url = new URL(href,noticeIndex); } catch { continue; }
    if (url.origin === new URL(noticeIndex).origin && /^\/tz\/[a-f0-9]{32}\.htm$/i.test(url.pathname)) {
      notices.set(url.href,{ title,url:url.href });
    }
  }
  if (!notices.size) throw new Error('CSCA notices missing');
  return [...notices.values()].slice(0,12);
}

export const updateSources = {
  schedule:{ url:sources.ustbNotice.url, parse:parseSchedule },
  notices:{ url:noticeIndex, parse:parseNotices },
};

async function check(db,id,{ url,parse,recordFirstChange=true },fetchPage,now,minInterval) {
  const row = await db.prepare('SELECT * FROM official_updates WHERE id=?').bind(id).first();
  if (row && now-row.checked_at < minInterval) return;
  let snapshot = row?.snapshot ?? null;
  let etag = row?.etag ?? null;
  let succeeded = row?.succeeded_at ?? null;
  let changed = row?.changed_at ?? null;
  let status = 'ok';
  try {
    const response = await fetchPage(url,{
      headers:etag ? { 'If-None-Match':etag } : {}, signal:AbortSignal.timeout(12_000), redirect:'manual',
    });
    if (response.status !== 304 || !snapshot) {
      if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) throw new Error('Source unavailable');
      const html = await response.text();
      if (html.length > 220_000) throw new Error('Source too large');
      const next = JSON.stringify(await parse(html));
      if (next !== snapshot && (snapshot !== null || recordFirstChange)) changed = now;
      snapshot = next;
      etag = response.headers.get('ETag');
    }
    succeeded = now;
  } catch (error) {
    status = 'unavailable';
    if (row?.status !== status) console.warn('CSCA source check failed',id,error instanceof Error ? error.message : 'Unknown error');
  }
  await db.prepare(`INSERT INTO official_updates(id,checked_at,succeeded_at,changed_at,status,etag,snapshot)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET checked_at=excluded.checked_at,
    succeeded_at=excluded.succeeded_at,changed_at=excluded.changed_at,status=excluded.status,
    etag=excluded.etag,snapshot=excluded.snapshot WHERE official_updates.checked_at < excluded.checked_at`)
    .bind(id,now,succeeded,changed,status,etag,snapshot).run();
}

export function syncOfficialUpdates(db,fetchPage=fetch,now=Date.now()) {
  return Promise.all(Object.entries(updateSources).map(([id,source]) => check(db,id,source,fetchPage,now,officialCheckInterval)));
}

export function verifiedExamDates(schedule,now=Date.now()) {
  if (schedule.status !== 'ok' || !schedule.succeeded || now-schedule.succeeded >= officialCheckInterval) return [];
  const today = dateInZone(new Date(now),'Asia/Shanghai');
  const expected = examSessions.filter(([,end])=>end >= today);
  const observed = schedule.items.filter(([,end])=>end >= today);
  return JSON.stringify(observed) === JSON.stringify(expected) ? expected : [];
}

export async function readOfficialUpdates(db,now=Date.now()) {
  const { results } = await db.prepare('SELECT id,checked_at,succeeded_at,changed_at,status,snapshot FROM official_updates').all();
  return Object.fromEntries(Object.entries(updateSources).map(([id,{ url }]) => {
    const row = results.find((item) => item.id === id);
    const record = { url,checked:row?.checked_at ?? null,succeeded:row?.succeeded_at ?? null,
      changed:row?.changed_at ?? null,status:row?.status ?? 'waiting',items:row?.snapshot ? JSON.parse(row.snapshot) : [] };
    if (id === 'schedule') record.items = verifiedExamDates(record,now);
    else record.items = record.status === 'ok' && record.succeeded && now-record.succeeded < officialCheckInterval
      ? record.items.filter(({url})=>url === sources.ustbNotice.url) : [];
    return [id,record];
  }));
}

async function scholarshipFingerprint(html) {
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;
  const stripped = body.replace(/<(script|style|nav|header|footer|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<!--[\s\S]*?-->/g,' ');
  const text = plain(stripped);
  if (text.length < 200 || !/scholarship|奖学金|học bổng/i.test(text)) throw new Error('Scholarship content missing');
  const attachments = [...new Set([...stripped.matchAll(/\bhref\s*=\s*['"]([^'"]+\.(?:pdf|docx?)(?:[?#][^'"]*)?)['"]/gi)]
    .map((match) => match[1]))].sort();
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([text,attachments])));
  return Array.from(new Uint8Array(digest),(byte)=>byte.toString(16).padStart(2,'0')).join('');
}

const scholarshipListings = {
  'https://icd.edu.vn/356/thong-tin-tuyen-sinh.html/BPF/vi-VN/CMS_Cat/Thong-Tin-Tuyen-Sinh':'Thông tin tuyển sinh của Cục Hợp tác quốc tế',
  'https://iso.fudan.edu.cn/isoenglish/16215/list1.htm':'Thông báo tuyển sinh của Đại học Phục Đán',
};
const scholarshipSources = [...new Set([
  ...scholarships.flatMap(({sources}) => sources.map(({url}) => url)),
  ...Object.keys(scholarshipListings),
])]
  .filter((url) => !/\.pdf$/i.test(new URL(url).pathname))
  .map((url) => ({ id:'scholarship:'+url,url,parse:scholarshipFingerprint,recordFirstChange:false }));

async function scholarshipChecks(db) {
  const { results } = await db.prepare("SELECT id,checked_at,succeeded_at,changed_at,status FROM official_updates WHERE id LIKE 'scholarship:%'").all();
  return new Map(results.map((row) => [row.id,row]));
}

export async function syncScholarshipUpdates(db,fetchPage=fetch,now=Date.now()) {
  const rows = await scholarshipChecks(db);
  const oldest = [...scholarshipSources].sort((a,b) => (rows.get(a.id)?.checked_at ?? 0)-(rows.get(b.id)?.checked_at ?? 0));
  await Promise.all(oldest.slice(0,2).map((source) => check(db,source.id,source,fetchPage,now,scholarshipCheckInterval)));
}

const scholarshipFreshness = 45 * 60_000;
const reviewedSince = Date.parse(scholarshipChecked+'T00:00:00+07:00');

export function verifiedScholarships(entries,now=Date.now()) {
  const byUrl = new Map(entries.map((entry)=>[entry.url,entry]));
  return scholarships.map((item) => {
    const monitored = item.sources.filter(({url})=>!/\.pdf$/i.test(new URL(url).pathname));
    const approved = monitored.length > 0 && monitored.every(({url})=>{
      const entry = byUrl.get(url);
      return entry?.status === 'ok' && entry.succeeded && now-entry.succeeded < scholarshipFreshness
        && !(entry.changed >= reviewedSince);
    });
    if (approved) return item;
    const {id,type,name,school,place,campus,sources} = item;
    return {id,type,name,school,place,campus,sources,status:'pending'};
  });
}

export async function readScholarshipUpdates(db,now=Date.now()) {
  const rows = await scholarshipChecks(db);
  const entries = scholarshipSources.map(({id,url}) => {
    const row = rows.get(id);
    return { url,listing:scholarshipListings[url] ?? null,checked:row?.checked_at ?? null,succeeded:row?.succeeded_at ?? null,
      changed:row?.changed_at ?? null,status:row?.status ?? 'waiting' };
  });
  return { sources:entries,scholarships:verifiedScholarships(entries,now) };
}
