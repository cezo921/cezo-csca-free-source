import { privacyCopy, privacyLocale, privacyPath, privacyVersion } from '../public/privacy-policy.mjs';

const pages = {
  '/': ['home','Luyện thi CSCA miễn phí','Luyện thi CSCA với câu hỏi CEZO, bài thi thử, lời giải tiếng Việt và hướng dẫn tuyển sinh từ nguồn chính thức.'],
  '/luyen-thi-csca': ['practice','Luyện tập CSCA theo môn','Ôn Toán, Vật lý, Hóa học và Trung văn chuyên ngành. Chọn chủ đề, độ khó và ngôn ngữ câu hỏi.'],
  '/thi-thu-csca': ['mock','Thi thử CSCA','Làm đề thi thử CSCA có đồng hồ, xem kết quả và ôn lại những câu cần củng cố.'],
  '/giao-trinh-csca': ['library','Giáo trình CSCA','Học Toán, Vật lý, Hóa học, Trung văn Xã hội và Trung văn Khoa học theo bài có ví dụ và phần tự kiểm tra.'],
  '/cam-nang-csca': ['guide','Cẩm nang CSCA','Xem cấu trúc kỳ thi, quy trình đăng ký và cách chuẩn bị cho hình thức thi do đơn vị tổ chức hướng dẫn.'],
  '/lich-thi-csca': ['updates','Lịch thi và thông báo CSCA','Tra ngày thi đã đối chiếu với công bố của ban tổ chức và mở thông báo chính thức để kiểm tra hạn đăng ký.'],
  '/du-hoc-hoc-bong': ['study','Du học Trung Quốc và học bổng','Tra cứu học bổng cử nhân, điều kiện và hạn nộp đã được đối chiếu với thông báo chính thức.'],
  '/nguon-tai-lieu': ['sources','Nguồn tài liệu ôn thi CSCA','Tra cứu đề cương, câu mẫu CSCA, tài liệu mở và thông tin quyền sử dụng.'],
};

const privatePages = {
  '/ho-so':['profile','Hồ sơ học tập','Đăng nhập để xem hồ sơ và tiếp tục học trên các thiết bị.'],
  '/quan-tri':['admin','Cổng quản trị CEZO','Khu vực dành cho quản trị viên CEZO.'],
};

const accountPages = {
  '/dang-nhap':['signin','Đăng nhập','Đăng nhập để truy cập CEZO.'],
  '/dang-ky':['signup','Đăng ký tài khoản','Tạo tài khoản miễn phí để truy cập CEZO.'],
};
export const isAccountPage = (path) => Object.hasOwn(accountPages,path);
export const isSitePage = (path) => path === '/index.html' || Object.hasOwn(pages,path) || Object.hasOwn(privatePages,path);

const escapeHtml = (value) => value.replace(/[&<>"]/g,(character)=>({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;',
})[character]);

function renderPage(template,url,[page,heading,description],path,isPrivate,privacyEnforced) {
  const title = escapeHtml(heading+' | CEZO CSCA FREE');
  const canonical = escapeHtml(new URL(path,url.origin).href);
  const summary = escapeHtml(description);
  const metadata = isPrivate ? ['<meta name="robots" content="noindex">'] : [
    `<link rel="canonical" href="${canonical}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="CEZO CSCA FREE">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${summary}">`,
    `<meta property="og:url" content="${canonical}">`,
  ];
  if (page === 'home') {
    const website = { '@context':'https://schema.org','@type':'WebSite',name:'CEZO CSCA FREE',url:url.origin+'/' };
    metadata.push(`<script type="application/ld+json">${JSON.stringify(website).replace(/</g,'\\u003c')}</script>`);
  }
  const usefulLink = page === 'updates' || page === 'guide'
    ? '<p><a href="https://csca.cn/">Mở cổng CSCA chính thức</a></p>' : '';
  return template.replace(/<title>[^<]*<\/title>/,`<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(">)/,(_match,open,close)=>open+summary+close)
    .replace('</head>',metadata.join('\n')+'\n</head>')
    .replace('data-page="home"',`data-page="${page}"${privacyEnforced ? ' data-privacy-enforced' : ''}`)
    .replace('/app.mjs',isAccountPage(path) ? '/account-entry.mjs' : '/app.mjs')
    .replace('<!-- page-intro -->',`<div class="page-head"><h1>${escapeHtml(heading)}</h1><p class="lead">${summary}</p>${usefulLink}</div>`);
}

function legalPage(request,url,path) {
  const locale = privacyLocale(url.searchParams.get('lang'));
  const copy = privacyCopy[locale];
  const manage = path === privacyPath+'/du-lieu';
  const title = manage ? copy.manage : copy.title;
  const withLanguage = (path) => path+'?lang='+locale;
  const sections = copy.sections.map(([heading,summary])=>`<section><h2>${heading}</h2><p>${summary}</p></section>`).join('');
  const languages = [['vi','Tiếng Việt'],['en','English'],['zh-Hans','简体中文']].map(([key,label])=>{
    const link = new URL(url);
    link.searchParams.set('lang',key);
    return `<a lang="${key}" href="${escapeHtml(link.pathname+link.search)}"${locale === key ? ' aria-current="page"' : ''}>${label}</a>`;
  }).join('');
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
    <title>${title} | CEZO CSCA FREE</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/style.css">
    ${manage ? '<script type="module" src="/privacy-ui.mjs"></script>' : ''}</head>
    <body><main class="main privacy-page" id="main">
      <nav class="privacy-links"><a href="/?lang=${locale}">CEZO CSCA FREE</a>${languages}</nav>
      <header class="page-head"><h1>${title}</h1><p class="lead">${copy.summary}</p></header>
      ${manage ? `<p><a href="${withLanguage(privacyPath)}">${copy.notice}</a></p><div id="privacy-content" aria-live="polite">
        <a href="/dang-nhap?lang=${locale}&amp;next=%2Fquyen-rieng-tu%2Fdu-lieu">${copy.signIn}</a></div>`
        : `<article class="panel privacy-details">${sections}<p dir="ltr">CEZO CSCA FREE · ${privacyVersion}
</p></article>
        <p><a class="button" href="${withLanguage(privacyPath+'/du-lieu')}">${copy.manage}</a></p>`}
    </main></body></html>`;
  return new Response(request.method === 'HEAD' ? null : html,{headers:{
    'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex','Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  }});
}

export async function publicPage(request,assets,url,requireAccount=false,privacyEnforced=false) {
  if (!['GET','HEAD'].includes(request.method)) return assets.fetch(request);
  const path = url.pathname.replace(/\/+$/,'') || '/';
  if ([privacyPath,privacyPath+'/du-lieu'].includes(path)) return legalPage(request,url,path);
  const page = accountPages[path] ?? privatePages[path] ?? pages[path];
  const isPrivate = requireAccount || Object.hasOwn(privatePages,path) || isAccountPage(path);
  const body = (content) => request.method === 'HEAD' ? null : content;
  if (path === '/robots.txt') {
    return new Response(body(`User-agent: *\nDisallow: /api/\nSitemap: ${url.origin}/sitemap.xml\n`),{
      headers:{'Content-Type':'text/plain; charset=utf-8'},
    });
  }
  if (path === '/sitemap.xml') {
    const urls = (requireAccount ? [] : Object.keys(pages)).map((path)=>`<url><loc>${escapeHtml(url.origin+path)}</loc></url>`);
    return new Response(body('<?xml version="1.0" encoding="UTF-8"?>\n'
      + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>'),{
      headers:{'Content-Type':'application/xml; charset=utf-8'},
    });
  }
  if (path === '/index.html' || (page && path !== url.pathname)) {
    return Response.redirect(url.origin+(path === '/index.html' ? '/' : path)+url.search,308);
  }
  if (!page || (!isSitePage(path) && !isAccountPage(path))) return assets.fetch(request);
  const template = await assets.fetch(new Request(new URL('/',url.origin)));
  if (!template.ok) return template;
  const headers = new Headers(template.headers);
  for (const name of ['Content-Length','Content-Encoding','ETag','Last-Modified']) headers.delete(name);
  headers.set('Content-Type','text/html; charset=utf-8');
  if (isPrivate) {
    headers.set('X-Robots-Tag','noindex');
    headers.set('Cache-Control','no-store');
  }
  return new Response(body(renderPage(await template.text(),url,page,path,isPrivate,privacyEnforced)),{headers});
}
