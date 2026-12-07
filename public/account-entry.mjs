import { initializeLocalization } from './i18n.mjs';
import { applyAppearance } from './appearance.mjs';
import { privacyCopy, privacyLocale, privacyPath, privacyVersion } from './privacy-policy.mjs';

const main = document.querySelector('main');
const signup = document.body.dataset.page === 'signup';
const privacyEnforced = document.body.hasAttribute('data-privacy-enforced');
const entry = new URL(location.href);
const googleResult = entry.searchParams.get('google');
const googleReturnKey = 'cezo-google-return';
let requested = entry.searchParams.get('next');
if (googleResult) {
  try {
    requested ??= sessionStorage.getItem(googleReturnKey);
    sessionStorage.removeItem(googleReturnKey);
  } catch {}
}

function returnAddress(value) {
  if (!value?.startsWith('/') || value.startsWith('//')) return new URL('/',entry.origin);
  try {
    const target = new URL(value,entry.origin);
    if (target.origin === entry.origin && !/^\/(?:dang-nhap|dang-ky|api)(?:\/|$)/.test(target.pathname)) return target;
  } catch {}
  return new URL('/',entry.origin);
}

const destination = returnAddress(requested);
if (!destination.hash && entry.hash && entry.hash !== '#main') destination.hash = entry.hash;
const language = entry.searchParams.get('lang');
if (['vi','en','zh-Hans'].includes(language)) destination.searchParams.set('lang',language);
const other = new URL(signup ? '/dang-nhap' : '/dang-ky',entry.origin);
other.searchParams.set('next',destination.pathname+destination.search+destination.hash);
if (language) other.searchParams.set('lang',language);

const alertMarkup = '<p class="notice error" role="alert" hidden></p>';
const googleMessages = {
  cancelled:'Bạn đã hủy đăng nhập Google.',
  expired:'Phiên đăng nhập Google đã hết hạn. Hãy thử lại.',
  failed:'Chưa thể đăng nhập Google. Hãy thử lại.',
  unavailable:'Đăng nhập Google chưa được bật.',
  unverified:'Hãy dùng tài khoản Google có email đã xác minh.',
  signup:'Tài khoản Google này chưa đăng ký CEZO. Chọn Đăng ký tài khoản để tiếp tục.',
};
const privacyFields = `<fieldset class="privacy-choice">
  <label><input type="checkbox" name="account" required><span data-consent="account" data-original></span></label>
  <label><input type="checkbox" name="age" required><span data-consent="age" data-original></span></label>
</fieldset>`;
main.innerHTML = `<section class="panel account-card" aria-labelledby="account-title">
  <header class="page-head"><h1 id="account-title">${signup ? 'Đăng ký tài khoản' : 'Đăng nhập'}</h1>
  <p class="lead">${signup ? 'Tạo tài khoản miễn phí để truy cập CEZO.' : 'Đăng nhập để truy cập CEZO.'}</p></header>
  <p class="notice" id="google-notice" role="status" hidden></p>
  <form class="editor" id="account-form" method="post">
    <label class="field">Tên đăng nhập<input name="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9][A-Za-z0-9_.\\-]{2,31}" autocomplete="username" autocapitalize="none" spellcheck="false"${signup ? ' aria-describedby="account-rules"' : ''}></label>
    <label class="field">Mật khẩu<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="${signup ? 'new-password' : 'current-password'}"${signup ? ' aria-describedby="account-rules"' : ''}></label>
    ${signup ? `<label class="field">Nhập lại mật khẩu<input name="confirmation" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
      <p class="small" id="account-rules">Tên đăng nhập gồm 3–32 chữ cái không dấu, chữ số hoặc dấu chấm, gạch dưới, gạch ngang. Mật khẩu có ít nhất 12 ký tự.</p>` : ''}
    ${signup && privacyEnforced ? privacyFields : ''}
    ${alertMarkup}<button class="button">${signup ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
  </form>
  <form class="editor" id="google-entry" method="post" hidden>
    ${privacyEnforced ? `<p class="small" data-consent="google" data-original></p>${signup ? privacyFields : ''}` : ''}
    <button class="google-account-button" type="submit">
      <span class="google-account-mark" aria-hidden="true">G</span>
      <span>${signup ? 'Đăng ký bằng Google' : 'Tiếp tục bằng Google'}</span>
    </button>${alertMarkup}
  </form>
  <p class="small"><a data-consent="notice" data-original href="${privacyPath}"></a> ·
    <a data-consent="manage" data-original href="${privacyPath}/du-lieu"></a></p>
  <p class="account-switch">${signup ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <a id="account-switch" href="${signup ? '/dang-nhap' : '/dang-ky'}">${signup ? 'Đăng nhập' : 'Đăng ký tài khoản'}</a></p>
  ${signup ? '' : `<details><summary>Chuyển hồ sơ cũ sang tài khoản</summary>
    <form class="editor" id="recover" method="post">
      <label class="field">Mã khôi phục cũ<input name="code" type="password" required autocomplete="off" spellcheck="false"></label>
      ${alertMarkup}<button class="button button-plain">Mở hồ sơ cũ</button>
    </form></details>`}
</section>`;
main.setAttribute('aria-busy','false');
const switchLink = document.querySelector('#account-switch');
switchLink.href = other.href;

initializeLocalization();
function updatePrivacyCopy(value) {
  const locale = privacyLocale(value);
  for (const element of main.querySelectorAll('[data-consent]')) {
    element.textContent = privacyCopy[locale][element.dataset.consent];
    if (element instanceof HTMLAnchorElement) {
      const link = new URL(element.href);
      link.searchParams.set('lang',locale);
      element.href = link.href;
    }
  }
}
updatePrivacyCopy(document.querySelector('#ui-language').value);
document.querySelector('#ui-language').addEventListener('change',(event)=>{
  updatePrivacyCopy(event.target.value);
  destination.searchParams.set('lang',event.target.value);
  other.searchParams.set('lang',event.target.value);
  other.searchParams.set('next',destination.pathname+destination.search+destination.hash);
  switchLink.href = other.href;
});

const themeToggle = document.querySelector('#theme-toggle');
function setTheme(dark) {
  document.documentElement.toggleAttribute('data-dark',dark);
  themeToggle.setAttribute('aria-pressed',String(dark));
}
try { setTheme(localStorage.getItem('cezo-ui-theme') === 'dark'); } catch {}
themeToggle.addEventListener('click',()=>{
  const dark = themeToggle.getAttribute('aria-pressed') !== 'true';
  setTheme(dark);
  try { localStorage.setItem('cezo-ui-theme',dark ? 'dark' : 'light'); } catch {}
});
themeToggle.hidden = false;
fetch('/api/site-appearance').then((response)=>response.ok ? response.json() : null)
  .then((settings)=>{ if (settings) applyAppearance(settings); }).catch(()=>{});

async function request(action,body) {
  const options = body === undefined ? {} : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
  };
  const response = await fetch('/api/account/'+action,options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Yêu cầu chưa thực hiện được.');
  return data;
}

function wire(id,submit) {
  const form = document.querySelector('#'+id);
  form?.addEventListener('submit',async (event)=>{
    event.preventDefault();
    const button = form.querySelector('button');
    const alert = form.querySelector('[role=alert]');
    alert.hidden = true;
    button.disabled = true;
    try { await submit(new FormData(form)); }
    catch (error) { alert.textContent = error.message; alert.hidden = false; }
    finally { button.disabled = false; }
  });
}

wire('account-form',async (fields)=>{
  const username = fields.get('username');
  const password = fields.get('password');
  if (signup && fields.get('confirmation') !== password) throw new Error('Hai mật khẩu chưa khớp.');
  await request(signup ? 'signup' : 'signin',{username,password,...(signup && privacyEnforced ? consentFrom(fields) : {})});
  location.replace(destination.href);
});
wire('recover',async (fields)=>{
  await request('login',{code:fields.get('code')});
  location.replace('/ho-so');
});
function consentFrom(fields) {
  return {version:privacyVersion,locale:document.querySelector('#ui-language').value,
    account:fields.has('account'),age:fields.has('age')};
}
wire('google-entry',async (fields)=>{
  const {authorization} = await request('google/start',signup && privacyEnforced ? {signup:true,...consentFrom(fields)} : {});
  const target = new URL(authorization);
  if (target.origin !== 'https://accounts.google.com' || target.pathname !== '/o/oauth2/v2/auth') {
    throw new Error('Chưa thể đăng nhập Google. Hãy thử lại.');
  }
  try { sessionStorage.setItem(googleReturnKey,destination.pathname+destination.search+destination.hash); } catch {}
  location.assign(target.href);
});

const notice = document.querySelector('#google-notice');
if (Object.hasOwn(googleMessages,googleResult)) {
  notice.textContent = googleMessages[googleResult];
  notice.hidden = false;
}
request('status').then((state)=>{
  if (state.signedIn && state.authMethod !== 'recovery') location.replace(destination.href);
  else document.querySelector('#google-entry').hidden = !state.googleEnabled;
}).catch(()=>{});
