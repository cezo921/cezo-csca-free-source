import { checked, examScheduleReviewed, examTimeSlots, officialCheckInterval, sources, subjects, syllabusTopics } from './catalog.mjs';
import { campusPhotos, scholarshipChecked, scholarshipTypes, scholarshipResults } from './scholarships.mjs';
import { createLearningUI, greetingForHour } from './learning-ui.mjs';
import { createReviewUI } from './review-ui.mjs';
import { feedbackFor } from './feedback.mjs';
import { compareMockScores, summarizeAttempt, difficultyLabels, practiceSelection } from './attempt-insights.mjs';
import { libraryReferences, studyNotes } from './library.mjs';
import { createCurriculumUI } from './curriculum-ui.mjs';
import { initializeLocalization, translate } from './i18n.mjs';
import { applyAppearance, renderAppearanceEditor } from './appearance.mjs';
import { privacyText } from './privacy-ui.mjs';

const main = document.querySelector('main');
const themeToggle = document.querySelector('#theme-toggle');
const themeKey = 'cezo-ui-theme';
const themeColor = document.querySelector('meta[name="theme-color"]');

function setDarkMode(enabled) {
  document.documentElement.toggleAttribute('data-dark', enabled);
  themeToggle.setAttribute('aria-pressed', String(enabled));
  themeColor.content = enabled ? '#111c18' : '#f5f7f4';
}

let savedTheme;
try { savedTheme = localStorage.getItem(themeKey); } catch {}
setDarkMode(savedTheme === 'dark');
themeToggle.addEventListener('click', () => {
  const enabled = themeToggle.getAttribute('aria-pressed') === 'false';
  setDarkMode(enabled);
  try { localStorage.setItem(themeKey, enabled ? 'dark' : 'light'); } catch {}
});
themeToggle.hidden = false;

const ambientToggle = document.querySelector('#ambient-toggle');
const ambientKey = 'cezo-ui-ambient';
const ambientMotion = matchMedia('(prefers-reduced-motion: reduce)');
let ambientPreference;
try { ambientPreference = localStorage.getItem(ambientKey); } catch {}
function updateAmbient() {
  const enabled = ambientPreference ? ambientPreference === 'on' : !ambientMotion.matches;
  document.documentElement.toggleAttribute('data-ambient-off',!enabled);
  document.documentElement.toggleAttribute('data-ambient-on',enabled);
  ambientToggle.setAttribute('aria-pressed',String(enabled));
}
ambientMotion.addEventListener('change',updateAmbient);
updateAmbient();
ambientToggle.addEventListener('click',()=>{
  ambientPreference = ambientToggle.getAttribute('aria-pressed') === 'true' ? 'off' : 'on';
  updateAmbient();
  try { localStorage.setItem(ambientKey,ambientPreference); } catch {}
});
ambientToggle.hidden = false;

initializeLocalization();
const contactStatus = document.querySelector('.contact-status');
for (const button of document.querySelectorAll('[data-copy-contact]')) {
  const value = document.getElementById(button.dataset.copyContact);
  button.addEventListener('click', async () => {
    contactStatus.textContent = '';
    try {
      await navigator.clipboard.writeText(value.textContent.trim());
      contactStatus.textContent = 'Đã sao chép.';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(value);
      selection.removeAllRanges();
      selection.addRange(range);
      contactStatus.textContent = 'Nội dung đã được chọn. Hãy sao chép thủ công.';
    }
  });
  button.hidden = false;
}
const wechatQr = document.querySelector('#wechat-qr-dialog');
if (typeof wechatQr.showModal === 'function') {
  const qrLink = document.querySelector('#wechat-qr-link');
  qrLink.setAttribute('aria-haspopup','dialog');
  qrLink.addEventListener('click',(event)=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    wechatQr.showModal();
  });
}

const menu = document.querySelector('#site-menu');
const menuToggle = document.querySelector('#menu-toggle');
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

function setMenu(open) {
  menu.toggleAttribute('data-open',open);
  menuToggle.setAttribute('aria-expanded',String(open));
}

menuToggle.addEventListener('click',()=>{
  const open = menuToggle.getAttribute('aria-expanded') === 'false';
  setMenu(open);
  if (open) (menu.querySelector('[aria-current="page"]') ?? menu.querySelector('[data-nav]')).focus();
});
menu.addEventListener('click',(event)=>{
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown',(event)=>{
  if (event.key === 'Escape' && menu.hasAttribute('data-open')) {
    setMenu(false);
    menuToggle.focus();
  }
});
document.addEventListener('pointerdown',(event)=>{
  if (menu.hasAttribute('data-open') && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
const subjectById = Object.fromEntries(subjects.map((subject) => [subject.id, subject]));
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const letter = (index) => 'ABCD'[index] ?? '—';
const modes = {
  practice:'Luyện tập', timed:'Bài rút gọn có giờ', mock:'Thi thử đủ thời lượng', simulation:'Mô phỏng thi tại nhà',
  diagnostic:'Đánh giá đầu vào', mistakes:'Ôn lại câu sai', saved:'Luyện từ câu đã lưu', similar:'Câu tương tự',
};
const modeLabel = (mode) => modes[mode] ?? 'Luyện tập';
const homeTestHandbook = 'https://csca.cn/files/CSCA%20Home-based%20Handbook%20for%20Test%20Takers%20%28September%202026%20Edition%29.pdf';
const lang = (subject) => ['stem', 'humanities'].includes(subject) ? 'zh-Hans' : 'en';
const questionLang = (item, subject) => item.language === 'zh' ? 'zh-Hans' : lang(subject);
const formatDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
let routeVersion = 0;
let timer;
let stopHomeCarousel;

function redirectToSignIn() {
  const entry = new URL('/dang-nhap',location.origin);
  entry.searchParams.set('next',location.pathname+location.search+location.hash);
  const language = new URLSearchParams(location.search).get('lang');
  if (language) entry.searchParams.set('lang',language);
  location.replace(entry.href);
}

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch('/api/' + path, { method, headers, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && data.error === 'Vui lòng đăng nhập.') redirectToSignIn();
    if (data.privacy === '/quyen-rieng-tu/du-lieu') redirectToPrivacy();
    const error = new Error(data.error || 'Yêu cầu chưa thực hiện được.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function redirectToPrivacy() {
  const destination = new URL('/quyen-rieng-tu/du-lieu',location.origin);
  destination.searchParams.set('next',location.pathname+location.search+location.hash);
  destination.searchParams.set('lang',document.documentElement.lang);
  location.replace(destination.href);
}

function link(source, label) {
  return '<a href="' + escape(source.url) + '" target="_blank" rel="noopener noreferrer">'
    + escape(label ?? source.name) + '</a>';
}

function heading(title, description) {
  return '<div class="page-head"><h1>' + escape(title) + '</h1><p class="lead">' + escape(description) + '</p></div>';
}

const curriculum = createCurriculumUI({ main,escape,heading,link });

function greet(account = {}) {
  const greeting = document.querySelector('#account-greeting');
  const name = account.signedIn ? account.displayName : null;
  const named = greeting.querySelector('#named-greeting');
  named.hidden = !name;
  named.querySelector('b').textContent = name ?? '';
  greeting.querySelector('#generic-greeting').hidden = Boolean(name);
  greeting.querySelector('#period-greeting').textContent = greetingForHour(new Date().getHours());
}

const learning = createLearningUI({ main, api, escape, heading, greet, current:(version) => version === routeVersion });
const review = createReviewUI({ main,api,escape,heading,adminNavigation,current:(version) => version === routeVersion });

function subjectCards(catalog, wide = false) {
  return '<div class="subjects ' + (wide ? 'subjects-wide' : '') + '">' + subjects.map((subject) => {
    const count = catalog.counts[subject.id] ?? 0;
    const start = '#start/' + subject.id;
    const actions = count ? '<div class="actions"><a class="button" href="' + start + '/practice">Luyện ngay</a>'
      + '<a class="button button-plain" href="' + start + '/timed">Có giờ</a></div>'
      : '<p>Chưa có câu hỏi đang mở.</p>';
    return `<article class="card subject"><span class="subject-icon ${subject.color}">${icon(subject.id)}</span>
      <h3>${subject.name}</h3><p>${subject.description}</p>
      <div class="meta">${count} câu trong ngân hàng · ${catalog.translations[subject.id] > 0 ? 'Anh / Trung' : subject.practice}</div>${actions}</article>`;
  }).join('') + '</div>';
}

function assessmentNotice(includeScore = false) {
  return `<aside class="notice assessment-notice" aria-label="Lưu ý về đề luyện CSCA">
    <p>CEZO tự biên soạn toàn bộ câu hỏi luyện tập và đề mô phỏng theo đề cương CSCA.</p>
    ${includeScore ? '<p>CEZO chấm theo đáp án lưu sẵn để bạn tự đánh giá năng lực và xác định phần cần ôn thêm. Điểm trên CEZO dùng để tham khảo. Kết quả thi chính thức do ban tổ chức CSCA cấp.</p>' : ''}
  </aside>`;
}

function home(catalog) {
  const total = Object.values(catalog.counts).reduce((sum, count) => sum + count, 0);
  return `<section class="home-carousel" aria-label="Ôn thi và tra cứu du học">
    <div class="hero-track" id="home-slides" tabindex="0" aria-label="Dùng phím mũi tên để chuyển thẻ">
    <section class="hero" aria-labelledby="welcome">
    <div class="hero-art" aria-hidden="true"><span></span><span></span><span></span><span></span><b></b><b></b></div>
    <div class="hero-copy"><span class="eyebrow">Ôn thi đại học tại Trung Quốc</span>
      <h1 id="welcome">Ôn CSCA,<br><em>từng câu một.</em></h1>
      <p>Chọn môn, luyện với câu hỏi gốc CEZO và xem lời giải tiếng Việt sau khi nộp bài.</p>
      <div class="actions"><a class="button button-light" href="/luyen-thi-csca">Chọn môn luyện tập</a>
      <a class="button hero-secondary" href="/thi-thu-csca">Vào phòng thi thử</a></div></div>
    </section>
    <section class="hero hero-study" aria-labelledby="study-slide-title">
      <div class="hero-study-art" aria-hidden="true">${icon('cap')}</div>
      <div class="hero-copy">
        <h2 id="study-slide-title">Du học &amp; học bổng</h2>
        <p>Tra cứu trường đại học Trung Quốc, điều kiện học bổng và hạn nộp hồ sơ đã đối chiếu với nguồn chính thức.</p>
        <div class="actions"><a class="button button-light" href="/du-hoc-hoc-bong">Tra cứu học bổng</a>
        </div>
      </div>
    </section>
    <section class="hero hero-updates" aria-labelledby="updates-slide-title">
      <div class="hero-study-art" aria-hidden="true">${icon('calendar')}</div>
      <div class="hero-copy">
        <h2 id="updates-slide-title">Lịch và thông báo CSCA</h2>
        <p>Xem ngày thi đã đối chiếu và mở thông báo của ban tổ chức để kiểm tra hạn đăng ký hoặc thay đổi lịch.</p>
        <div class="actions"><a class="button button-light" href="/lich-thi-csca">Xem lịch và thông báo</a></div>
      </div>
    </section></div>
    <div class="hero-controls"><span class="hero-hint">Vuốt hoặc kéo ngang để xem thêm</span>
      <div class="hero-pagination">
        <button type="button" id="hero-rotation" aria-label="Tạm dừng tự chuyển banner" aria-controls="home-slides">
          <span class="hero-pause">${icon('pause')}</span><span class="hero-play">${icon('play')}</span>
        </button>
        <button type="button" id="hero-prev" aria-label="Thẻ trước" aria-controls="home-slides" aria-disabled="true">${icon('left')}</button>
        <span id="hero-position" role="status" aria-atomic="true"></span>
        <button type="button" id="hero-next" aria-label="Thẻ tiếp theo" aria-controls="home-slides" aria-disabled="false">${icon('right')}</button>
      </div>
    </div></section>
    <section class="metric-strip" aria-label="Ngân hàng câu hỏi">
      <div class="metric"><strong>${subjects.filter(({ id }) => catalog.counts[id]).length}</strong><span>môn luyện tập</span></div>
      <div class="metric"><strong>${total}</strong><span>câu hỏi gốc CEZO</span></div>
      <div class="metric"><strong>${subjects.filter((subject) => catalog.counts[subject.id] >= subject.count).length}</strong><span>môn có đề đủ thời lượng</span></div>
    </section>
    <section class="panel home-benefits" aria-labelledby="home-benefits-title">
      <h2 id="home-benefits-title">Ôn CSCA miễn phí trên CEZO</h2>
      <ul class="quick-study">
        <li><a href="#diagnostic"><span class="quick-icon mint">${icon('target')}</span><span><strong>Biết phần cần ôn</strong><small>Đánh giá với 10 câu theo môn</small></span></a></li>
        <li><a href="/thi-thu-csca"><span class="quick-icon sand">${icon('exam')}</span><span><strong>Thi thử có giờ</strong><small>Xem điểm và lời giải tiếng Việt</small></span></a></li>
        <li><a href="#notebook"><span class="quick-icon lilac">${icon('notebook')}</span><span><strong>Ôn lại câu sai</strong><small>Làm lại câu sai và câu đã lưu</small></span></a></li>
        <li><a href="#progress"><span class="quick-icon sky">${icon('progress')}</span><span><strong>Theo dõi tiến độ</strong><small>Xem chủ đề cần luyện thêm</small></span></a></li>
        <li><a href="/du-hoc-hoc-bong"><span class="quick-icon rose">${icon('cap')}</span><span><strong>Tra cứu học bổng</strong><small>Xem điều kiện, hạn nộp và nguồn chính thức</small></span></a></li>
      </ul>
    </section>

    ${assessmentNotice(true)}
    <div class="dashboard"><section><div class="section-heading"><h2>Chọn môn học</h2></div>${subjectCards(catalog)}</section>
    <aside class="panel format-panel"><span class="eyebrow">CSCA chính thức</span><h2>Cấu trúc kỳ thi</h2>
      <ul class="format-list"><li><strong>Toán · Lý · Hóa</strong><span>48 câu · 60 phút mỗi môn</span></li>
      <li><strong>Trung văn chuyên ngành</strong><span>80 câu · 90 phút mỗi khối</span></li></ul>
      <p class="small">Môn và ngôn ngữ đăng ký tùy trường, ngành và diện hồ sơ.</p>
      <a href="#exam">Xem cấu trúc và đề cương</a><p class="section-space"><a href="#guide">Lịch thi và chuẩn bị hồ sơ</a></p></aside></div>`;
}

function setupHomeCarousel() {
  const track = main.querySelector('#home-slides');
  const carousel = track.closest('.home-carousel');
  const rotation = main.querySelector('#hero-rotation');
  const previous = main.querySelector('#hero-prev');
  const next = main.querySelector('#hero-next');
  const position = main.querySelector('#hero-position');
  const count = track.childElementCount;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const lifecycle = new AbortController();
  let autoplay = !motion.matches;
  let hovering = false;
  let rotationTimer;
  let drag;
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  const move = (index, wrap = false) => track.scrollTo({
    left:Math.max(0,Math.min(index,count-1))*track.clientWidth,
    behavior:motion.matches || wrap ? 'auto' : 'smooth',
  });

  function scheduleRotation() {
    clearTimeout(rotationTimer);
    if (!autoplay || hovering || drag || document.hidden) return;
    rotationTimer = setTimeout(()=>{
      const index = current();
      move((index+1)%count,index === count-1);
      scheduleRotation();
    },6000);
  }

  function setAutoplay(enabled) {
    autoplay = enabled;
    rotation.toggleAttribute('data-paused',!enabled);
    rotation.setAttribute('aria-label',enabled ? 'Tạm dừng tự chuyển banner' : 'Bật tự chuyển banner');
    position.setAttribute('aria-live',enabled ? 'off' : 'polite');
    scheduleRotation();
  }

  function updateControls() {
    const index = current();
    const summary = `${index+1} / ${count}`;
    if (position.textContent !== summary) position.textContent = summary;
    previous.setAttribute('aria-disabled',String(index === 0));
    next.setAttribute('aria-disabled',String(index === count-1));
  }
  updateControls();
  setAutoplay(autoplay);
  rotation.addEventListener('click',()=>setAutoplay(!autoplay));
  carousel.addEventListener('pointerenter',(event)=>{
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    scheduleRotation();
  });
  carousel.addEventListener('pointerleave',(event)=>{
    if (event.pointerType !== 'mouse') return;
    hovering = false;
    scheduleRotation();
  });
  carousel.addEventListener('focusin',(event)=>{
    if (event.target.matches(':focus-visible')) setAutoplay(false);
  });
  document.addEventListener('visibilitychange',scheduleRotation,{signal:lifecycle.signal});
  motion.addEventListener('change',()=>{ if (motion.matches) setAutoplay(false); },{signal:lifecycle.signal});
  previous.addEventListener('click',()=>move(current()-1));
  next.addEventListener('click',()=>move(current()+1));
  track.addEventListener('scroll',()=>{
    updateControls();
    scheduleRotation();
  },{passive:true,signal:lifecycle.signal});
  track.addEventListener('keydown',(event)=>{
    if (event.target !== track || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(current()+(event.key === 'ArrowRight' ? 1 : -1));
  });
  track.addEventListener('pointerdown',(event)=>{
    scheduleRotation();
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a,button')) return;
    drag = { id:event.pointerId,x:event.clientX,left:track.scrollLeft,index:current() };
    clearTimeout(rotationTimer);
    track.setPointerCapture(event.pointerId);
    track.dataset.dragging = '';
  });
  track.addEventListener('pointermove',(event)=>{
    if (drag?.id === event.pointerId) track.scrollLeft = drag.left+drag.x-event.clientX;
  });
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const distance = drag.x-event.clientX;
    const index = event.type === 'pointerup' && Math.abs(distance) > 45 ? drag.index+Math.sign(distance) : drag.index;
    drag = undefined;
    delete track.dataset.dragging;
    move(index);
    scheduleRotation();
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) track.addEventListener(event,finishDrag);
  return ()=>{
    lifecycle.abort();
    clearTimeout(rotationTimer);
  };
}

function practice(catalog) {
  return heading('Luyện tập CSCA', 'Chọn luyện tự do hoặc làm bài rút gọn có giờ. Mỗi lượt có tối đa '
    + catalog.maxQuestions + ' câu. Lời giải tiếng Việt xuất hiện sau khi nộp bài.') + assessmentNotice() + subjectCards(catalog, true);
}

function examRooms(catalog, mode) {
  const mock = mode === 'mock';
  return heading(mock ? 'Phòng thi thử CSCA' : 'Đánh giá đầu vào',
    mock ? 'Đề CEZO theo số câu và thời lượng CSCA công bố. Đề Toán, Lý, Hóa có ít nhất ba câu mỗi mảng. Đề Trung văn có đủ sáu dạng theo đề cương.'
      : 'Mỗi bài lấy 10 câu trải rộng các chủ đề hiện có. Kết quả dùng để gợi ý phần cần ôn thêm.')
    + assessmentNotice(mock)
    + (mock ? `<section class="panel mock-intro"><h2>Đánh giá năng lực sau thi thử</h2>
      <p>CEZO phối hợp câu nền tảng, vận dụng và suy luận nhiều bước, đồng thời ưu tiên các dạng bài khác nhau. Mức độ được đối chiếu với câu mẫu công khai khi có.</p>
      <p>Sau khi nộp đề đủ thời lượng, bạn xem điểm, chủ đề cần luyện và đối chiếu điểm thử của môn vừa làm với mốc do các trường đang tuyển sinh công bố.</p>
      <p class="small">CEZO chỉ đối chiếu mốc điểm của từng môn. Trường xét tuyển dựa trên điểm CSCA chính thức và các điều kiện riêng của ngành.</p></section>` : '')
    + '<div class="subjects subjects-wide">' + subjects.map((subject) => {
      const count = catalog.counts[subject.id] ?? 0;
      const size = mock ? subject.count : 10;
      return `<article class="card subject"><span class="subject-icon ${subject.color}">${icon(subject.id)}</span>
      <h3>${subject.name}</h3><div class="meta">${size} câu${mock ? ' · '+subject.minutes+' phút' : ''}</div>
      ${count >= size ? mock ? `<a class="button" href="#start/${subject.id}/simulation">Mô phỏng thi tại nhà</a>
      <a href="#start/${subject.id}/mock">Thi thử linh hoạt</a>`
      : `<a class="button" href="#start/${subject.id}/${mode}">Chọn bài đánh giá</a>` : '<p>Đang bổ sung câu hỏi cho bài này.</p>'}</article>`;
    }).join('') + '</div>';
}

function exam() {
  return heading('Cấu trúc kỳ thi CSCA', 'Thông tin theo giới thiệu kỳ thi của CSCA. Các môn dùng câu hỏi trắc nghiệm và thang điểm 0–100.')
    + `<div class="panel table-wrap"><table><thead><tr><th scope="col">Môn</th><th scope="col">Ngôn ngữ thi</th><th scope="col">Số câu</th><th scope="col">Thời lượng</th><th scope="col">Tài liệu</th></tr></thead>
    <tbody>${subjects.map((subject) => `<tr><th scope="row">${subject.name}</th><td>${subject.languages}</td><td>${subject.count}</td><td>${subject.minutes} phút</td><td>${link(sources[subject.syllabus ?? subject.source], 'PDF đề cương')} · <a href="#library/${subject.id}">Giáo trình CEZO</a></td></tr>`).join('')}</tbody></table></div>
    <section class="section-space"><div class="section-heading"><h2>Chủ đề trong đề cương 2025</h2></div>
    <div class="directory">${syllabusTopics.map(([name, scope]) => `<article class="card"><h3>${escape(name)}</h3><p>${escape(scope)}</p></article>`).join('')}</div>
    <p class="small">Giáo trình CEZO có bài tự kiểm tra cho từng môn. Cổng CSCA hiện có câu mẫu Toán, Lý, Hóa.</p></section>
    <div class="panel section-space"><h2>Chọn môn theo hồ sơ</h2><p>Xem yêu cầu của trường và ngành trước khi chọn môn, ngôn ngữ thi và kỳ thi. Nguồn của CSCA và hướng dẫn Thượng Hải có phạm vi khác nhau.</p>
    <div class="actions">${link(sources.exam)} ${link(sources.shanghai)}</div></div>`;
}

function guide(examDates) {
  const dateOnly = new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeZone:'UTC'});
  const now = new Date(Date.now()+8*3_600_000).toISOString().slice(0,10);
  const upcoming = examDates.find(([,end]) => end >= now);
  const days = upcoming && Math.ceil((Date.parse(upcoming[0])-Date.parse(now))/86_400_000);
  return heading('Cẩm nang CSCA','Xem lịch công bố, quy trình đăng ký và các bước chuẩn bị cho hình thức thi của bạn.')
    + `<section class="panel"><h2>Lịch thi theo thông báo CSCA</h2>
    ${upcoming ? '<p class="notice">'+(days > 0 ? 'Còn '+days+' ngày tới ngày đầu của đợt gần nhất.' : 'Đợt thi gần nhất đang diễn ra theo ngày công bố.')+'</p>' : ''}
    ${examDates.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Bắt đầu</th><th scope="col">Kết thúc</th><th scope="col">Trạng thái ngày thi</th></tr></thead><tbody>
    ${examDates.map(([start,end]) => `<tr><td>${dateOnly.format(Date.parse(start))}</td><td>${dateOnly.format(Date.parse(end))}</td>
    <td>${end < now ? 'Đã qua' : start <= now ? 'Đang diễn ra' : 'Sắp tới'}</td></tr>`).join('')}</tbody></table></div>
    ` : '<p class="notice">Chưa cập nhật</p>'}
    <p class="small">Giờ từng môn, hạn đăng ký và lịch tại điểm thi xem trên cổng chính thức.</p>
    <div class="actions"><a href="#updates">Theo dõi lịch và thông báo</a>${link(sources.schedule,'Mở cổng chính thức')}</div></section>
    <section class="directory section-space">
    <article class="panel"><h2>Chọn môn</h2><p>Tra cấu trúc kỳ thi và đề cương, sau đó hỏi trường dự định nộp về môn bắt buộc, ngôn ngữ và kết quả được chấp nhận.</p>
    <a href="#exam">Xem cấu trúc và đề cương</a></article>
    <article class="panel"><h2>Đăng ký</h2><p>Xác nhận đợt thi, chuẩn bị giấy tờ và ảnh, rồi đăng ký trên cổng CSCA. Kiểm tra hạn theo giờ Bắc Kinh trong thông báo đợt thi.</p>
    ${link(sources.registration,'Mở quy trình đăng ký')}</article>
    <article class="panel"><h2>Thi tại nhà</h2><p>Kiểm tra máy chính, thiết bị giám sát, kết nối và không gian theo sổ tay của đợt thi. Xem lịch kiểm tra kỹ thuật do CSCA công bố.</p>
    ${link(sources.handbook,'Mở sổ tay chính thức')}</article></section>
    <section class="panel section-space"><h2>Câu hỏi thường gặp</h2>
    <details><summary>Điểm luyện tập có dùng nộp hồ sơ được không?</summary><p>Hồ sơ tuyển sinh dùng phiếu điểm do CSCA cấp. CEZO hiển thị kết quả bài luyện để bạn tự theo dõi.</p></details>
    <details><summary>Tra cứu điều kiện học bổng ở đâu?</summary><p>Mở trang du học, xem danh mục, rồi xác nhận thông báo đúng năm tuyển sinh và ngành.</p><a href="#study">Mở mục du học & học bổng</a></details>
    <details><summary>Xem lại bài trên thiết bị khác như thế nào?</summary><p>Tạo hồ sơ rồi lưu mã khôi phục. Mở mục Hồ sơ học tập trên thiết bị kia và nhập mã.</p><a href="#profile">Mở hồ sơ học tập</a></details></section>`;
}

function sourcePage() {
  return heading('Nguồn tài liệu', 'Đối chiếu nguồn ngày ' + checked + '. Các câu luyện, đáp án và lời giải được biên soạn cho CEZO.')
    + [...new Set(Object.values(sources).map(({ group }) => group))].map((group) =>
      '<section class="section-space"><h2>' + escape(group) + '</h2><div class="stack">'
      + Object.values(sources).filter((source) => source.group === group).map((source) =>
        `<article class="card source-card"><h3>${link(source)}</h3><p>${escape(source.use)}</p><p class="small">${escape(source.rights)}
        ${source.license ? link({ url: source.license }, 'Xem điều khoản') : ''}</p></article>`).join('') + '</div></section>',
    ).join('');
}

function libraryNotes() {
  main.innerHTML = heading('Thư viện ôn tập','Ghi chú ngắn, ví dụ có lời giải và tài liệu tham khảo theo môn.')
    + `<p><a href="#library">Về giáo trình CSCA</a></p><p class="small">Ghi chú và ví dụ của CEZO bằng tiếng Việt.</p><div class="controls"><label class="field">Môn<select id="library-subject"><option value="all">Tất cả môn</option>
    ${subjects.map(({id,name}) => `<option value="${id}">${escape(name)}</option>`).join('')}</select></label></div>
    <div id="library-content"></div>`;
  const choice = main.querySelector('#library-subject');
  function render() {
    const subject = choice.value;
    const notes = studyNotes.filter((note) => subject === 'all' || note.subject === subject);
    main.querySelector('#library-content').innerHTML = `<section class="section-space"><h2>Ghi chú CEZO</h2><div class="directory">
      ${notes.map((note) => `<article class="panel"><p class="small">${escape(subjectById[note.subject].name)} · ${escape(note.topic)}</p>
      <div data-original lang="vi"><h3>${escape(note.title)}</h3><p>${escape(note.method)}</p><p>${escape(note.example)}</p></div>
      <div class="actions"><a href="#start/${note.subject}/practice/${encodeURIComponent(note.topic)}">Luyện chủ đề</a>
      ${link(sources[note.source],'Nguồn tham khảo')}</div></article>`).join('')}</div></section>
      <section class="panel section-space"><h2>${subject === 'all' ? 'Tài liệu chính thức' : 'Đề cương và sách tham khảo'}</h2>
      <ul>${libraryReferences[subject].map((key) => `<li>${link(sources[key])}</li>`).join('')}</ul>
      <a href="#sources">Xem thông tin nguồn và giấy phép</a></section>`;
  }
  choice.addEventListener('change',render);
  render();
}

function updatesPage(version) {
  const date = new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeZone:'UTC'});
  const day = (value) => `<time datetime="${value}">${date.format(Date.parse(value))}</time>`;
  const scheduleDate = (first,last) => `${day(first)} – ${day(last)}`;
  main.innerHTML = heading('Lịch và thông báo CSCA','Xem ngày thi, giờ từng môn và thông báo của ban tổ chức bằng tiếng Việt.')
    + `<section class="panel exam-schedule"><h2>Các đợt thi sắp tới</h2>
      <p class="small"><span>CEZO đối chiếu công bố CSCA ngày</span> ${day(examScheduleReviewed)}.</p>
      <div class="actions">${link(sources.examNotice,'Xem hình lịch gốc trên CSCA')}${link(sources.candidateLogin,'Mở tài khoản thí sinh')}</div>
      <p id="updates-error" class="notice error" role="status" hidden></p>
      <div id="updates-content"><p role="status">Đang tải lần kiểm tra gần nhất…</p></div>
    </section>
    <section class="section-space"><h2>Thông báo chính thức CSCA</h2>
      <div class="exam-notices">
        <article class="panel"><h3>Lịch thi 2026–2027</h3>
          <p>Mỗi đợt thi diễn ra trong hai ngày. Ngày đầu thi Trung văn chuyên ngành và Toán. Ngày thứ hai thi Vật lý và Hóa học.</p>
          <p>CSCA công bố kết quả trong vòng 10 ngày làm việc kể từ khi đợt thi kết thúc, áp dụng từ đợt tháng 11/2026.</p>
          ${link(sources.examNotice,'Đọc thông báo lịch thi gốc')}
        </article>
        <article class="panel"><h3>Chuẩn bị thi tại nhà</h3>
          <p>Xem sổ tay tháng 9/2026 để kiểm tra thiết bị, chuẩn bị giấy báo thi và xem quy trình vào phòng thi.</p>
          ${link(sources.handbook,'Mở sổ tay CSCA')}
        </article>
        <article class="panel"><h3>Đăng ký dự thi</h3>
          <p>Chuẩn bị giấy tờ tùy thân và ảnh thẻ theo hướng dẫn CSCA. Kiểm tra lịch đăng ký và thông tin trên giấy báo thi của đợt đã chọn.</p>
          ${link(sources.registration,'Xem quy trình đăng ký')} · ${link(sources.announcements,'Xem thông báo mới nhất của CSCA')}
        </article>
      </div>
    </section>
    <details class="panel section-space"><summary>Nguồn theo dõi tự động</summary>
      <p>CEZO đối chiếu nguồn của ĐH Khoa học và Công nghệ Bắc Kinh mỗi 2 ngày. Hãy dùng thông báo của CSCA và giấy báo thi để xác nhận giờ thi.</p>
      <div id="updates-monitor"></div>
    </details>`;
  const stamp = new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'});
  const summary = (source) => {
    const old = source.succeeded && Date.now()-source.succeeded > officialCheckInterval;
    const state = source.status === 'waiting' ? 'Đang chờ lần kiểm tra đầu tiên.'
      : source.status === 'unavailable' ? 'Nguồn tạm thời không đọc được. CEZO giữ dữ liệu hợp lệ gần nhất.'
      : old ? 'Đã quá 2 ngày kể từ lần đọc thành công.' : 'Đã đọc nguồn thành công.';
    const times = [['Kiểm tra',source.checked],['Thành công',source.succeeded],['Thay đổi dữ liệu',source.changed]];
    return `<p class="small"><span>${state}</span> ${times.filter(([,value])=>value).map(([label,value])=>`<span>${label}</span> ${stamp.format(value)}`).join(' · ')}${source.checked ? ' <span>(giờ Việt Nam)</span>' : ''}</p>`;
  };
  async function refresh() {
    try {
      const { schedule,notices } = await api('official-updates');
      if (version !== routeVersion) return;
      main.querySelector('#updates-error').hidden = true;
      const upcoming = schedule.items;
      main.querySelector('#updates-content').innerHTML = !upcoming.length ? '<p class="notice">Chưa cập nhật</p>' :
        `<div class="exam-calendar-layout">
          <figure class="exam-calendar-figure">
            <svg viewBox="0 0 240 148" role="img" aria-labelledby="exam-calendar-title">
              <title id="exam-calendar-title">Minh họa ngày thi CSCA gần nhất</title>
              <rect width="240" height="148" rx="16" fill="#153f34"/>
              <path d="M18 42h204" stroke="#577e68"/>
              <text x="24" y="29" fill="#d9fa9e" font-size="14" font-weight="700">CSCA</text>
              <text x="24" y="96" fill="#fff" font-size="46" font-weight="700">${upcoming[0][0].slice(8)}–${upcoming[0][1].slice(8)}</text>
              <text x="25" y="124" fill="#e2eee5" font-size="19">${upcoming[0][0].slice(5,7)}/${upcoming[0][0].slice(0,4)}</text>
            </svg>
            <figcaption>Đợt thi gần nhất · Minh họa của CEZO</figcaption>
          </figure>
          <div class="exam-session-list">${upcoming.map(([first,last],index)=>`<details class="exam-session"${index === 0 ? ' open' : ''}>
            <summary><strong>${scheduleDate(first,last)}</strong>
              <span class="small"><span>Đăng ký</span> · <span>${first === '2026-12-19' ? 'Đã đóng đăng ký' : 'Chưa cập nhật'}</span></span></summary>
            <div class="table-wrap"><table><thead><tr><th scope="col">Ngày thi</th><th scope="col">Môn</th>
              <th scope="col">Giờ Việt Nam (UTC+7)</th><th scope="col">Giờ Bắc Kinh (UTC+8)</th></tr></thead>
            <tbody>${examTimeSlots(first,last).map((slot)=>`<tr><td>${day(slot.day)}</td><th scope="row">${slot.subject}</th><td>${slot.vietnam}</td><td>${slot.beijing}</td></tr>`).join('')}</tbody></table></div>
          </details>`).join('')}</div>
        </div>`;
      main.querySelector('#updates-monitor').innerHTML = `<h3>Ngày thi đã đối chiếu</h3>${summary(schedule)}
        <p>${link({url:schedule.url},'Mở bảng lịch của trường')}</p>
        <h3>Thông báo CSCA trên cổng tuyển sinh của trường</h3>${summary(notices)}
        ${notices.items.length ? `<p>${link(sources.ustbNotice,'Thông báo lịch CSCA 2027 của trường')}</p>` : '<p class="notice">Chưa cập nhật</p>'}
        <p>${link({url:notices.url},'Mở danh sách thông báo của trường')}</p>`;
    } catch {
      if (version !== routeVersion) return;
      const error = main.querySelector('#updates-error');
      error.textContent = 'Chưa tải được lịch đối chiếu. Bạn có thể xem lịch trên cổng CSCA.';
      error.hidden = false;
      main.querySelector('#updates-content').innerHTML = '<p class="notice">Chưa cập nhật</p>';
    }
  }
  void refresh();
}

function study(version) {
  const date = (value) => `<time datetime="${value}">${value.split('-').reverse().join('/')}</time>`;
  const statusLabel = { open:'Đang trong thời gian nộp',upcoming:'Sắp mở',closed:'Đã qua hạn theo lịch',pending:'Chưa cập nhật' };
  main.innerHTML = heading('Du học & học bổng','Tra cứu học bổng cử nhân tại Trung Quốc cho kỳ nhập học 2027, dựa trên thông báo của trường và cơ quan tuyển sinh.')
    + `<section class="panel" aria-label="Bộ lọc học bổng"><div class="controls scholarship-controls">
    <label class="field">Trường, học bổng hoặc ngành<input id="scholarship-search" type="search" placeholder="Ví dụ: Phục Đán, CSC, Kiến trúc"></label>
    <label class="field">Loại học bổng<select id="scholarship-type"><option value="">Tất cả loại</option>
    ${Object.entries(scholarshipTypes).map(([id,label])=>`<option value="${id}">${escape(label)}</option>`).join('')}</select></label>
    <label class="field">Tình trạng<select id="scholarship-status"><option value="current">Đang nhận và sắp mở</option>
    <option value="open">Đang trong thời gian nộp</option><option value="upcoming">Sắp mở</option>
    <option value="pending">Chưa cập nhật</option><option value="closed">Đã qua hạn</option><option value="all">Tất cả</option></select></label></div>
    <p class="small scholarship-note">${scholarshipChecked ? 'Nguồn được đối chiếu ngày '+date(scholarshipChecked)+'.' : 'Chưa có danh mục học bổng trong bản mã nguồn.'} Tình trạng tính theo ngày địa phương và lịch đã công bố. Xem nguồn gốc để xác nhận giờ chốt, điều kiện đầy đủ và thay đổi mới.</p>
    <p id="scholarship-watch" class="small" role="status">Đang tải trạng thái theo dõi nguồn học bổng…</p>
    <details id="scholarship-listings" hidden><summary>Xem các trang thông báo tuyển sinh đang theo dõi</summary><ul></ul></details></section>
    <section class="section-space" aria-labelledby="scholarship-list-title"><h2 id="scholarship-list-title">Học bổng và đợt tuyển</h2>
    <p id="scholarship-count" class="small" role="status">Đang tải…</p><div id="scholarship-results" class="scholarship-grid"></div></section>`;
  const search = main.querySelector('#scholarship-search');
  const type = main.querySelector('#scholarship-type');
  const status = main.querySelector('#scholarship-status');
  const results = main.querySelector('#scholarship-results');
  const watch = main.querySelector('#scholarship-watch');
  const listings = main.querySelector('#scholarship-listings');
  const reviewedSince = Date.parse(scholarshipChecked+'T00:00:00+07:00');
  let currentItems = null;
  let lastResult = '';
  function campusFigure(item) {
    const photo = campusPhotos[item.campus];
    if (!photo) return '';
    return `<figure class="scholarship-campus">
      <img src="${escape(photo.image)}" alt="${escape('Khuôn viên '+item.school)}" loading="lazy" decoding="async">
      <figcaption>${link({url:photo.source},'Nguồn ảnh: website của trường')}</figcaption>
    </figure>`;
  }
  function update() {
    if (!currentItems) return;
    const matches = scholarshipResults(currentItems,{ search:search.value,type:type.value,status:status.value });
    main.querySelector('#scholarship-count').textContent = matches.length ? `${matches.length} học bổng phù hợp` : 'Không tìm thấy học bổng theo bộ lọc này.';
    results.innerHTML = matches.map((item) => `<article class="panel scholarship-card">
      <p class="small">${escape(scholarshipTypes[item.type])}${item.place ? ' · '+escape(item.place) : ''}</p>
      <h3>${escape(item.name)}</h3><p class="scholarship-school">${escape(item.school)}</p>
      ${campusFigure(item)}
      <p class="scholarship-status" data-status="${item.status}">${item.automatic && item.status === 'open' ? 'Đang nhận hồ sơ nhập học · Trường tự xét học bổng'
        : item.status === 'upcoming' && item.rounds.some((round) => round.status === 'open') ? 'Có đợt tiếp theo sắp mở' : statusLabel[item.status]}</p>
      ${item.status === 'pending' ? '<p>Xem nguồn chính thức để kiểm tra hạn nộp và điều kiện.</p>' : `<ul class="scholarship-dates">${item.rounds.map((round) => `<li><strong>${escape(round.name)}</strong> ${round.opens ? date(round.opens)+' – ' : 'đến '}${date(round.closes)}${item.rounds.length > 1 ? ` <span class="small">· ${statusLabel[round.status]}</span>` : ''}</li>`).join('')}
      ${(item.deadlines ?? []).map(({name,date:value})=>`<li><strong>${escape(name)}</strong> ${value ? 'đến '+date(value) : '<span>Chưa cập nhật</span>'}</li>`).join('')}</ul>
      <dl><dt>Đối tượng và điều kiện chính</dt><dd>${escape(item.eligibility)}</dd>
      <dt>Quyền lợi</dt><dd>${escape(item.funding ?? 'Chưa cập nhật')}</dd></dl>
      <details><summary>Cách nộp và lưu ý</summary><p>${escape(item.procedure)}</p></details>`}
      <ul aria-label="Nguồn chính thức" class="scholarship-sources">${item.sources.map((source)=>`<li>${link(source)}</li>`).join('')}</ul></article>`).join('');
    for (const photo of results.querySelectorAll('.scholarship-campus img')) {
      photo.addEventListener('error',() => { photo.hidden = true; },{ once:true });
    }
  }
  search.addEventListener('input',update);
  for (const filter of [type,status]) filter.addEventListener('change',update);
  update();
  async function refreshWatch() {
    try {
      const {sources:entries,scholarships} = await api('scholarship-updates');
      if (version !== routeVersion) return;
      const revised = new Set(entries.filter(({changed})=>changed >= reviewedSince).map(({url})=>url));
      const recent = entries.filter(({status,succeeded})=>status === 'ok' && Date.now()-succeeded < 45*60_000).length;
      const checked = entries.filter(({checked})=>checked !== null).length;
      const status = checked ? `Nguồn HTML kiểm tra thành công trong 45 phút qua · ${recent}/${entries.length}`
        : 'Đang chờ lần kiểm tra nguồn học bổng đầu tiên.';
      if (watch.dataset.status !== status) {
        watch.textContent = status;
        watch.dataset.status = status;
      }
      const listingLinks = entries.filter(({listing})=>listing).map(({url,listing})=>
        `<li>${link({url},listing)}${revised.has(url) ? ' <span class="small">Nguồn có thay đổi</span>' : ''}</li>`).join('');
      if (listings.dataset.links !== listingLinks) {
        listings.querySelector('ul').innerHTML = listingLinks;
        listings.dataset.links = listingLinks;
        listings.hidden = !listingLinks;
      }
      const serialized = JSON.stringify(scholarships);
      if (lastResult !== serialized) {
        lastResult = serialized;
        currentItems = scholarships;
        update();
      }
    } catch {
      if (version !== routeVersion) return;
      watch.textContent = watch.dataset.status = 'Chưa tải được trạng thái theo dõi nguồn. Bạn vẫn có thể xem thông báo gốc.';
      currentItems = null;
      lastResult = '';
      main.querySelector('#scholarship-count').textContent = 'Chưa cập nhật';
      results.replaceChildren();
    }
  }
  void refreshWatch();
  timer = setInterval(refreshWatch,60_000);
}

function history({ attempts }) {
  const content = attempts.length ? `<div class="panel table-wrap"><table><thead><tr>
    <th scope="col">Môn</th><th scope="col">Chế độ</th><th scope="col">Bắt đầu</th><th scope="col">Kết quả</th><th scope="col">Bài làm</th></tr></thead>
    <tbody>${attempts.map((row) => {
      const label = row.finished ? 'Xem lời giải' : row.deadline && row.deadline <= Date.now() ? 'Xem bài hết giờ' : 'Tiếp tục';
      return `<tr><th scope="row">${subjectById[row.subject]?.name ?? 'Môn học'}</th><td>${modeLabel(row.kind || row.mode)}</td>
        <td>${formatDate.format(row.created)}</td><td>${row.finished ? row.score + '/' + row.total : row.deadline && row.deadline <= Date.now() ? 'Hết giờ' : 'Chưa nộp'}</td>
        <td><a href="#attempt/${escape(row.id)}">${label}</a></td></tr>`;
    }).join('')}</tbody></table></div>`
    : '<div class="panel"><h2>Chưa có lượt làm bài</h2><a class="button" href="#practice">Chọn môn luyện tập</a></div>';
  return heading('Lịch sử làm bài', '30 lượt gần nhất của phiên học hoặc hồ sơ đang đăng nhập. Bạn có thể tiếp tục bài đang làm và xem lại lời giải.') + content;
}

function localMarks(id) {
  try {
    const old = JSON.parse(sessionStorage.getItem('cezo-attempt-view:' + id));
    const saved = old?.legacyMarks ?? old?.marked;
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}

function admissionsComparison(data,subject) {
  const rows = compareMockScores(data,subject);
  const statusLabels = { met:'Đạt', 'more-practice':'Bạn cần cố gắng thêm', pending:'Chưa cập nhật' };
  return `<section class="panel section-space" aria-labelledby="admissions-comparison">
    <h2 id="admissions-comparison">Đối chiếu mốc điểm theo trường</h2>
    <p class="small">Đối chiếu điểm thi thử của môn này với mốc CSCA công bố. Trường xét tuyển dựa trên điểm CSCA chính thức và các điều kiện riêng của ngành.</p>
    ${rows.length ? `<div class="admissions-grid">${rows.map((row)=>`<article class="admissions-item">
      <h3>${escape(row.school)}</h3><p class="small">${escape(row.scope)}</p>
      <p class="admissions-metric">${row.minimum === null ? 'Chưa có mốc điểm để đối chiếu.' : `<span>Mốc điểm của môn</span> <strong>${row.minimum}/100</strong>`}</p>
      <p class="admissions-status" data-state="${row.status}">${statusLabels[row.status]}</p>
      ${row.additional ? `<p class="small">Cần đúng thêm ${row.additional} câu để chạm mốc trong đề này.</p>` : ''}
      ${link({url:row.source},'Xem tiêu chí chính thức')}</article>`).join('')}</div>`
    : '<p class="notice">Chưa cập nhật tiêu chí đối chiếu cho đợt tuyển đang mở.</p>'}</section>`;
}

function results(data, screen, initialFilter) {
  const subject = subjectById[data.subject];
  const kind = data.kind || data.mode;
  const feedback = feedbackFor(data);
  const { totals,topics,levels,seconds,secondsPerAnswer,officialPace,priority,strengths } = summarizeAttempt(data,subject);
  const root = '#attempt/'+data.id;
  const notice = ['mock','simulation'].includes(kind) ? assessmentNotice(true) : '';
  const linkSet = '<nav class="actions section-space" aria-label="Phần kết quả">'+
    [['','Tổng quan'],['report','Báo cáo chi tiết'],['review','Xem lại từng câu']].map(([path,label]) =>
      `<a class="button ${(screen ?? '') === path ? '' : 'button-plain'}" href="${root+(path ? '/'+path : '')}">${label}</a>`).join('')+'</nav>';
  const metrics = `<section class="result-metrics" aria-label="Tóm tắt bài làm">
    <div class="panel"><span>Đúng</span><strong>${totals.correct}/${totals.total}</strong></div>
    <div class="panel"><span>Sai</span><strong>${totals.wrong}</strong></div>
    <div class="panel"><span>Bỏ trống</span><strong>${totals.blank}</strong></div>
    <div class="panel"><span>Thời gian</span><strong>${Math.floor(seconds/60)}p ${seconds%60}s</strong></div>
  </section>`;
  const description = modeLabel(kind)+' · '+formatDate.format(data.finished);
  if (screen === 'report') {
    const abilityTable = (rows,label) => `<div class="table-wrap"><table><thead><tr>
      <th scope="col">${label}</th><th scope="col">Đúng</th><th scope="col">Sai</th><th scope="col">Bỏ trống</th><th scope="col">Tổng</th></tr></thead><tbody>
      ${rows.map(([name,row]) => `<tr><th scope="row">${escape(name)}</th><td>${row.correct}</td><td>${row.wrong}</td><td>${row.blank}</td><td>${row.total}</td></tr>`).join('')}
      </tbody></table></div>`;
    main.innerHTML = heading('Báo cáo · '+subject.name,description)+notice+linkSet+metrics+
      `<section class="panel"><h2>Nhịp làm bài</h2>
      <p>${secondsPerAnswer === null ? 'Chưa có câu đã trả lời để tính nhịp làm bài.'
        : '<strong>'+secondsPerAnswer+' giây/câu đã trả lời</strong> tính từ tổng thời gian của lượt này.'}</p>
      <p class="small">Mốc chia đều của CSCA: ${officialPace.toLocaleString('vi-VN')} giây/câu. ${link(sources.exam,'Cấu trúc kỳ thi')}</p></section>
      <div class="dashboard section-space"><section class="panel"><h2>Theo chủ đề</h2>${abilityTable([...topics],'Chủ đề')}</section>
      <section class="panel"><h2>Theo độ khó</h2>${abilityTable([...levels].map(([level,row]) => [difficultyLabels[level] ?? 'Chưa phân loại',row]),'Độ khó')}</section></div>
      <section class="panel section-space"><h2>Luyện tiếp từ kết quả bài này</h2>
      ${strengths.length ? `<p>Đang làm tốt trong lượt này: ${strengths.map(([topic]) => escape(topic)).join(', ')}.</p>` : ''}
      ${priority.length ? `<ol>${priority.map(([topic,row]) => `<li><a href="#start/${subject.id}/practice/${encodeURIComponent(topic)}">${escape(topic)}</a> · ${row.wrong} câu sai trong ${row.total} câu</li>`).join('')}</ol>`
      : `<p>${totals.blank ? 'Xem lại các câu bỏ trống để chọn chủ đề cần ôn.' : 'Không có câu sai trong lượt này.'}</p>`}
      <div class="actions"><a class="button button-plain" href="#progress">Mở kế hoạch học</a>
      <button class="button button-quiet" id="print-result">In báo cáo</button></div></section>`;
    main.querySelector('#print-result').addEventListener('click',() => window.print());
    return;
  }
  if (screen !== 'review') {
    main.innerHTML = heading('Kết quả · ' + subject.name, description)+notice+linkSet+metrics+
      `<section class="panel feedback ${feedback.success ? 'feedback-achieved' : ''}">
      <p class="page-score">${(100*data.score/data.total).toFixed(1)}/100</p><p class="meta">Điểm luyện tập CEZO</p>
      <h2>${escape(feedback.title)}</h2><p>${escape(feedback.detail)}</p>
      <div class="actions"><a class="button" href="${root}/review${totals.wrong ? '/wrong' : ''}">Xem lời giải</a>
      <a class="button button-plain" href="#start/${subject.id}/${kind==='similar' ? 'practice' : kind}">Làm lượt mới</a>
      <a class="button button-quiet" href="#history">Lịch sử làm bài</a></div></section>
      ${['mock','simulation'].includes(kind) ? admissionsComparison(data,subject) : ''}
      <section class="panel section-space" aria-labelledby="score-map"><h2 id="score-map">Kết quả theo chủ đề</h2>
      <div class="topic-summary">${[...topics].map(([topic,tally]) => `<div><strong>${escape(topic)}</strong><span>${tally.correct}/${tally.total}</span><meter min="0" max="${tally.total}" value="${tally.correct}" aria-label="${escape(topic)}"></meter></div>`).join('')}</div></section>`;
    return;
  }
  const marked = new Set([...(data.marked ?? []),...localMarks(data.id)]);
  const canTranslate = data.items.some((item) => item.translations?.zh && item.translations?.en);
  main.innerHTML = heading('Xem lại bài · '+subject.name,description)+notice+linkSet+
    `<section class="section-space"><div class="controls review-controls">
    <label class="field">Nhóm câu<select id="review-filter"><option value="all">Tất cả</option><option value="wrong">Câu sai</option>
    <option value="blank">Câu bỏ trống</option><option value="correct">Câu đúng</option><option value="marked">Đã đánh dấu</option></select></label>
    ${canTranslate ? '<label class="field">Ngôn ngữ câu hỏi<select id="review-language"><option value="original">Ngôn ngữ khi thi</option><option value="en">Tiếng Anh</option><option value="zh">Tiếng Trung</option></select></label>' : ''}
    </div><p id="review-count" class="small" role="status"></p>
    <p class="small">Lời giải của CEZO hiện bằng tiếng Việt.</p>
    <p id="none-wrong" class="notice" hidden>Không có câu nào trong nhóm này.</p>
    <div class="stack">${data.items.map((item, index) => {
      const chosen = data.answers[item.id];
      const language = questionLang(item,data.subject);
      const status = item.correct ? 'correct' : chosen === undefined ? 'blank' : 'wrong';
      return `<article class="panel review ${status}">
        <div class="meta">Câu ${index + 1} · ${escape(item.topic)} · ${item.correct ? 'Đúng' : chosen === undefined ? 'Bỏ trống' : 'Sai'}${marked.has(item.id) ? ' · Đã đánh dấu' : ''}</div>
        <h3 class="question-text" lang="${language}" data-original>${escape(item.prompt)}</h3>
        <p><span>Bạn chọn</span> ${chosen === undefined ? '—' : letter(chosen) + '. <span data-original lang="' + language + '">' + escape(item.options[chosen]) + '</span>'}
        <br><span>Đáp án</span> ${letter(item.answer)}. <span data-original lang="${language}">${escape(item.options[item.answer])}</span></p>
        <p lang="vi" data-original>${escape(item.explanation)}</p><p class="small">${escape(item.origin)} · ${link(sources[item.source], 'Tham chiếu chủ đề')}
        ${item.teacherReviewed ? ' · <strong>Giáo viên đã duyệt khi mở bài</strong>' : ''}</p>
        <div class="actions"><button class="button button-quiet" data-save="${escape(item.id)}">Lưu câu</button>
        <button class="button button-quiet" data-similar="${escape(item.id)}" data-language="${escape(item.language ?? '')}">Luyện câu tương tự</button></div>
        <details><summary>Báo lỗi câu hỏi</summary><form class="editor" data-report="${escape(item.id)}">
        <label class="field">Loại lỗi<select name="reason"><option value="answer">Đáp án hoặc lời giải</option><option value="wording">Nội dung câu hỏi</option><option value="translation">Bản dịch</option><option value="other">Khác</option></select></label>
        <label class="field">Ghi chú<textarea name="note" maxlength="500" rows="2"></textarea></label><div><button class="button button-plain">Gửi báo lỗi</button></div></form></details>
        <p class="small" role="status"></p></article>`;
    }).join('')}</div></section>`;
  const filter = main.querySelector('#review-filter');
  const languageSelect = main.querySelector('#review-language');
  const cards = [...main.querySelectorAll('.review')];
  if (['all','wrong','marked','blank','correct'].includes(initialFilter)) filter.value = initialFilter;
  function displayReview() {
    let visible = 0;
    for (const [index,card] of cards.entries()) {
      const item = data.items[index];
      card.hidden = filter.value !== 'all' && (filter.value === 'marked' ? !marked.has(item.id) : !card.classList.contains(filter.value));
      if (!card.hidden) visible++;
      const heading = card.querySelector('h3');
      const translation = item.translations?.[languageSelect?.value];
      heading.textContent = translation ?? item.prompt;
      heading.lang = translation ? (languageSelect.value === 'zh' ? 'zh-Hans' : 'en') : questionLang(item,data.subject);
    }
    main.querySelector('#review-count').textContent = 'Hiển thị '+visible+'/'+cards.length+' câu.'
      +(languageSelect && languageSelect.value !== 'original' ? ' Câu thiếu bản dịch giữ nguyên ngôn ngữ khi làm bài.' : '');
    main.querySelector('#none-wrong').hidden = visible !== 0;
  }
  filter.addEventListener('change',displayReview);
  languageSelect?.addEventListener('change',displayReview);
  displayReview();
  for (const button of main.querySelectorAll('[data-save],[data-similar]')) button.addEventListener('click',async () => {
    const status = button.closest('article').querySelector('[role=status]');
    button.disabled = true;
    try {
      if (button.dataset.save) {
        await api('learn/bookmarks',{ method:'PUT',body:{ question:button.dataset.save,saved:true } });
        status.textContent = 'Đã lưu vào sổ ôn tập.';
      } else {
        const next = await api('attempts',{ method:'POST',body:{
          mode:'similar',subject:data.subject,attempt:data.id,question:button.dataset.similar,
          ...(button.dataset.language && { language:button.dataset.language }),
        } });
        if (button.isConnected) location.hash = 'attempt/'+next.id;
      }
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  for (const form of main.querySelectorAll('[data-report]')) form.addEventListener('submit',async (event) => {
    event.preventDefault();
    const status = form.closest('article').querySelector('[role=status]');
    const button = form.querySelector('button');
    const fields = new FormData(form);
    button.disabled = true;
    try {
      await api('attempts/'+data.id+'/report',{ method:'POST',body:{
        question:form.dataset.report,reason:fields.get('reason'),note:fields.get('note'),
      } });
      form.closest('details').open = false;
      status.textContent = 'Đã ghi nhận báo lỗi cho câu này.';
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
}

function quiz(initial, version, screen, filter) {
  let data = initial;
  const storageKey = 'cezo-attempt-view:' + data.id;
  let view = {};
  try { view = JSON.parse(sessionStorage.getItem(storageKey)) ?? {}; } catch {}
  let index = Number.isInteger(view.index) && view.index >= 0 && view.index < data.total ? view.index : 0;
  const legacyMarks = new Set(localMarks(data.id).filter((id)=>!data.marked?.includes(id)));
  let marked = new Set([...(data.marked ?? []),...legacyMarks]);
  const remember = () => { try { sessionStorage.setItem(storageKey,JSON.stringify({index,legacyMarks:[...legacyMarks]})); } catch {} };
  let busy = false;
  let timeoutFailed = false;
  let textSize = 1;
  let serverOffset = data.serverNow - Date.now();
  const simulation = data.kind === 'simulation';
  const subject = subjectById[data.subject];
  const path = 'attempts/' + data.id;
  const alive = () => routeVersion === version;

  function showError(message) {
    const status = main.querySelector('#quiz-status');
    status.textContent = message;
    status.hidden = false;
  }

  function setBusy(value) {
    busy = value;
    for (const control of main.querySelectorAll('.quiz button, .quiz input')) {
      const next = textSize + Number(control.dataset.textStep);
      control.disabled = value || next < 0 || next > 3;
    }
  }

  function render(focus) {
    if (!alive()) return;
    if (data.finished) {
      clearInterval(timer);
      results(data,screen,filter);
      main.focus();
      return;
    }
    const item = data.items[index];
    const chosen = data.answers[item.id];
    const count = Object.keys(data.answers).length;
    const language = questionLang(item,data.subject);
    const isMarked = marked.has(item.id);
    const title = modeLabel(data.kind || data.mode) + ' · ' + (language === 'zh-Hans' ? 'Tiếng Trung' : 'Tiếng Anh');
    const countdown = data.deadline ? '<div class="timer" id="quiz-timer" role="timer" aria-label="Thời gian còn lại"></div>' : '';
    const question = `<section class="panel quiz-question" data-text-size="${textSize}">
      <div class="quiz-question-top"><p class="meta">Câu ${index + 1} / ${data.total}${simulation ? '' : ' · ' + escape(item.topic)}</p>
      ${simulation ? '<div class="quiz-font" role="group" aria-label="Cỡ chữ câu hỏi"><button class="button button-plain" type="button" data-text-step="-1" aria-label="Giảm cỡ chữ">A−</button><button class="button button-plain" type="button" data-text-step="1" aria-label="Tăng cỡ chữ">A+</button></div>' : ''}</div>
      <fieldset><legend class="question-text" tabindex="-1" lang="${language}" data-original>${escape(item.prompt)}</legend>
      ${item.options.map((option, number) => `<label class="choice"><input type="radio" name="answer" value="${number}" ${chosen === number ? 'checked' : ''}>
      <strong>${letter(number)}.</strong> <span lang="${language}" data-original>${escape(option)}</span></label>`).join('')}</fieldset>
      <p class="notice error" id="quiz-status" role="alert" hidden></p>
      <button class="button button-plain" id="quiz-retry-save" hidden>Lưu lại lựa chọn</button>
      <div class="actions">${index ? '<button class="button button-plain" data-index="' + (index - 1) + '">Câu trước</button>' : ''}
      ${index + 1 < data.total ? '<button class="button button-plain" data-index="' + (index + 1) + '">Câu tiếp</button>' : ''}
      <button class="button button-quiet" id="mark-question" aria-pressed="${isMarked}">${simulation ? (isMarked ? '★ ' : '☆ ') : ''}${isMarked ? 'Bỏ đánh dấu' : 'Đánh dấu xem lại'}</button></div></section>`;
    const navigation = `<aside class="panel quiz-navigation"><h2>${simulation ? 'Danh sách câu' : 'Tiến độ'}</h2>${simulation ? '' : countdown}
      <p class="meta">Đã lưu ${count}/${data.total} câu</p><div class="quiz-map">${data.items.map((question, number) => {
        const answered = Object.hasOwn(data.answers, question.id);
        const flagged = marked.has(question.id);
        return `<button class="button button-plain ${answered ? 'answered' : ''} ${flagged ? 'marked' : ''}" data-index="${number}" aria-label="Câu ${number + 1}, ${answered ? 'đã trả lời' : 'chưa trả lời'}${flagged ? ', đánh dấu' : ''}" ${index === number ? 'aria-current="step"' : ''}>${number + 1}${simulation && flagged ? '<span class="quiz-star" aria-hidden="true">★</span>' : ''}</button>`;
      }).join('')}</div>
      ${simulation ? `<p class="quiz-key small"><span>Chưa trả lời</span><span>Đã lưu</span><span>Đánh dấu</span></p><button class="button" id="finish" ${timeoutFailed ? '' : 'hidden'}>Xem kết quả</button>` : '<button class="button" id="finish">Nộp bài</button>'}</aside>`;
    main.innerHTML = simulation
      ? `<div class="quiz exam-simulation"><header class="exam-bar"><div><h1>${escape(subject.name)}</h1><p>${title}</p></div><div class="exam-clock"><span>Còn lại · Tự nộp khi hết giờ</span>${countdown}</div></header><div class="quiz-layout">${navigation}${question}</div></div>`
      : `<div class="quiz">${heading(subject.name,title)}<div class="quiz-layout">${question}${navigation}</div></div>`;
    const updateTextSize = () => {
      main.querySelector('.quiz-question').dataset.textSize = textSize;
      for (const button of main.querySelectorAll('[data-text-step]')) {
        const next = textSize + Number(button.dataset.textStep);
        button.disabled = next < 0 || next > 3;
      }
    };
    for (const button of main.querySelectorAll('[data-text-step]')) button.addEventListener('click',() => {
      textSize += Number(button.dataset.textStep);
      updateTextSize();
    });
    updateTextSize();
    main.querySelectorAll('[data-index]').forEach((button) => button.addEventListener('click', () => {
      index = Number(button.dataset.index);
      remember();
      render('question');
    }));
    main.querySelector('#mark-question').addEventListener('click',async () => {
      setBusy(true);
      try {
        const next = await api(path+'/mark',{ method:'PUT',body:{ question:item.id,marked:!isMarked } });
        if (!alive()) return;
        legacyMarks.delete(item.id);
        marked = new Set([...next.marked,...legacyMarks]);
        remember(); busy = false; render(); main.querySelector('#mark-question')?.focus();
      } catch (error) {
        if (!alive()) return;
        setBusy(false); showError(error.message);
      }
    });
    main.querySelectorAll('input[name=answer]').forEach((input) => input.addEventListener('change', () => save(item.id, Number(input.value))));
    main.querySelector('#finish').addEventListener('click', () => {
      const remaining = simulation ? 0 : data.total - Object.keys(data.answers).length;
      if (remaining && !window.confirm(translate('Còn ' + remaining + ' câu bỏ trống. Bạn muốn nộp bài?'))) return;
      finish(simulation);
    });
    if (focus === 'question') main.querySelector('legend').focus();
    if (focus === 'answer') main.querySelector('input[name=answer]:checked')?.focus();
    tick();
  }

  async function save(question, answer) {
    if (busy) return;
    setBusy(true);
    try {
      const status = await api(path + '/answer?compact=1', { method: 'PUT', body: { question, answer } });
      if (status.finished) data = await api(path);
      else data.answers = status.answers;
      serverOffset = status.serverNow - Date.now();
      busy = false;
      render('answer');
    } catch (error) {
      if (!alive()) return;
      busy = false;
      render('answer');
      showError(error.message + ' Lựa chọn chưa được lưu.');
      if (simulation && !data.finished && !timeoutFailed) {
        const retry = main.querySelector('#quiz-retry-save');
        retry.hidden = false;
        retry.onclick = () => save(question,answer);
      }
    }
  }

  async function finish(expired) {
    if (!alive() || busy) return;
    if (expired) timeoutFailed = false;
    setBusy(true);
    try {
      data = await api(path + '/finish', { method: 'POST' });
      render();
    } catch (error) {
      if (!alive()) return;
      setBusy(false);
      timeoutFailed = expired;
      if (simulation && expired) main.querySelector('#finish').hidden = false;
      showError(error.message + (expired ? (simulation ? ' Bấm Xem kết quả để thử lại.' : ' Bấm Nộp bài để thử lại.') : ''));
    }
  }

  function tick() {
    if (!alive() || !data.deadline || data.finished) return;
    const seconds = Math.max(0, Math.ceil((data.deadline - Date.now() - serverOffset) / 1000));
    main.querySelector('#quiz-timer').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (!seconds && !timeoutFailed) finish(true);
  }

  render();
  if (data.deadline && !data.finished) timer = setInterval(tick, 250);
}

const statusLabels = { draft: 'Bản nháp', published: 'Đang mở', archived: 'Đã ẩn' };

function adminNavigation(active) {
  const sections = [
    ['admin','home','Tổng quan'],['bank','book','Ngân hàng câu hỏi'],
    ['editorial','review','Nhập câu & kiểm duyệt'],['reviewers','user','Quản lý giáo viên'],
    ['members','user','Tài khoản và phân quyền'],['appearance','settings','Giao diện & logo'],
    ['privacy-admin','settings','Yêu cầu dữ liệu'],
  ];
  return `<nav class="admin-navigation" aria-label="Điều hướng quản trị">
    ${sections.map(([page,glyph,label])=>`<a href="#${page}"${page === active ? ' aria-current="page"' : ''}>${icon(glyph)}${label}</a>`).join('')}
    <a href="/ho-so">${icon('user')}Hồ sơ học tập</a></nav>`;
}

async function adminPrivacy(version,offset=0) {
  const {requests,hasMore} = await api('admin/privacy?offset='+offset);
  if (version !== routeVersion) return;
  const {kind,status} = privacyText;
  const date = (value)=>new Intl.DateTimeFormat('vi',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(value);
  main.innerHTML = heading('Yêu cầu dữ liệu','Phản hồi yêu cầu hợp lệ trong 02 ngày làm việc và theo dõi đến khi xử lý xong.')
    + adminNavigation('privacy-admin')
    + `<section class="panel"><p role="status" id="privacy-admin-status"></p>
      ${requests.map((ticket)=>`<article class="privacy-ticket">
        <h2>${kind[ticket.kind]} · ${status[ticket.status]}</h2>
        <p><bdi>${escape(ticket.username || ticket.display_name || 'Tài khoản không có tên hiển thị')}</bdi> · ${date(ticket.created)} (giờ Việt Nam)</p>
        <p class="small" dir="ltr">${escape(ticket.id)}</p>
        ${ticket.note ? `<p>${escape(ticket.note)}</p>` : ''}
        ${ticket.acknowledged ? `<p>Đã phản hồi lúc ${date(ticket.acknowledged)}.</p>` : ''}
        ${ticket.erased ? '<p>Đã xóa khỏi cơ sở dữ liệu đang phục vụ.</p>' : ''}
        ${ticket.closed ? `<p>Đã kết thúc lúc ${date(ticket.closed)}.</p>` : `
          <form class="editor" data-privacy-ticket="${escape(ticket.id)}" data-privacy-status="${ticket.status === 'received' ? 'acknowledged' : 'closed'}">
            <label class="field">Phản hồi hiển thị cho người yêu cầu
              <textarea name="message" rows="3" maxlength="650" required></textarea></label>
            <button type="submit" class="button">${ticket.status === 'received' ? 'Gửi phản hồi' : 'Gửi kết quả và kết thúc'}</button>
          </form>`}
        ${ticket.kind === 'deletion' && ticket.status === 'acknowledged' ? `<details>
          <summary>Xóa dữ liệu thành viên</summary>
          <form class="editor" data-privacy-erase="${escape(ticket.id)}">
            <p>Thao tác xóa tài khoản, phiên đăng nhập và hồ sơ học tập trên cơ sở dữ liệu đang phục vụ.</p>
            <label class="field">Nhập lại mã yêu cầu<input name="confirmation" required autocomplete="off"></label>
            <label><input name="verified" type="checkbox" required> Đã xác minh người yêu cầu, kiểm tra căn cứ lưu giữ và thông báo cách nhận kết quả qua kênh đã xác minh.</label>
            <button class="button button-plain">Xóa dữ liệu</button>
          </form></details>` : ''}
      </article>`).join('') || '<p>Chưa có yêu cầu.</p>'}
      ${offset ? '<button class="button button-plain" data-privacy-step="-25">Trang trước</button>' : ''}
      ${hasMore ? '<button class="button button-plain" data-privacy-step="25">Trang tiếp</button>' : ''}
    </section>`;
  for (const form of main.querySelectorAll('[data-privacy-ticket]')) {
    form.addEventListener('submit',async (event)=>{
      event.preventDefault();
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await api('admin/privacy',{method:'POST',body:{id:form.dataset.privacyTicket,
          status:form.dataset.privacyStatus,message:form.elements.message.value}});
        await adminPrivacy(version,offset);
        main.querySelector('#privacy-admin-status').textContent = 'Đã gửi phản hồi.';
      } catch (error) { main.querySelector('#privacy-admin-status').textContent = error.message; }
      finally { button.disabled = false; }
    });
  }
  for (const button of main.querySelectorAll('[data-privacy-step]')) {
    button.addEventListener('click',async ()=>{
      try { await adminPrivacy(version,offset+Number(button.dataset.privacyStep)); }
      catch (error) { main.querySelector('#privacy-admin-status').textContent = error.message; }
    });
  }
  for (const form of main.querySelectorAll('[data-privacy-erase]')) {
    form.addEventListener('submit',async (event)=>{
      event.preventDefault();
      const button = form.querySelector('button');
      const data = new FormData(form);
      button.disabled = true;
      try {
        await api('admin/privacy',{method:'POST',body:{action:'erase',id:form.dataset.privacyErase,
          confirmation:data.get('confirmation'),verified:data.has('verified')}});
        await adminPrivacy(version,offset);
        main.querySelector('#privacy-admin-status').textContent = 'Đã xóa dữ liệu thành viên trên cơ sở dữ liệu đang phục vụ.';
      } catch (error) { main.querySelector('#privacy-admin-status').textContent = error.message; }
      finally { button.disabled = false; }
    });
  }
}

async function adminMembers(version,query = '',offset = 0,message = '') {
  const {members,hasMore} = await api('admin/members?' + new URLSearchParams({q:query,offset}));
  if (version !== routeVersion) return;
  main.innerHTML = heading('Tài khoản và phân quyền','Tài khoản đăng ký mới được cấp quyền thành viên.')
    + adminNavigation('members')
    + `<section class="panel"><form id="member-search" class="controls">
      <label class="field">Tìm tài khoản<input name="q" type="search" maxlength="100" value="${escape(query)}"></label>
      <button class="button button-plain">Tìm</button></form>
      <p role="status">${escape(message)}</p><p class="notice error" role="alert" hidden></p>
      ${members.length ? members.map((member)=>`<article class="queue-row">
        <div><strong data-original>${escape(member.displayName || member.username || member.email)}</strong>
        <p class="small" data-original>${escape(member.username || member.email)}</p></div>
        ${member.isCurrent ? '<span>Quản trị viên (bạn)</span>' : `<form class="controls" data-member="${escape(member.id)}">
          <label class="field">Quyền tài khoản<select name="role"><option value="member"${member.role === 'member' ? ' selected' : ''}>Thành viên</option>
          <option value="admin"${member.role === 'admin' ? ' selected' : ''}>Quản trị viên</option></select></label>
          <button class="button button-plain">Lưu quyền</button></form>`}</article>`).join('') : '<p>Không tìm thấy tài khoản.</p>'}
      <div class="actions">${offset ? '<button class="button button-plain" data-page-offset="previous">Trang trước</button>' : ''}
      ${hasMore ? '<button class="button button-plain" data-page-offset="next">Trang sau</button>' : ''}</div></section>`;
  const showError = (error) => {
    if (version !== routeVersion) return;
    const alert = main.querySelector('[role=alert]');
    alert.textContent = error.message;
    alert.hidden = false;
  };
  main.querySelector('#member-search').addEventListener('submit',(event)=>{
    event.preventDefault();
    adminMembers(version,new FormData(event.currentTarget).get('q')).catch(showError);
  });
  for (const button of main.querySelectorAll('[data-page-offset]')) button.addEventListener('click',()=>{
    adminMembers(version,query,offset+(button.dataset.pageOffset === 'next' ? 50 : -50)).catch(showError);
  });
  for (const form of main.querySelectorAll('[data-member]')) form.addEventListener('submit',async (event)=>{
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await api('admin/members',{method:'PUT',body:{id:form.dataset.member,role:form.elements.role.value}});
      if (version === routeVersion) await adminMembers(version,query,offset,'Đã lưu quyền tài khoản.');
    } catch (error) { showError(error); }
    finally { button.disabled = false; }
  });
}

function adminOverview(data) {
  const count = (status) => data.questions.find((row)=>row.status === status)?.count ?? 0;
  const metrics = [
    [count('published'),'Câu hỏi đang mở','#bank/status/published','book'],
    [count('draft'),'Bản nháp','#bank/status/draft','practice'],
    [count('archived'),'Câu hỏi đã ẩn','#bank/status/archived','sources'],
    [data.openReports,'Báo lỗi chưa xử lý','#editorial','review'],
    [data.activeReviewers,'Giáo viên đang hoạt động','#reviewers','user'],
    [data.profiles,'Hồ sơ học tập',null,'cap'],
  ];
  return heading('Tổng quan quản trị','Theo dõi ngân hàng câu hỏi, góp ý và hoạt động thẩm định.')
    + adminNavigation('admin')
    + `<div class="admin-metrics">${metrics.map(([value,label,href,glyph])=>{
      const content = `<span class="admin-metric-icon">${icon(glyph)}</span><strong>${value}</strong><span>${label}</span>`;
      return href ? `<a class="panel admin-metric" href="${href}">${content}</a>`
        : `<div class="panel admin-metric">${content}<small><span>Tài khoản Google</span> ${data.googleProfiles}</small></div>`;
    }).join('')}</div>`;
}

async function admin(version, selected = null, filters = new URLSearchParams(), overview = false) {
  const alive = () => routeVersion === version;
  const title = heading('Quản trị ngân hàng', 'Biên soạn câu hỏi gốc, lưu nháp, mở cho học sinh hoặc ẩn khỏi lượt mới.');
  const adminPath = 'admin/questions';
  function login(message = '') {
    main.innerHTML = heading('Cổng quản trị CEZO','Khu vực dành cho quản trị viên CEZO.')
      + `<section class="panel admin-access">
      ${message ? '<p class="notice error" role="alert">' + escape(message) + '</p>' : ''}
      <a class="button" href="/ho-so">Đăng nhập tài khoản</a></section>`;
  }
  main.innerHTML = '<p role="status">Đang tải…</p>';
  let page, picked;
  try {
    const account = await api('account/status');
    if (!alive()) return;
    if (account.role !== 'admin') return login(account.signedIn ? 'Tài khoản chưa có quyền quản trị.' : '');
    if (overview) {
      const data = await api('admin/overview');
      if (alive()) main.innerHTML = adminOverview(data);
      return;
    }
    [page,picked] = await Promise.all([
      api(adminPath + '?' + filters),
      selected ? api(adminPath + '/' + selected).catch(() => null) : null,
    ]);
  }
  catch (error) {
    if (alive()) login(error.message);
    return;
  }
  if (!alive()) return;
  const items = page.questions;
  let current = null;
  main.innerHTML = title + adminNavigation('bank') + `<div class="actions"><button class="button" id="new-question">Soạn câu mới</button>
    <button class="button button-plain" id="admin-refresh">Tải lại danh sách</button></div>
    <p id="admin-message" role="status"></p>
    <div class="admin-grid"><section class="panel"><h2>Câu hỏi</h2>
    <form id="admin-filter" class="editor">
    <label class="field">Tìm câu hỏi<input type="search" name="search" maxlength="100" value="${escape(filters.get('search'))}"></label>
    <div class="controls"><label class="field">Môn<select name="subject"><option value="">Tất cả môn</option>
    ${subjects.map(({id,name}) => `<option value="${id}" ${filters.get('subject')===id ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
    <label class="field">Trạng thái<select name="status"><option value="">Tất cả trạng thái</option>
    ${Object.entries(statusLabels).map(([id,name]) => `<option value="${id}" ${filters.get('status')===id ? 'selected' : ''}>${name}</option>`).join('')}</select></label></div>
    <div><button class="button button-plain">Lọc</button></div></form><ul class="bank-list section-space"></ul>
    <button type="button" class="button button-plain" id="more-questions" ${page.next ? '' : 'hidden'}>Tải thêm</button></section>
    <section class="panel" id="editor-pane"></section></div>`;
  const list = main.querySelector('.bank-list');
  const message = main.querySelector('#admin-message');
  const editor = main.querySelector('#editor-pane');
  const more = main.querySelector('#more-questions');

  function updateList() {
    list.innerHTML = items.map((item) => `<li><button data-question="${escape(item.id)}" ${current?.id === item.id ? 'aria-current="true"' : ''}>
      <span class="meta">${escape(subjectById[item.subject].name)} · ${statusLabels[item.status]}</span><br>
      <span lang="${lang(item.subject)}">${escape(item.prompt)}</span></button></li>`).join('');
    if (!items.length) list.innerHTML = '<li>Chưa có câu hỏi.</li>';
    for (const button of list.querySelectorAll('button')) button.addEventListener('click', () => edit(items.find(({ id }) => id === button.dataset.question)));
  }

  function edit(item) {
    current = item;
    updateList();
    const value = (key) => escape(item?.[key]);
    editor.innerHTML = `<h2>${item ? 'Sửa câu hỏi' : 'Câu hỏi mới'}</h2><form class="editor">
      <label class="field">Môn<select name="subject">${subjects.map(({ id, name }) => `<option value="${id}" ${item?.subject === id ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
      <label class="field">Chủ đề<input name="topic" maxlength="100" required value="${value('topic')}"></label>
      <label class="field">Độ khó<select name="level">${Object.entries({basic:'Nền tảng',core:'Vận dụng',advanced:'Thử thách'}).map(([id,name]) => `<option value="${id}" ${(item?.level ?? 'core')===id ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
      <label class="field">Câu hỏi<textarea name="prompt" required minlength="5" maxlength="1800" rows="3">${value('prompt')}</textarea></label>
      <label class="field" id="edit-zh">Câu hỏi tiếng Trung (tùy chọn cho Toán, Lý, Hóa)<textarea name="zh" maxlength="1800" rows="2">${value('zh')}</textarea></label>
      ${[0, 1, 2, 3].map((number) => `<label class="field">Lựa chọn ${letter(number)}<input name="option" maxlength="350" required value="${escape(item?.options[number])}"></label>`).join('')}
      <label class="field">Đáp án đúng<select name="answer">${[0, 1, 2, 3].map((number) => `<option value="${number}" ${item?.answer === number ? 'selected' : ''}>${letter(number)}</option>`).join('')}</select></label>
      <label class="field">Lời giải tiếng Việt<textarea name="explanation" rows="3" minlength="8" maxlength="1800" required>${value('explanation')}</textarea></label>
      <label class="field">Ghi chú biên soạn gốc<input name="origin" required minlength="8" maxlength="250" value="${value('origin')}" placeholder="Người biên soạn hoặc ghi chú kiểm tra"></label>
      <p class="meta" id="editor-source"></p>
      ${item ? `<label class="field">Trạng thái<select name="status">${Object.entries(statusLabels).map(([state, label]) => `<option value="${state}" ${item.status === state ? 'selected' : ''}>${label}</option>`).join('')}</select></label>` : ''}
      <p role="alert" class="notice error" id="editor-error" hidden></p><div class="actions"><button class="button">${item ? 'Lưu thay đổi' : 'Lưu bản nháp'}</button></div></form>`;
    const form = editor.querySelector('form');
    const updateSource = () => {
      const subject = subjectById[form.elements.subject.value];
      editor.querySelector('#editor-source').innerHTML = 'Tham chiếu chủ đề · ' + link(sources[subject.source]);
      const show = lang(subject.id) === 'en';
      editor.querySelector('#edit-zh').hidden = !show;
      form.elements.zh.disabled = !show;
    };
    form.elements.subject.addEventListener('change', updateSource);
    updateSource();
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const body = Object.fromEntries(fields);
      delete body.option;
      body.options = fields.getAll('option');
      body.answer = Number(body.answer);
      body.source = subjectById[body.subject].source;
      body.status ??= 'draft';
      if (item) {
        body.version = item.version;
        if (item.subject === body.subject && item.family) body.family = item.family;
      }
      const saveButton = form.querySelector('button');
      saveButton.disabled = true;
      try {
        const result = await api(adminPath + (item ? '/' + item.id : ''), {
          method: item ? 'PUT' : 'POST', body,
        });
        if (alive() && editor.contains(form)) await admin(version,result.id,filters);
      } catch (error) {
        const alert = form.querySelector('#editor-error');
        alert.textContent = error.message;
        alert.hidden = false;
      } finally { saveButton.disabled = false; }
    });
  }

  more.addEventListener('click', async () => {
    more.disabled = true;
    try {
      const next = new URLSearchParams(filters);
      next.set('after',page.next);
      page = await api(adminPath + '?' + next);
      if (!alive()) return;
      items.push(...page.questions);
      more.hidden = !page.next;
      updateList();
    } catch (error) { message.textContent = error.message; }
    finally { more.disabled = false; }
  });
  main.querySelector('#new-question').addEventListener('click', () => {
    edit(null);
    editor.querySelector('input').focus();
  });
  main.querySelector('#admin-refresh').addEventListener('click', () => admin(version,null,filters));
  main.querySelector('#admin-filter').addEventListener('submit',(event) => {
    event.preventDefault();
    admin(version,null,new URLSearchParams(new FormData(event.currentTarget)));
  });
  if (selected) message.textContent = 'Đã lưu câu hỏi.';
  edit(picked ?? null);
}

async function editorial(version, notice = '') {
  const data = await api('admin/editorial');
  if (version !== routeVersion) return;
  const labels = { answer:'Đáp án hoặc lời giải', wording:'Nội dung câu hỏi', translation:'Bản dịch', other:'Khác' };
  const sample = { subject:'math',topic:'Chủ đề',level:'core',prompt:'Câu hỏi tự biên soạn',options:['A','B','C','D'],
    answer:0,explanation:'Lời giải đã kiểm tra',origin:'Tên người biên soạn' };
  main.innerHTML = heading('Nhập câu & kiểm duyệt','Nhập câu theo lô dưới dạng bản nháp, xử lý góp ý và xem lịch sử thay đổi.')
    + adminNavigation('editorial') + `
    <div class="metric-strip">${Object.entries(statusLabels).map(([key,label]) => `<div class="metric"><strong>${data.counts.find(({status}) => status === key)?.count ?? 0}</strong><span>${label}</span></div>`).join('')}</div>
    ${notice ? '<p role="status" class="notice">'+escape(notice)+'</p>' : ''}
    <section class="panel"><h2>Nhập bản nháp JSON</h2>
    <p>Mỗi lần tối đa 20 câu và 24 KB. Đáp án là chỉ số 0–3. Mỗi câu có 4 lựa chọn. Môn dùng mã math, physics, chemistry, humanities hoặc stem.</p>
    <details><summary>Xem cấu trúc dữ liệu</summary><pre>${escape(JSON.stringify([sample],null,2))}</pre></details>
    <form id="bulk-editor" class="editor"><label class="field">Tệp JSON<input type="file" accept=".json,application/json"></label>
    <label class="field">Hoặc dán mảng JSON<textarea name="data" rows="4" maxlength="24000"></textarea></label>
    <p role="alert" class="notice error" hidden></p><div><button class="button">Nhập bản nháp</button></div></form></section>
    <section class="panel section-space"><h2>Báo lỗi câu hỏi</h2>${data.reports.length ? data.reports.map((report) =>
      `<article class="queue-row"><div><strong>${labels[report.reason]}</strong><p>${escape(report.note || 'Không có ghi chú')}</p>
      <p class="small">${escape(report.question_id)} · ${formatDate.format(report.created)} · ${report.state === 'open' ? 'Đang mở' : 'Đã xử lý'}</p></div>
      <div class="actions"><button class="button button-plain" data-edit-report="${escape(report.question_id)}">Mở câu hỏi</button>
      <button class="button button-quiet" data-report-id="${escape(report.id)}" data-report-state="${report.state === 'open' ? 'resolved' : 'open'}">${report.state === 'open' ? 'Đánh dấu đã xử lý' : 'Mở lại'}</button></div></article>`).join('') : '<p>Chưa có báo lỗi.</p>'}
    <p role="alert" id="queue-error" class="notice error" hidden></p></section>
    <section class="panel section-space table-wrap"><h2>50 thay đổi gần nhất</h2>${data.log.length ? `<table><thead><tr><th scope="col">Thời điểm</th><th scope="col">Mục</th><th scope="col">Thao tác</th><th scope="col">Phiên bản</th></tr></thead>
    <tbody>${data.log.map((row) => `<tr><td>${formatDate.format(row.created)}</td><td>${escape(row.item)}</td><td>${statusLabels[row.action] ?? (row.action === 'resolved' ? 'Xử lý báo lỗi' : 'Mở lại báo lỗi')}</td><td>${row.version}</td></tr>`).join('')}</tbody></table>` : '<p>Chưa có thay đổi quản trị.</p>'}</section>`;
  const form = main.querySelector('#bulk-editor');
  form.addEventListener('submit',async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    const alert = form.querySelector('[role=alert]');
    button.disabled = true;
    try {
      const file = form.querySelector('input').files[0];
      if (file && file.size > 24_000) throw new Error('Tệp vượt giới hạn 24 KB.');
      const raw = file ? await file.text() : new FormData(form).get('data');
      let questions;
      try { questions = JSON.parse(raw.replace(/^\uFEFF/,'')); } catch { throw new Error('Tệp hoặc nội dung dán chưa phải JSON hợp lệ.'); }
      const response = await api('admin/import',{ method:'POST',body:{ questions } });
      if (version === routeVersion) await editorial(version,'Đã nhập '+response.count+' câu vào bản nháp.');
    } catch (error) { alert.textContent = error.message; alert.hidden = false; }
    finally { button.disabled = false; }
  });
  for (const button of main.querySelectorAll('[data-edit-report]')) button.addEventListener('click',() => {
    location.hash = 'admin/'+button.dataset.editReport;
  });
  for (const button of main.querySelectorAll('[data-report-id]')) button.addEventListener('click',async () => {
    button.disabled = true;
    try {
      await api('admin/reports/'+button.dataset.reportId,{ method:'PUT',body:{ state:button.dataset.reportState } });
      if (version === routeVersion) await editorial(version,'Đã cập nhật báo lỗi.');
    } catch (error) {
      const alert = main.querySelector('#queue-error');
      if (alert) { alert.textContent = error.message; alert.hidden = false; }
    } finally { button.disabled = false; }
  });
}

function examIllustration() {
  return `<figure class="exam-illustration">
    <div class="exam-diagram" aria-hidden="true">
      <div class="exam-diagram-header"><b>Phòng thi CEZO</b><span>Đồng hồ đếm ngược</span></div>
      <div class="exam-diagram-map"><b>Danh sách câu</b><div><span>1</span><span>2 ★</span><span>3</span><span>4</span></div></div>
      <div class="exam-diagram-question"><b>Vùng làm bài</b><span>Chọn đáp án · Sửa lựa chọn · Đánh dấu</span></div>
    </div>
    <figcaption>Sơ đồ minh họa do CEZO vẽ theo sổ tay CSCA tháng 9/2026. Trên máy tính, danh sách câu nằm bên trái, vùng làm bài bên phải và đồng hồ phía trên.
      <a href="${homeTestHandbook}#page=32" target="_blank" rel="noopener noreferrer">Xem ảnh màn hình trong sổ tay CSCA</a>.
      <a href="${homeTestHandbook}#page=13" target="_blank" rel="noopener noreferrer">Xem quy trình kiểm tra thiết bị và thi thử có giám thị của CSCA</a>.
    </figcaption>
  </figure>`;
}

function startPage(subject, mode, version, catalog, facets, topicParam = '') {
  const isChinese = lang(subject.id) === 'zh-Hans';
  const filters = ['practice','timed'].includes(mode);
  const simulation = mode === 'simulation';
  const mock = mode === 'mock' || simulation;
  main.innerHTML = heading(subject.name, modeLabel(mode) + ' · ' + subject.practice)
    + assessmentNotice(mock)
    + `<form class="panel editor"><p>${mock
      ? subject.count+' câu · '+subject.minutes+' phút. Đồng hồ bắt đầu khi mở bài.' + (simulation ? ' Bài tự nộp khi hết giờ.' : '')
      : mode === 'timed' ? 'Đồng hồ bắt đầu khi mở bài. Thời lượng tính theo số câu trong bài.'
        : 'Bạn có thể làm từng câu và tiếp tục sau từ lịch sử.'}</p>
    <div class="controls">${!isChinese && !['saved','mistakes'].includes(mode) ? `<label class="field">Ngôn ngữ câu hỏi<select name="language"><option value="en">Tiếng Anh</option>
      ${catalog.translations[subject.id] >= (mock ? subject.count : 1) ? '<option value="zh">Tiếng Trung</option>' : ''}</select></label>` : ''}
    ${filters ? '<label class="field">Chủ đề<select name="topic"></select></label><label class="field">Độ khó<select name="level"></select></label>' : ''}</div>
    ${filters ? '<p id="practice-count" class="small" role="status"></p>' : ''}
    <p>Hệ thống lưu từng lựa chọn và hiện lời giải khi nộp.</p>
    <p class="notice error" role="alert" hidden></p><div class="actions">
    <button class="button">Bắt đầu hoặc tiếp tục</button><a href="#${mock ? 'mock' : mode === 'diagnostic' ? 'diagnostic' : 'practice'}">Chọn môn khác</a></div></form>`
    + (simulation ? examIllustration() : '');
  const form = main.querySelector('form');
  const button = form.querySelector('button');
  const { language,topic,level } = form.elements;
  const controls = [...form.querySelectorAll('select')];
  let submitting = false;
  function refreshFilters(requestedTopic=topic?.value ?? '') {
    const value = language?.value ?? 'zh';
    if (language) main.querySelector('.lead').textContent = modeLabel(mode)+' · '+(value === 'zh' ? 'Tiếng Trung' : 'Tiếng Anh');
    if (!filters) return;
    const oldLevel = level.value || '';
    const { topics,levels,total } = practiceSelection(facets,{ language:value,chinese:isChinese,topic:requestedTopic,level:oldLevel });
    topic.replaceChildren(new Option('Tất cả chủ đề',''),...[...topics].map(([name,count])=>new Option(name+' · '+count+' câu',name)));
    topic.value = requestedTopic;
    level.replaceChildren(new Option('Mọi mức',''),...Object.entries(difficultyLabels).filter(([key])=>levels.has(key))
      .map(([key,label])=>new Option(label+' · '+levels.get(key)+' câu',key)));
    level.value = oldLevel;
    const size = Math.min(total,catalog.maxQuestions);
    main.querySelector('#practice-count').textContent = total
      ? `Có ${total} câu phù hợp. Bài mới lấy ${size} câu.`
      : 'Bộ lọc hiện còn 0 câu. Hãy đổi ngôn ngữ, chủ đề hoặc độ khó trước khi bắt đầu.';
    form.querySelector('[role=alert]').hidden = true;
    button.disabled = total === 0;
  }
  form.addEventListener('change',()=>refreshFilters());
  refreshFilters(topicParam);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting || button.disabled) return;
    submitting = true;
    const selection = Object.fromEntries(new FormData(form));
    for (const control of controls) control.disabled = true;
    button.disabled = true;
    try {
      const data = await api('attempts', { method: 'POST', body: { subject: subject.id, mode, ...selection } });
      if (version === routeVersion) location.hash = 'attempt/' + data.id;
    } catch (error) {
      if (version !== routeVersion) return;
      const alert = main.querySelector('[role=alert]');
      alert.textContent = error.message;
      alert.hidden = false;
      submitting = false;
      for (const control of controls) control.disabled = false;
      button.disabled = false;
    }
  });
}

async function route(focus = true) {
  const contact = location.hash === '#contact-title' ? document.querySelector('#contact-title') : null;
  if (contact && focus) {
    contact.scrollIntoView();
    return;
  }
  const routeHash = contact ? '' : location.hash.slice(1);
  const [page = 'home', param, mode, details] = (routeHash || document.body.dataset.page || 'home').split('/');
  if (page === 'main') return main.focus();
  if (['admin','bank','editorial','reviewers','members','appearance','privacy-admin'].includes(page) && document.body.dataset.page !== 'admin') {
    const destination = new URL('/quan-tri',location.origin);
    destination.hash = location.hash;
    location.replace(destination.href);
    return;
  }
  setMenu(false);
  clearInterval(timer);
  stopHomeCarousel?.();
  stopHomeCarousel = undefined;
  const version = ++routeVersion;
  const active = page === 'start' && ['mock','simulation'].includes(mode) ? 'mock'
    : ['start', 'attempt', 'exam','diagnostic'].includes(page) ? 'practice' : page;
  for (const nav of document.querySelectorAll('[data-nav]')) {
    if (nav.dataset.nav === active) nav.setAttribute('aria-current', 'page');
    else nav.removeAttribute('aria-current');
  }
  if (focus || routeHash || !main.querySelector('h1')) main.innerHTML = '<p role="status">Đang tải…</p>';
  main.setAttribute('aria-busy', 'true');
  try {
    if (document.body.hasAttribute('data-privacy-enforced')
      && ['practice','mock','diagnostic','exam','library','history','progress','notebook','profile','cards','start','attempt'].includes(page)) {
      const state = await api('account/status');
      if (version !== routeVersion) return;
      if (state.privacy && !state.privacy.learning) return redirectToPrivacy();
    }
    if (['home','practice','mock','diagnostic'].includes(page)) {
      const data = await api('catalog');
      if (version === routeVersion) {
        main.innerHTML = page === 'home' ? home(data) : page === 'practice' ? practice(data) : examRooms(data,page);
        if (page === 'home') stopHomeCarousel = setupHomeCarousel();
      }
    } else if (page === 'exam') main.innerHTML = exam();
    else if (page === 'guide') {
      const data = await api('official-updates').catch(()=>null);
      if (version === routeVersion) main.innerHTML = guide(data?.schedule.items ?? []);
    }
    else if (page === 'sources') main.innerHTML = sourcePage();
    else if (page === 'library' && param === 'notes') libraryNotes();
    else if (page === 'library' && param === 'hsk') {
      window.history.replaceState(null,'','#library');
      curriculum();
    }
    else if (page === 'library') curriculum(param,mode);
    else if (page === 'updates') updatesPage(version);
    else if (page === 'study') study(version);
    else if (page === 'history') {
      const data = await api('history');
      if (version === routeVersion) main.innerHTML = history(data);
    } else if (page === 'progress') await learning.dashboard(version);
    else if (page === 'notebook') await learning.notebook(version,param,mode);
    else if (page === 'profile') await learning.profile(version);
    else if (page === 'cards') await learning.cards(version,param);
    else if (page === 'start' && Object.hasOwn(subjectById,param) && Object.hasOwn(modes,mode) && mode !== 'similar') {
      const [catalog,facets] = await Promise.all([api('catalog'),['practice','timed'].includes(mode)
        ? api('practice-options/'+param) : { options:[] }]);
      if (version === routeVersion) startPage(subjectById[param],mode,version,catalog,facets.options,details ? decodeURIComponent(details) : '');
    } else if (page === 'attempt' && /^[0-9a-f-]{36}$/.test(param)) {
      const data = await api('attempts/' + param);
      if (version === routeVersion) quiz(data,version,['report','review'].includes(mode) ? mode : undefined,details);
    } else if (page === 'admin' || page === 'bank') {
      const hasStatus = page === 'bank' && param === 'status' && Object.hasOwn(statusLabels,mode);
      const selected = !hasStatus && /^[a-z0-9-]{1,50}$/.test(param ?? '') ? param : null;
      const filters = new URLSearchParams(hasStatus ? {status:mode} : {});
      await admin(version,selected,filters,page === 'admin' && !selected);
    }
    else if (page === 'teacher') await review.teacher(version);
    else if (page === 'reviewers') await review.manager(version);
    else if (page === 'editorial') await editorial(version);
    else if (page === 'members') await adminMembers(version);
    else if (page === 'privacy-admin') await adminPrivacy(version);
    else if (page === 'appearance') await renderAppearanceEditor({main,api,escape,heading,adminNavigation,isCurrent:()=>version === routeVersion});
    else throw new Error('Không tìm thấy trang này.');
  } catch (error) {
    if (version !== routeVersion) return;
    if (['reviewers','editorial','members','appearance'].includes(page) && [401,403,503].includes(error.status)) {
      location.hash = 'admin';
      return;
    }
    main.innerHTML = '<p class="notice error" role="alert">' + escape(error.message)
      + '</p><button class="button button-plain">Thử lại</button> <a href="#home">Về tổng quan</a>';
    main.querySelector('button').addEventListener('click', () => route());
  } finally {
    if (version === routeVersion) {
      main.setAttribute('aria-busy', 'false');
      if (contact) contact.scrollIntoView();
      else if (focus) {
        window.scrollTo(0, 0);
        main.focus({ preventScroll: true });
      }
    }
  }
}

document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});
addEventListener('hashchange', () => route());
addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
greet();
api('site-appearance').then(applyAppearance).catch(()=>{});
if (document.body.dataset.page !== 'profile' && location.hash !== '#profile') {
  api('account/status').then(greet).catch(()=>{});
}
route(false);
