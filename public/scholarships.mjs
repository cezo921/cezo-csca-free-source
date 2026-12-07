import { translate } from './i18n.mjs';

export const scholarshipChecked = '';

export const scholarshipTypes = {
  bilateral:'Chính phủ Trung Quốc · Type A',
  csc:'Chính phủ Trung Quốc · Type B',
  municipal:'Chính quyền địa phương',
  university:'Học bổng của trường',
};

export const campusPhotos = {};

export function dateInZone(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en',{ timeZone,year:'numeric',month:'2-digit',day:'2-digit' }).formatToParts(now);
  const date = Object.fromEntries(parts.map(({type,value}) => [type,value]));
  return `${date.year}-${date.month}-${date.day}`;
}

export function cycleStatus(round, today) {
  if (round.opens && today < round.opens) return 'upcoming';
  if (today > round.closes) return 'closed';
  return 'open';
}

const order = { open:0,upcoming:1,pending:2,closed:3 };

export function scholarshipStatus(item, today, showUpcoming=false) {
  const rounds = item.rounds.map((round) => ({ ...round,status:cycleStatus(round,today) }));
  const candidates = showUpcoming ? rounds.filter(({status}) => status === 'upcoming') : [];
  const [next] = (candidates.length ? candidates : [...rounds]).sort((a,b) => order[a.status]-order[b.status]
    || (a.status === 'closed' ? b.closes.localeCompare(a.closes)
      : a.status === 'upcoming' ? a.opens.localeCompare(b.opens) : a.closes.localeCompare(b.closes)));
  return { status:next.status,nextDate:next.status === 'upcoming' ? next.opens : next.closes,rounds };
}

const fold = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

function matchesSearch(item, terms) {
  const labels = [item.school,item.name,item.place ?? '',scholarshipTypes[item.type],item.eligibility];
  const translated = labels.flatMap((label) => [translate(label,'en'),translate(label,'zh-Hans')]);
  const words = fold([...labels,item.search,...translated].join(' ')).split(' ');
  return terms.every((term) => words.some((word) => word.startsWith(term) || (/\p{Script=Han}/u.test(term) && word.includes(term))));
}

export function scholarshipResults(items,{ search='',type='',status='current' }={},now=new Date()) {
  const terms = fold(search).split(' ').filter(Boolean);
  const vietnamDate = dateInZone(now,'Asia/Ho_Chi_Minh');
  const chinaDate = dateInZone(now,'Asia/Shanghai');
  return items.map((item) => item.status === 'pending' ? item
    : { ...item,...scholarshipStatus(item,item.zone ? vietnamDate : chinaDate,status === 'upcoming') })
    .filter((item) => (status === 'current' ? item.status !== 'closed' : status === 'all' || item.status === status)
      && (!type || item.type === type)
      && matchesSearch(item,terms))
    .sort((a,b) => order[a.status]-order[b.status] || (a.status === 'closed'
      ? b.nextDate.localeCompare(a.nextDate) : (a.nextDate ?? '').localeCompare(b.nextDate ?? '')));
}
