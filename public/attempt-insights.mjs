export const difficultyLabels = { basic:'Nền tảng', core:'Vận dụng', advanced:'Thử thách' };

const admissionsBenchmarks = [];

export function compareMockScores(data,subject,now=Date.now()) {
  const mode = data.kind ?? data.mode;
  if (!['mock','simulation'].includes(mode) || !data.finished || data.total !== subject.count
    || !Number.isInteger(data.score) || data.score < 0 || data.score > data.total) return [];
  const beijingDay = new Date(now+8*3_600_000).toISOString().slice(0,10);
  return admissionsBenchmarks.filter(({opens,closes}) => opens <= beijingDay && beijingDay <= closes).map((entry)=>{
    const {minimum} = entry;
    if (minimum === null) return { ...entry,status:'pending' };
    const additional = Math.max(0,Math.ceil(minimum*data.total/100)-data.score);
    return { ...entry,additional,status:additional ? 'more-practice' : 'met' };
  });
}

function tally() {
  return { correct:0, wrong:0, blank:0, total:0 };
}

function record(metrics,status) {
  metrics.total++;
  metrics[status]++;
}

export function summarizeAttempt(data, subject) {
  const totals = tally();
  const topics = new Map();
  const levels = new Map();
  for (const item of data.items) {
    const status = !Object.hasOwn(data.answers,item.id) ? 'blank' : item.correct ? 'correct' : 'wrong';
    const level = Object.hasOwn(difficultyLabels,item.level) ? item.level : 'unrated';
    if (!topics.has(item.topic)) topics.set(item.topic,tally());
    if (!levels.has(level)) levels.set(level,tally());
    record(totals,status);
    record(topics.get(item.topic),status);
    record(levels.get(level),status);
  }
  const answered = totals.correct + totals.wrong;
  const seconds = Math.max(0,Math.round((Math.min(data.finished,data.deadline ?? data.finished)-data.created)/1000));
  const priority = [...topics].filter(([,row]) => row.wrong > 0)
    .sort((a,b) => b[1].wrong-a[1].wrong || a[1].correct/a[1].total-b[1].correct/b[1].total)
    .slice(0,3);
  const strengths = [...topics].filter(([,row]) => row.total >= 3 && row.correct*5 >= row.total*4);
  return { totals,topics,levels,answered,seconds,priority,strengths,
    secondsPerAnswer:answered ? Math.round(seconds/answered) : null,
    officialPace:subject.minutes*60/subject.count,
  };
}

export function compatibleOptions(facets,{ language, chinese, topic='', level='' }) {
  const count = (row) => !chinese && language === 'zh' ? row.zh : row.count;
  const topics = new Map();
  const levels = new Map();
  for (const row of facets) {
    const amount = count(row);
    if (amount <= 0) continue;
    topics.set(row.topic,(topics.get(row.topic) ?? 0)+amount);
    if (!topic || row.topic === topic) levels.set(row.level,(levels.get(row.level) ?? 0)+amount);
  }
  const total = facets.filter((row) => (!topic || row.topic === topic) && (!level || row.level === level))
    .reduce((sum,row) => sum+count(row),0);
  return { topics,levels,total };
}

export function practiceSelection(facets, selection) {
  const { topic,level } = selection;
  const { topics,levels,total } = compatibleOptions(facets,selection);
  // A link or an earlier selection can become unavailable after a language or bank update.
  if (topic && !topics.has(topic)) topics.set(topic,0);
  if (level && !levels.has(level)) levels.set(level,0);
  return { topics,levels,total };
}
