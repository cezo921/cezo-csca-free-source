const accents = {forest:'Xanh CEZO',ocean:'Xanh dương',violet:'Tím'};
let appliedVersion = 0;

function paintBrand(element,{name,tagline,logo}) {
  const image = element.querySelector('[data-brand-logo]');
  const letter = element.querySelector('[data-brand-letter]');
  element.querySelector('[data-brand-name]').textContent = name;
  element.querySelector('[data-brand-tagline]').textContent = tagline;
  letter.textContent = Array.from(name)[0]?.toLocaleUpperCase() ?? 'C';
  letter.hidden = Boolean(logo);
  image.hidden = !logo;
  if (logo) image.src = logo;
  else image.removeAttribute('src');
}

export function applyAppearance(settings) {
  if (settings.version < appliedVersion) return;
  appliedVersion = settings.version;
  document.documentElement.dataset.accent = settings.accent;
  for (const brand of document.querySelectorAll('[data-site-brand]')) {
    paintBrand(brand,settings);
    if (settings.name !== 'CEZO' || settings.tagline !== 'CSCA FREE') {
      brand.setAttribute('aria-label',[settings.name,settings.tagline].filter(Boolean).join(' '));
    } else {
      brand.setAttribute('aria-label','CEZO CSCA FREE, tổng quan');
    }
  }
  document.querySelector('[data-site-brand-footer]').textContent = [settings.name,settings.tagline].filter(Boolean).join(' ');
  document.querySelector('link[rel=icon]').href = settings.logo || '/favicon.svg';
}

async function readLogo(file) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('Chọn ảnh PNG, JPEG hoặc WebP tối đa 5 MB.');
  }
  let image;
  try {
    image = await createImageBitmap(file);
    const ratio = Math.min(1,128 / Math.max(image.width,image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(image.width * ratio));
    canvas.height = Math.max(1,Math.round(image.height * ratio));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    throw new Error('Không đọc được ảnh logo. Hãy chọn ảnh khác.');
  } finally {
    image?.close();
  }
}

export async function renderAppearanceEditor({main,api,escape,heading,adminNavigation,isCurrent}) {
  const settings = await api('admin/appearance');
  if (!isCurrent()) return;
  let {logo,version} = settings;
  let imageRevision = 0;
  main.innerHTML = heading('Giao diện & logo','Chỉnh tên hiển thị, logo và màu nhấn của website.')
    + adminNavigation('appearance')
    + `<div class="dashboard">
      <form class="panel editor" id="appearance-form">
        <label class="field">Tên hiển thị<input name="name" maxlength="28" value="${escape(settings.name)}" required></label>
        <label class="field">Dòng phụ bên dưới tên<input name="tagline" maxlength="36" value="${escape(settings.tagline)}"></label>
        <label class="field">Màu nhấn<select name="accent">${Object.entries(accents).map(([id,label])=>
          `<option value="${id}"${settings.accent === id ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
        <label class="field">Ảnh logo<input name="logoFile" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="logo-format"></label>
        <p id="logo-format" class="small">PNG, JPEG hoặc WebP, tối đa 5 MB.</p>
        <div class="actions"><button class="button" id="save-appearance">Lưu giao diện</button>
          <button type="button" class="button button-plain" id="clear-logo">Dùng logo mặc định</button></div>
        <p class="notice error" role="alert" hidden></p><p class="small" role="status"></p>
      </form>
      <section class="panel appearance-preview"><h2>Xem trước giao diện</h2>
        <div class="brand">
          <span class="brand-mark" data-brand-letter aria-hidden="true"></span>
          <img class="brand-mark brand-logo" data-brand-logo width="42" height="42" alt="" hidden>
          <span class="brand-copy"><strong><span data-brand-name data-original></span><span class="brand-dot">.</span></strong>
            <small data-brand-tagline data-original></small></span>
        </div>
        <span class="appearance-accent">Màu nhấn</span>
      </section>
    </div>`;
  const form = main.querySelector('#appearance-form');
  const preview = main.querySelector('.appearance-preview');
  const submit = form.querySelector('#save-appearance');
  const revert = form.querySelector('#clear-logo');
  const alert = form.querySelector('[role=alert]');
  const status = form.querySelector('[role=status]');
  const values = () => ({
    name:form.elements.name.value.trim(),tagline:form.elements.tagline.value.trim(),
    accent:form.elements.accent.value,logo,version,
  });
  const updatePreview = () => {
    const draft = values();
    paintBrand(preview,draft);
    preview.dataset.accent = draft.accent;
    revert.disabled = !logo;
  };
  const showError = (error) => {
    alert.textContent = error.message;
    alert.hidden = false;
  };
  form.addEventListener('input',updatePreview);
  form.elements.logoFile.addEventListener('change',async ()=>{
    const file = form.elements.logoFile.files[0];
    if (!file) return;
    const revision = ++imageRevision;
    alert.hidden = true;
    status.textContent = '';
    submit.disabled = true;
    try {
      const next = await readLogo(file);
      if (revision === imageRevision) logo = next;
    } catch (error) {
      if (revision === imageRevision) showError(error);
    } finally {
      if (revision === imageRevision) {
        form.elements.logoFile.value = '';
        submit.disabled = false;
        updatePreview();
      }
    }
  });
  revert.addEventListener('click',()=>{
    imageRevision++;
    logo = '';
    form.elements.logoFile.value = '';
    submit.disabled = false;
    alert.hidden = true;
    updatePreview();
  });
  form.addEventListener('submit',async (event)=>{
    event.preventDefault();
    if (submit.disabled) return;
    const draft = values();
    for (const input of form.elements) input.disabled = true;
    alert.hidden = true;
    status.textContent = '';
    try {
      const saved = await api('admin/appearance',{method:'PUT',body:draft});
      applyAppearance(saved);
      version = saved.version;
      status.textContent = 'Đã lưu giao diện cho toàn bộ website.';
    } catch (error) { showError(error); }
    finally {
      for (const input of form.elements) input.disabled = false;
      updatePreview();
    }
  });
  updatePreview();
}
