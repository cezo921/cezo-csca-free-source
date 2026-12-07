import { messages, patterns } from './messages.mjs';

const languages = ['vi','en','zh-Hans'];
const localeKey = 'cezo-ui-language';
let language = 'vi';
const originals = new WeakMap();
const attributeOriginals = new WeakMap();
const attributes = ['aria-label','placeholder','title','alt','content'];
const preserve = '[data-original],script,style,pre,code,noscript';
const dateFormats = {
  en:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),
  'zh-Hans':new Intl.DateTimeFormat('zh-CN',{dateStyle:'long',timeZone:'UTC'}),
};

export function translate(value, locale=language) {
  const index = languages.indexOf(locale)-1;
  if (index < 0 || typeof value !== 'string') return value;
  const key = value.trim().replace(/\s+/g,' ');
  if (!key) return value;
  const options = Object.hasOwn(messages,key) ? messages[key] : undefined;
  if (options) return value.replace(/\S[\s\S]*\S|\S/u,()=>options[index]);
  if (key.startsWith('· ')) return value.replace(key,'· '+translate(key.slice(2),locale));
  if (key.startsWith('Khuôn viên ')) {
    const school = translate(key.slice('Khuôn viên '.length),locale);
    return value.replace(key,locale === 'en' ? school+' campus' : school+'校园');
  }
  for (const [rule,...versions] of patterns) {
    if (rule.test(key)) return value.replace(/\S[\s\S]*\S|\S/u,()=>key.replace(rule,versions[index]));
  }
  if (value.includes(' · ')) return value.split(' · ').map((part)=>translate(part,locale)).join(' · ');
  if (value.includes(' | ')) return value.split(' | ').map((part)=>translate(part,locale)).join(' | ');
  return value;
}

function updateText(node) {
  if (!node.parentElement || node.parentElement.closest(preserve)) return;
  const previous = originals.get(node);
  const original = previous?.output === node.data ? previous.original : node.data;
  const time = node.parentElement.getAttribute('datetime');
  const output = dateFormats[language] && /^\d{4}-\d{2}-\d{2}$/.test(time ?? '')
    ? dateFormats[language].format(Date.parse(time)) : translate(original);
  if (output === node.data && !previous) return;
  if (node.parentElement.matches('option:not([value])')) node.parentElement.value = node.parentElement.text;
  originals.set(node,{ original,output });
  if (output !== node.data) node.data = output;
}

function updateAttributes(element) {
  if (element.closest(preserve)) return;
  const saved = attributeOriginals.get(element) ?? new Map();
  for (const name of attributes) {
    if (name === 'content' && !element.matches('meta[name="description"]')) continue;
    const value = element.getAttribute(name);
    if (value === null) { saved.delete(name); continue; }
    const previous = saved.get(name);
    const original = previous?.output === value ? previous.original : value;
    const output = translate(original);
    if (output === value && !previous) continue;
    saved.set(name,{ original,output });
    if (output !== value) element.setAttribute(name,output);
  }
  if (saved.size) attributeOriginals.set(element,saved);
}

function updateTree(root) {
  if (root.nodeType === Node.TEXT_NODE) return updateText(root);
  if (root.nodeType !== Node.ELEMENT_NODE || root.closest(preserve)) return;
  const walk = document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
    acceptNode(node) { return node.nodeType === Node.ELEMENT_NODE && node.matches(preserve) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; },
  });
  updateAttributes(root);
  for (let node=walk.nextNode(); node; node=walk.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) updateText(node);
    else updateAttributes(node);
  }
}

export function initializeLocalization() {
  const selector = document.querySelector('#ui-language');
  const requested = new URLSearchParams(location.search).get('lang');
  let stored;
  try { stored = localStorage.getItem(localeKey); } catch {}
  const setLanguage = (next) => {
    language = languages.includes(next) ? next : 'vi';
    document.documentElement.lang = language;
    selector.value = language;
    updateTree(document.documentElement);
  };
  setLanguage(languages.includes(requested) ? requested : stored);
  if (languages.includes(requested)) {
    try { localStorage.setItem(localeKey,requested); } catch {}
  }
  selector.addEventListener('change',()=>{
    setLanguage(selector.value);
    try { localStorage.setItem(localeKey,language); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang',language);
      history.replaceState(history.state,'',url);
    }
  });
  const observer = new MutationObserver((records)=>{
    for (const record of records) {
      if (record.type === 'attributes') updateAttributes(record.target);
      else if (record.type === 'characterData') updateText(record.target);
      else for (const node of record.addedNodes) if (node.isConnected) updateTree(node);
    }
  });
  observer.observe(document.documentElement,{ subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes });
}
