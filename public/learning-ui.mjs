import { subjects } from './catalog.mjs';
import { flashcards } from './flashcards.mjs';
import { curriculumProgress } from './curriculum-ui.mjs';

const asDay = (value) => value.slice(8,10) + '/' + value.slice(5,7);
const percent = (correct, total) => total ? Math.round(correct*100/total) : 0;
const subjectName = Object.fromEntries(subjects.map(({id,name}) => [id,name]));
const formatDue = new Intl.DateTimeFormat('vi-VN',{ dateStyle:'short', timeStyle:'short' });

export function greetingForHour(hour) {
  if (hour >= 5 && hour < 12) return 'Chúc bạn buổi sáng vui vẻ.';
  if (hour >= 12 && hour < 18) return 'Chúc bạn buổi chiều vui vẻ.';
  return 'Chúc bạn buổi tối vui vẻ.';
}

export function createLearningUI({ main, api, escape, heading, current, greet }) {
  const subjectOptions = (selected = '') => subjects.map(({id,name}) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${name}</option>`).join('');
  const errorArea = '<p class="notice error" role="alert" hidden></p>';

  function errorAt(form, error) {
    const message = form.querySelector(':scope > [role=alert]') ?? form.querySelector('[role=alert]');
    message.textContent = error.message;
    message.hidden = false;
  }

  async function dashboard(version) {
    const data = await api('learn/dashboard');
    if (!current(version)) return;
    const plan = data.plan;
    const lessons = curriculumProgress();
    const recent = data.topics.reduce((total,row) => ({ answered:total.answered+row.answered, correct:total.correct+row.correct }),{ answered:0, correct:0 });
    const now = new Date(data.today + 'T00:00:00Z');
    const chart = Array.from({ length:7 }, (_day, i) => {
      const date = new Date(now.getTime()-(6-i)*86_400_000).toISOString().slice(0,10);
      const count = data.days.filter((entry) => entry.day === date).reduce((total,entry) => total+entry.answered,0);
      return { date, count };
    });
    const max = Math.max(...chart.map(({ count }) => count),1);
    const today = data.days.find((item) => item.day === data.today && item.subject === plan?.subject)?.answered ?? 0;
    const daysLeft = plan?.exam_date ? Math.ceil((Date.parse(plan.exam_date)-now.getTime())/86_400_000) : null;
    const weak = data.topics.filter((row) => (!plan || row.subject === plan.subject) && row.answered >= 3 && percent(row.correct,row.answered) < 70)
      .sort((a,b) => a.correct/a.answered-b.correct/b.answered || b.answered-a.answered);
    const practice = (row) => '#start/' + row.subject + '/practice/' + encodeURIComponent(row.topic);
    main.innerHTML = heading('Tiến độ học tập','Theo dõi những gì bạn đã luyện, chọn mục tiêu hằng ngày và tập trung vào chủ đề còn yếu.')
      + `<div class="metric-strip"><div class="metric"><strong>${recent.answered}</strong><span>câu đã trả lời trong 30 bài gần nhất</span></div>
      <div class="metric"><strong>${recent.answered ? percent(recent.correct,recent.answered)+'%' : '—'}</strong><span>tỉ lệ đúng của câu đã trả lời</span></div>
      <div class="metric"><strong>${chart.filter(({ count }) => count > 0).length}/7</strong><span>ngày có luyện tập</span></div></div>
      <div class="dashboard"><section class="panel"><h2>Hoạt động 7 ngày</h2><p class="small">Số câu đã trả lời trong bài đã nộp, theo giờ Việt Nam.</p>
      <div class="week-chart">${chart.map(({ date,count }) => `<div><strong>${count}</strong><meter min="0" max="${max}" value="${count}" aria-label="${asDay(date)}"></meter><span>${asDay(date)}</span></div>`).join('')}</div>
      <div class="section-space"><h2>Ưu tiên hôm nay</h2>${weak.length ? weak.slice(0,4).map((row) => `<p><a href="${escape(practice(row))}">${escape(row.topic)}</a> · ${subjectName[row.subject]} · ${row.correct}/${row.answered} đúng</p>`).join('')
        : '<p>Ưu tiên được đề xuất khi một chủ đề có ít nhất 3 câu đã trả lời và tỉ lệ đúng dưới 70%.</p><a class="button button-plain" href="#diagnostic">Đánh giá đầu vào</a>'}</div></section>
      <section class="panel"><h2>Kế hoạch cá nhân</h2>${plan ? `<p><strong>${subjectName[plan.subject]}</strong> · ${today}/${plan.daily_target} câu hôm nay.</p>
      <progress max="${plan.daily_target}" value="${Math.min(today,plan.daily_target)}" aria-label="Tiến độ mục tiêu"></progress>
      ${daysLeft !== null ? '<p class="small">'+(daysLeft < 0 ? 'Ngày thi đã qua.' : daysLeft === 0 ? 'Ngày thi đã chọn là hôm nay.' : 'Còn '+daysLeft+' ngày đến ngày thi đã chọn.')+'</p>' : ''}` : ''}
      <form class="editor" id="plan"><label class="field">Môn ưu tiên<select name="subject">${subjectOptions(plan?.subject)}</select></label>
      <label class="field">Số câu mỗi ngày<input name="daily" type="number" min="5" max="80" required value="${plan?.daily_target ?? 10}"></label>
      <label class="field">Ngày thi (tùy chọn)<input name="date" type="date" value="${escape(plan?.exam_date)}"></label>
      ${errorArea}<div><button class="button">Lưu kế hoạch</button></div></form></section></div>
      <section class="panel section-space"><h2>Tiến độ giáo trình</h2><p>${lessons.completed}/${lessons.total} bài đã trả lời đúng toàn bộ câu tự kiểm tra trên trình duyệt này.</p>
      <a href="#library">Mở giáo trình CSCA</a></section>
      <section class="panel table-wrap section-space"><h2>Kết quả theo chủ đề</h2>${data.topics.length ? `<table><thead><tr><th scope="col">Môn</th><th scope="col">Chủ đề</th><th scope="col">Đúng / trả lời</th><th scope="col">Tỉ lệ</th></tr></thead>
      <tbody>${data.topics.map((row) => `<tr><td>${subjectName[row.subject]}</td><th scope="row"><a href="${escape(practice(row))}">${escape(row.topic)}</a></th><td>${row.correct}/${row.answered}</td><td>${percent(row.correct,row.answered)}%</td></tr>`).join('')}</tbody></table>` : '<p>Kết quả sẽ xuất hiện ở đây sau khi bạn nộp bài và đã trả lời ít nhất một câu.</p>'}</section>`;
    const form = main.querySelector('#plan');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await api('learn/plan',{ method:'PUT',body:{ subject:fields.get('subject'),daily:Number(fields.get('daily')),date:fields.get('date') || null } });
        if (current(version)) await dashboard(version);
      } catch (error) { errorAt(form,error); }
      finally { button.disabled = false; }
    });
  }

  async function notebook(version, tab, subject) {
    const saved = tab === 'saved';
    const id = Object.hasOwn(subjectName,subject) ? subject : subjects[0].id;
    const data = await api(saved ? 'learn/bookmarks' : 'learn/mistakes?subject='+id);
    if (!current(version)) return;
    const items = saved ? data.items.filter((item) => item.subject === id) : data.items;
    main.innerHTML = heading('Sổ ôn tập', 'Ôn lại câu đã làm sai và lưu những câu muốn xem lại.')
      + `<div class="actions notebook-tabs"><a class="button ${saved ? 'button-plain' : ''}" href="#notebook/wrong/${id}">Câu làm sai</a><a class="button ${saved ? '' : 'button-plain'}" href="#notebook/saved/${id}">Câu đã lưu</a></div>
      <div class="panel section-space"><label class="field">Môn<select id="note-subject">${subjectOptions(id)}</select></label></div>
      ${items.some((item) => saved ? item.status === 'published' : item.available) ? `<p class="section-space"><a class="button" href="#start/${id}/${saved ? 'saved' : 'mistakes'}">Làm lại các câu trong sổ</a></p>` : ''}
      <div class="stack section-space">${items.length ? items.map((item) => `<article class="card"><p class="meta">${escape(item.topic)}</p><h3>${escape(item.prompt)}</h3>
        ${saved ? `<button class="button button-quiet" data-remove="${escape(item.id)}">Bỏ lưu</button>`
          : `<a href="#attempt/${escape(item.attempt)}">Xem bài và lời giải</a>`}
        ${(saved ? item.status !== 'published' : !item.available) ? '<p class="small">Câu đã được ẩn khỏi lượt mới.</p>' : ''}<p role="alert" class="error" hidden></p></article>`).join('')
        : '<p class="notice">'+(saved ? 'Chưa có câu được lưu. Bạn có thể lưu từ trang lời giải.' : 'Chưa có câu trả lời sai trong các bài gần đây của môn này.')+'</p>'}</div>`;
    main.querySelector('#note-subject').addEventListener('change',(event) => { location.hash = 'notebook/'+(saved?'saved':'wrong')+'/'+event.target.value; });
    for (const button of main.querySelectorAll('[data-remove]')) button.addEventListener('click',async () => {
      button.disabled = true;
      try {
        await api('learn/bookmarks',{ method:'PUT',body:{ question:button.dataset.remove,saved:false } });
        if (current(version)) await notebook(version,tab,id);
      } catch (error) { errorAt(button.closest('article'),error); }
      finally { button.disabled = false; }
    });
  }

  async function profile(version) {
    const state = await api('account/status');
    if (!current(version)) return;
    if (!state.signedIn) return location.replace('/dang-nhap');
    greet(state);
    const credentials = `<label class="field">Tên đăng nhập
      <input name="username" required minlength="3" maxlength="32" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
      <label class="field">Mật khẩu<input name="password" type="password" required minlength="12" maxlength="128"
      autocomplete="new-password"></label>`;
    const signup = `<form class="panel editor" id="signup"><h2>Đăng ký tài khoản</h2>
      <p class="small">Tên đăng nhập gồm 3–32 chữ cái không dấu, chữ số hoặc dấu chấm, gạch dưới, gạch ngang. Mật khẩu có ít nhất 12 ký tự.</p>
      ${credentials}${errorArea}<div><button class="button">Tạo tài khoản</button></div></form>`;
    main.innerHTML = heading('Hồ sơ học tập', 'Đăng nhập để đồng bộ bài làm và tiến độ giữa các thiết bị.')
      + `<section class="panel"><h2>Đang đồng bộ</h2>
      ${state.username ? `<p>Tên đăng nhập <strong dir="ltr" data-original>${escape(state.username)}</strong></p>` : ''}
      ${state.email ? `<p><span>Email Google đã xác minh</span> <strong dir="ltr" data-original>${escape(state.email)}</strong></p>` : ''}
      ${state.role === 'admin' ? '<p><a href="/quan-tri">Mở trang quản trị</a></p>' : ''}
      <form class="editor profile-name" id="profile-name"><label class="field">Tên hiển thị
        <input name="displayName" maxlength="60" autocomplete="nickname" dir="auto" value="${escape(state.displayName)}" placeholder="Ví dụ Minh Trang"></label>
        <div class="actions"><button class="button">Lưu tên</button><span role="status"></span></div>${errorArea}</form>
      <p>Đăng xuất sẽ đóng phiên trên thiết bị hiện tại.</p><div class="actions"><button class="button button-plain" id="logout">Đăng xuất thiết bị này</button></div>${errorArea}</section>
      ${state.authMethod === 'recovery' ? `<div class="section-space">${signup}</div>` : ''}`;
    const nameForm = main.querySelector('#profile-name');
    nameForm?.addEventListener('submit',async (event)=>{
      event.preventDefault();
      const button = nameForm.querySelector('button');
      const status = nameForm.querySelector('[role=status]');
      nameForm.querySelector('[role=alert]').hidden = true;
      button.disabled = true;
      status.textContent = '';
      try {
        const {displayName} = await api('account/profile',{
          method:'PUT',body:{displayName:new FormData(nameForm).get('displayName')},
        });
        if (current(version)) {
          nameForm.elements.displayName.value = displayName;
          status.textContent = 'Đã lưu tên hiển thị.';
          greet({ ...state,displayName });
        }
      } catch (error) { if (current(version)) errorAt(nameForm,error); }
      finally { button.disabled = false; }
    });
    const act = async (button, area, action, body) => {
      button.disabled = true;
      try {
        await api('account/'+action,{ method:'POST',body });
        if (action === 'logout') location.replace('/dang-nhap');
        else if (current(version)) await profile(version);
      } catch (error) { errorAt(area,error); }
      finally { button.disabled = false; }
    };
    const logout = main.querySelector('#logout');
    logout?.addEventListener('click',() => act(logout,logout.closest('section'),'logout'));
    const form = main.querySelector('#signup');
    form?.addEventListener('submit',(event) => {
      event.preventDefault();
      act(form.querySelector('button'),form,'signup',Object.fromEntries(new FormData(form)));
    });
  }

  async function cards(version, subject) {
    const state = await api('learn/cards');
    if (!current(version)) return;
    const id = Object.hasOwn(subjectName,subject) ? subject : subjects[0].id;
    const reviews = new Map(state.reviews.map((card) => [card.card_id,card]));
    const all = flashcards.filter((card) => card.subject === id);
    const due = all.filter((card) => (reviews.get(card.id)?.due ?? 0) <= state.now);
    const card = due[0];
    main.innerHTML = heading('Thẻ từ vựng CSCA','Đọc từ, nhớ nghĩa rồi lật thẻ. Sau mỗi lượt, CEZO tự hẹn ngày ôn tiếp theo.')
      + `<div class="dashboard"><section class="panel"><label class="field">Bộ thẻ<select id="cards-subject">${subjectOptions(id)}</select></label>
      <p class="meta section-space">${due.length} thẻ đến hạn · ${all.length} thẻ trong bộ</p>
      <p class="small">Nghĩa và bản dịch ví dụ trong thẻ bằng tiếng Việt.</p>
      ${card ? `<article class="vocab"><h2 lang="zh-Hans" data-original>${card.term}</h2><p>${card.pinyin}</p>
      <button class="button" id="reveal">Lật thẻ</button><div id="card-back" hidden><h3 lang="vi" data-original>${card.meaning}</h3>
      <p lang="zh-Hans" data-original>${card.example}</p><p lang="vi" data-original>${card.translation}</p>
      <div class="actions"><button class="button button-plain" data-card="again">Chưa nhớ · 10 phút</button><button class="button" data-card="know">Đã nhớ</button></div></div>
      ${errorArea}</article>` : '<p class="notice">Bạn đã ôn xong các thẻ đến hạn trong bộ này.</p>'}</section>
      <section class="panel"><h2>Lịch ôn</h2><ul class="format-list">${all.map((entry) => `<li><strong lang="zh-Hans">${entry.term}</strong>
      <span>${reviews.get(entry.id) ? formatDue.format(reviews.get(entry.id).due) : 'Chưa ôn'}</span></li>`).join('')}</ul></section></div>`;
    main.querySelector('#cards-subject').addEventListener('change',(event) => { location.hash = 'cards/'+event.target.value; });
    if (!card) return;
    main.querySelector('#reveal').addEventListener('click',(event) => {
      event.target.hidden = true;
      main.querySelector('#card-back').hidden = false;
      main.querySelector('[data-card]').focus();
    });
    const buttons = [...main.querySelectorAll('[data-card]')];
    for (const button of buttons) button.addEventListener('click',async () => {
      buttons.forEach((control) => { control.disabled = true; });
      try {
        await api('learn/cards',{ method:'PUT',body:{ card:card.id,known:button.dataset.card === 'know',prior:reviews.get(card.id)?.due ?? 0 } });
        if (current(version)) await cards(version,id);
      } catch (error) { errorAt(button.closest('article'),error); }
      finally { buttons.forEach((control) => { control.disabled = false; }); }
    });
  }
  return { dashboard, notebook, profile, cards };
}
