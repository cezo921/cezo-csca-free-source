import { sources,subjects } from './catalog.mjs';
import { translate } from './i18n.mjs';

const names = Object.fromEntries(subjects.map(({ id,name }) => [id,name]));
const date = new Intl.DateTimeFormat('vi-VN',{ dateStyle:'short',timeStyle:'short' });
const options = subjects.map(({id,name}) => `<option value="${id}">${name}</option>`).join('');

export function createReviewUI({ main,api,escape,heading,current,adminNavigation }) {
  let teacherKey = '';
  const warn = '<p class="notice error" role="alert" hidden></p>';
  function errorAt(container,error) {
    const box = container.querySelector('[role=alert]');
    box.textContent = error.message;
    box.hidden = false;
  }
  async function manager(version, issued = '', success = '') {
    const data = await api('admin/reviewers');
    if (!current(version)) return;
    main.innerHTML = heading('Quản lý giáo viên thẩm định','Cấp mã theo từng môn cho cộng tác viên bạn đã xác minh và theo dõi các kết luận theo phiên bản câu.')
      + adminNavigation('reviewers') + `<p><a href="/#teacher">Mở trang thẩm định</a></p>
      ${success ? '<p class="notice" role="status">'+escape(success)+'</p>' : ''}
      ${issued ? `<section class="panel"><h2>Mã chỉ hiện một lần</h2><p>Gửi riêng cho đúng giáo viên. Sau khi rời trang, quản trị có thể thu hồi và cấp mã khác.</p>
      <label class="field">Mã thẩm định<input readonly id="reviewer-code" value="${escape(issued)}"></label>
      <div class="actions section-space"><button class="button button-plain" id="copy-reviewer">Sao chép mã</button><span id="copy-reviewer-status" role="status"></span></div></section>` : ''}
      <section class="panel section-space"><h2>Cấp mã thẩm định</h2><form class="editor" id="create-reviewer">
      <label class="field">Tên giáo viên<input name="name" required minlength="2" maxlength="100"></label>
      <label class="field">Môn được giao<select name="subject">${options}</select></label>${warn}
      <div><button class="button">Tạo mã một môn</button></div></form></section>
      <section class="panel section-space"><h2>Mã đã cấp</h2>${data.reviewers.length ? data.reviewers.map((reviewer) =>
        `<article class="queue-row"><div><strong>${escape(reviewer.name)}</strong><p class="small">${names[reviewer.subject]} · ${reviewer.revoked ? 'Đã thu hồi' : 'Đang mở'}</p></div>
        ${reviewer.revoked ? '' : '<button class="button button-quiet" data-revoke="'+escape(reviewer.id)+'">Thu hồi</button>'}${warn}</article>`).join('') : '<p>Chưa có giáo viên nào được cấp mã trong hệ thống.</p>'}</section>
      <section class="panel table-wrap section-space"><h2>50 lượt thẩm định gần nhất</h2>
      ${data.reviews.length ? `<table><thead><tr><th scope="col">Câu</th><th scope="col">Giáo viên</th><th scope="col">Kết luận</th><th scope="col">Góp ý</th><th scope="col">Thời điểm</th></tr></thead><tbody>
      ${data.reviews.map((item) => `<tr><td><a href="#admin/${escape(item.question_id)}">${escape(item.question_id)}</a></td><td>${escape(item.name)}</td>
      <td>${item.verdict === 'approve' ? 'Đã duyệt' : 'Yêu cầu sửa'}${item.current_revision!==item.content_revision ? ' · phiên bản cũ' : ''}</td>
      <td class="review-note">${escape(item.note)}</td><td>${date.format(item.created)}</td></tr>`).join('')}</tbody></table>` : '<p>Chưa có kết luận thẩm định.</p>'}</section>`;
    const copy = main.querySelector('#copy-reviewer');
    if (copy) copy.addEventListener('click',async () => {
      const input = main.querySelector('#reviewer-code');
      const status = main.querySelector('#copy-reviewer-status');
      try { await navigator.clipboard.writeText(input.value); status.textContent = 'Đã sao chép mã.'; }
      catch { input.focus(); input.select(); status.textContent = 'Đã chọn mã để sao chép.'; }
    });
    const form = main.querySelector('#create-reviewer');
    form.addEventListener('submit',async (event) => {
      event.preventDefault();
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        const result = await api('admin/reviewers',{ method:'POST',body:Object.fromEntries(new FormData(form)) });
        if (current(version)) await manager(version,result.key);
      } catch(error) { errorAt(form,error); }
      finally { button.disabled = false; }
    });
    for (const button of main.querySelectorAll('[data-revoke]')) button.addEventListener('click',async () => {
      if (!window.confirm(translate('Thu hồi mã này sẽ chặn quyền xem và thẩm định câu của người giữ mã. Tiếp tục?'))) return;
      button.disabled = true;
      try {
        await api('admin/reviewers/'+button.dataset.revoke,{ method:'PUT' });
        if (current(version)) await manager(version,'','Đã thu hồi mã. Các kết luận trước đó vẫn được lưu.');
      } catch(error) { errorAt(button.closest('article'),error); }
      finally { button.disabled = false; }
    });
  }

  async function teacher(version, cursor = '', success = '') {
    const header = heading('Thẩm định câu hỏi','Xem đáp án, lời giải và bản dịch của môn được giao. Mỗi kết luận được lưu theo phiên bản nội dung.');
    function signIn(message = '') {
      main.innerHTML = header+`<form class="panel editor" id="teacher-login">
        <label class="field">Mã do quản trị cấp<input name="token" type="password" required autocomplete="off" maxlength="100"></label>
        ${message ? '<p class="notice error" role="alert">'+escape(message)+'</p>' : ''}
        <div><button class="button">Mở danh sách thẩm định</button></div></form>`;
      const form = main.querySelector('form');
      form.addEventListener('submit',async (event) => {
        event.preventDefault();
        teacherKey = new FormData(form).get('token').trim();
        form.querySelector('button').disabled = true;
        await teacher(version);
      });
    }
    if (!teacherKey) { signIn(); return; }
    let data;
    try { data = await api('teacher/queue?after='+encodeURIComponent(cursor),{ token:teacherKey }); }
    catch (error) {
      if (!current(version)) return;
      teacherKey = '';
      signIn(error.message);
      return;
    }
    if (!current(version)) return;
    main.innerHTML = header+`<section class="panel"><h2>${escape(data.name)} · ${names[data.subject]}</h2>
      <p>Khi yêu cầu sửa, hệ thống tạm rút phiên bản hiện tại khỏi các đề mới. Bài đã mở tiếp tục dùng bản chụp ban đầu.</p>
      <button class="button button-plain" id="teacher-close">Khóa trang thẩm định</button></section>
      ${success ? '<p class="notice section-space" role="status">'+escape(success)+'</p>' : ''}
      <div class="stack section-space">${data.items.map((question) =>
        `<article class="panel"><p class="meta">${escape(question.id)} · ${escape(question.topic)} · Bản ${question.content_revision}</p>
        <h3 class="question-text">${escape(question.prompt)}</h3>
        ${question.zh ? '<p lang="zh-Hans" class="question-text">'+escape(question.zh)+'</p>' : ''}
        <ol type="A">${question.options.map((answer,i) => '<li>'+escape(answer)+(i===question.answer ? ' <strong>· Đáp án lưu</strong>' : '')+'</li>').join('')}</ol>
        <p>${escape(question.explanation)}</p><p class="small"><a href="${escape(sources[question.source].url)}" target="_blank" rel="noopener noreferrer">Nguồn đối chiếu</a></p>
        <form class="editor" data-id="${escape(question.id)}" data-revision="${question.content_revision}">
        <label class="field">Góp ý<textarea name="note" maxlength="1000" rows="2" placeholder="Bắt buộc nếu cần sửa, ít nhất 10 ký tự"></textarea></label>
        ${warn}<div class="actions"><button class="button" name="verdict" value="approve">Duyệt nội dung</button>
        <button class="button button-quiet" name="verdict" value="revise">Yêu cầu sửa</button></div></form></article>`).join('')
        || '<p class="notice">Không còn câu chưa thẩm định trong trang này.</p>'}</div>
      <div class="actions section-space">${cursor ? '<button class="button button-quiet" id="teacher-first">Về đầu danh sách</button>' : ''}
      ${data.next ? '<button class="button button-plain" id="teacher-more">Trang tiếp theo</button>' : ''}</div>`;
    main.querySelector('#teacher-close').addEventListener('click',() => { teacherKey = ''; signIn(); });
    main.querySelector('#teacher-first')?.addEventListener('click',() => teacher(version));
    main.querySelector('#teacher-more')?.addEventListener('click',() => teacher(version,data.next));
    for (const form of main.querySelectorAll('[data-revision]')) form.addEventListener('submit',async (event) => {
      event.preventDefault();
      const verdict = event.submitter?.value;
      if (!verdict) return;
      const buttons = [...form.querySelectorAll('button')];
      buttons.forEach((button) => { button.disabled = true; });
      try {
        const result = await api('teacher/reviews/'+form.dataset.id,{ method:'POST',token:teacherKey,body:{
          revision:Number(form.dataset.revision),verdict,note:new FormData(form).get('note'),
        } });
        if (current(version)) await teacher(version,cursor,result.held ? 'Đã lưu góp ý và tạm rút câu khỏi đề mới.' : 'Đã lưu kết luận thẩm định.');
      } catch(error) { errorAt(form,error); }
      finally { buttons.forEach((button) => { button.disabled = false; }); }
    });
  }
  return { manager,teacher };
}
