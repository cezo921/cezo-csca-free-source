const appearanceFields = 'display_name AS name,tagline,accent,logo,version';
const invalidText = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
const logoPrefix = 'data:image/png;base64,';

function validLogo(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || value.length > 90_000 || !value.startsWith(logoPrefix)) return false;
  const encoded = value.slice(logoPrefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) return false;
  const head = atob(encoded.slice(0,44));
  if (head.slice(0,16) !== '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') return false;
  const word = (start) => (head.charCodeAt(start) * 0x1000000
    + head.charCodeAt(start+1) * 0x10000 + head.charCodeAt(start+2) * 0x100 + head.charCodeAt(start+3));
  const [width,height] = [word(16),word(20)];
  const tail = atob(encoded.slice(-20));
  return width > 0 && width <= 128 && height > 0 && height <= 128
    && tail.endsWith('\x00\x00\x00\x00IEND\xaeB\x60\x82');
}

export async function siteAppearance(request,db,{json,fail,bodyOf,identify},admin) {
  if (admin) {
    const session = await identify(request,db);
    if (!session?.account) fail(401,'Vui lòng đăng nhập.');
    if (session.role !== 'admin') fail(403,'Tài khoản chưa có quyền quản trị.');
  }
  if (request.method === 'GET') {
    return json(await db.prepare(`SELECT ${appearanceFields} FROM site_appearance WHERE id=1`).first());
  }
  const body = await bodyOf(request,92_000);
  const name = typeof body.name === 'string' && !invalidText.test(body.name) ? body.name.normalize('NFC').trim() : '';
  const tagline = typeof body.tagline === 'string' && !invalidText.test(body.tagline) ? body.tagline.normalize('NFC').trim() : null;
  const {accent,logo,version} = body;
  if (!name || name.length > 28 || tagline === null || tagline.length > 36) fail(400,'Tên hiển thị tối đa 28 ký tự, dòng phụ tối đa 36 ký tự.');
  if (!['forest','ocean','violet'].includes(accent) || !Number.isSafeInteger(version) || version < 1) fail(400,'Cấu hình giao diện không hợp lệ.');
  if (!validLogo(logo)) fail(400,'Ảnh logo không hợp lệ.');
  const updated = await db.prepare(`UPDATE site_appearance SET display_name=?,tagline=?,accent=?,logo=?,version=version+1
    WHERE id=1 AND version=? RETURNING ${appearanceFields}`).bind(name,tagline,accent,logo,version).first();
  if (!updated) fail(409,'Giao diện đã được cập nhật ở phiên khác. Hãy tải lại trang.');
  return json(updated);
}
