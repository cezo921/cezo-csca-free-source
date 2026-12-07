import { privacyCopy, privacyLocale, privacyPath, privacyVersion } from './privacy-policy.mjs';

const labels = {
  vi: {
    choices:'Lựa chọn xử lý dữ liệu', account:'Tài khoản và bảo mật', learning:'Hồ sơ học tập',
    yes:'Đang đồng ý', no:'Chưa đồng ý', save:'Xác nhận đồng ý', revoke:'Rút đồng ý',
    confirm:'Rút đồng ý sẽ tắt các tính năng liên quan. Bạn có muốn tiếp tục?',
    profile:'Thông tin tài khoản', requests:'Yêu cầu về dữ liệu', send:'Gửi yêu cầu', field:'Loại yêu cầu',
    note:'Mô tả tùy chọn. Không nhập mật khẩu, mã xác thực, giấy tờ hoặc dữ liệu của người khác.',
    track:'Xem phản hồi của CEZO tại trang này.', contact:'Không đăng nhập được hoặc là người đại diện? Liên hệ qua Zalo.',
    earlier:'Trang trước', later:'Trang tiếp', none:'Chưa có yêu cầu.', error:'Chưa thể kết nối. Vui lòng thử lại.',
    saved:'Đã lưu lựa chọn.', received:'Đã tiếp nhận yêu cầu.', next:'Tiếp tục đến trang trước',
    status:{received:'Đã tiếp nhận',acknowledged:'Đã phản hồi',closed:'Đã kết thúc'},
    kind:{access:'Xem hoặc nhận bản sao',correction:'Chỉnh sửa',deletion:'Xóa',withdrawal:'Rút đồng ý',
      restriction:'Hạn chế xử lý',objection:'Phản đối xử lý',protection:'Yêu cầu biện pháp bảo vệ'},
  },
  en: {
    choices:'Data processing choices', account:'Account and security', learning:'Learning record',
    yes:'Consent active', no:'Consent inactive', save:'Confirm consent', revoke:'Withdraw consent',
    confirm:'Withdrawing consent disables the associated features. Continue?',
    profile:'Account information', requests:'Data requests', send:'Submit request', field:'Request type',
    note:'Optional description. Do not enter passwords, verification codes, identity documents or other people’s data.',
    track:'Check this page for CEZO’s reply.', contact:'Unable to sign in or acting as a representative? Contact us on Zalo.',
    earlier:'Previous page', later:'Next page', none:'No requests yet.', error:'Could not connect. Please try again.',
    saved:'Choice saved.', received:'Request received.', next:'Continue to the previous page',
    status:{received:'Received',acknowledged:'Replied',closed:'Closed'},
    kind:{access:'Access or obtain a copy',correction:'Correct',deletion:'Delete',withdrawal:'Withdraw consent',
      restriction:'Restrict processing',objection:'Object to processing',protection:'Request protective measures'},
  },
  'zh-Hans': {
    choices:'数据处理选择', account:'账户与安全', learning:'学习档案',
    yes:'已同意', no:'未同意', save:'确认同意', revoke:'撤回同意',
    confirm:'撤回同意将停用相关功能。是否继续？',
    profile:'账户信息', requests:'数据请求', send:'提交请求', field:'请求类型',
    note:'可选说明。请勿输入密码、验证码、身份证件或他人的个人数据。',
    track:'请在本页查看 CEZO 的回复。', contact:'无法登录或作为代理人办理？请通过 Zalo 联系我们。',
    earlier:'上一页', later:'下一页', none:'暂无请求。', error:'连接失败，请重试。',
    saved:'已保存选择。', received:'已收到请求。', next:'继续访问前一页面',
    status:{received:'已接收',acknowledged:'已回复',closed:'已办结'},
    kind:{access:'查阅或获取副本',correction:'更正',deletion:'删除',withdrawal:'撤回同意',
      restriction:'限制处理',objection:'反对处理',protection:'要求采取保护措施'},
  },
};

export const privacyText = labels.vi;
const root = document.querySelector('#privacy-content');
if (root) void start(root);

async function start(root) {
  const url = new URL(location.href);
  const locale = privacyLocale(document.documentElement.lang);
  const t = labels[locale];
  const policy = privacyCopy[locale];
  const callback = url.searchParams.get('next') ?? '';
  let destination;
  try {
    if (callback.startsWith('/') && !callback.startsWith('//')) {
      const candidate = new URL(callback,url.origin);
      if (candidate.origin === url.origin && !/^\/(api|quyen-rieng-tu|dang-ky|dang-nhap)(?:\/|$)/.test(candidate.pathname)) {
        candidate.searchParams.set('lang',locale);
        destination = candidate.pathname+candidate.search+candidate.hash;
      }
    }
  } catch {}
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g,(character)=>({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
  })[character]);
  const stamp = (date) => new Intl.DateTimeFormat(locale,{ dateStyle:'medium',timeStyle:'short' }).format(date);
  const contact = '';
  const status = '<p role="status" id="privacy-status"></p>';
  let offset = 0;
  async function send(body) {
    const response = await fetch('/api/account/privacy?offset='+offset,body ? {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({locale,...body}),
    } : undefined);
    const result = await response.json();
    if (!response.ok && response.status !== 401) throw new Error(locale === 'vi' ? result.error : t.error);
    return response.ok ? result : null;
  }
  async function render(message='') {
    const data = await send();
    if (!data) {
      const signIn = new URL('/dang-nhap',url.origin);
      signIn.searchParams.set('next',url.pathname+url.search);
      signIn.searchParams.set('lang',locale);
      root.innerHTML = `<a class="button" href="${escape(signIn.pathname+signIn.search)}">${policy.signIn}</a>${contact}`;
      return;
    }
    const {consent,subject,requests,replies,hasMore} = data;
    const choice = (purpose) => `<form class="editor" data-purpose="${purpose}">
      <fieldset class="privacy-choice"><legend>${t[purpose]} · ${consent[purpose] ? t.yes : t.no}</legend>
      ${consent[purpose] ? `<button class="button button-plain" type="submit">${t.revoke}</button>` : `
        <label><input type="checkbox" name="confirmed" required> ${policy[purpose]}</label>
        ${purpose === 'account' ? `<label><input type="checkbox" name="age" required> ${policy.age}</label>` : ''}
        <button class="button" type="submit">${t.save}</button>`}
      </fieldset></form>`;
    const items = requests.map((ticket)=>`<article class="privacy-ticket"><h3>${t.kind[ticket.kind]} · ${t.status[ticket.status]}</h3>
      <p class="small" dir="ltr">${stamp(ticket.created)} · ${escape(ticket.id)}</p>
      ${ticket.note ? `<p>${escape(ticket.note)}</p>` : ''}
      ${replies.filter(({request_id})=>request_id === ticket.id).map((reply)=>`<p><strong>${stamp(reply.created)}</strong>
        ${escape(reply.message)}</p>`).join('')}</article>`).join('');
    root.innerHTML = `${status}
      <section class="panel"><h2>${t.choices}</h2>${choice('account')}${consent.account ? choice('learning') : ''}
        ${consent.account ? `<p><a href="${escape(destination ?? '/?lang='+locale)}">${destination ? t.next : policy.back}</a></p>` : ''}
      </section>
      <section class="panel"><h2>${t.profile}</h2><p><bdi>${[...new Set([subject.displayName,subject.username,subject.email].filter(Boolean))].map(escape).join(' · ') || '—'}</bdi></p></section>
      <section class="panel"><h2>${t.requests}</h2>
        <form class="editor" id="privacy-request">
          <label class="field">${t.field}<select name="kind">${Object.entries(t.kind)
            .filter(([value])=>value !== 'withdrawal').map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>
          <label class="field">${t.note}<textarea name="note" rows="3" maxlength="500"></textarea></label>
          <button class="button">${t.send}</button>
        </form><p>${t.track}</p>${items || `<p>${t.none}</p>`}
        ${offset ? `<button class="button button-plain" data-page-step="-25">${t.earlier}</button>` : ''}
        ${hasMore ? `<button class="button button-plain" data-page-step="25">${t.later}</button>` : ''}
      </section>${contact}`;
    root.querySelector('#privacy-status').textContent = message;
    for (const form of root.querySelectorAll('form')) {
      form.addEventListener('submit',async (event)=>{
        event.preventDefault();
        const button = form.querySelector('button');
        const fields = new FormData(form);
        const purpose = form.dataset.purpose;
        const withdraw = purpose && consent[purpose];
        if (withdraw && !window.confirm(t.confirm)) return;
        const body = purpose ? {action:withdraw ? 'withdraw' : 'accept',purpose,version:privacyVersion,
          confirmed:withdraw || fields.has('confirmed'),age:fields.has('age')} :
          {action:'request',kind:fields.get('kind'),note:fields.get('note')};
        button.disabled = true;
        try {
          if (await send(body)) offset = 0;
          await render(purpose ? t.saved : t.received);
          root.querySelector('#privacy-status')?.scrollIntoView({block:'nearest'});
        } catch (error) {
          root.querySelector('#privacy-status').textContent = error.message;
        } finally { button.disabled = false; }
      });
    }
    for (const button of root.querySelectorAll('[data-page-step]')) {
      button.addEventListener('click',async ()=>{
        offset += Number(button.dataset.pageStep);
        try { await render(); }
        catch { root.querySelector('#privacy-status').textContent = t.error; }
      });
    }
  }
  try { await render(); }
  catch { root.innerHTML = `<p role="alert">${t.error}</p>${contact}`; }
}
