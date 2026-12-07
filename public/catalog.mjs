export const checked = 'Chưa cập nhật';
export const officialCheckInterval = 48 * 60 * 60_000;
export const subjects = [
  { id: 'math', name: 'Toán học', icon: 'ƒ', color: 'mint', languages: 'Anh / Trung', practice: 'Tiếng Anh', count: 48, minutes: 60, source: 'math', description: 'Tập hợp, hàm số, hình học và xác suất.' },
  { id: 'physics', name: 'Vật lý', icon: '◎', color: 'sky', languages: 'Anh / Trung', practice: 'Tiếng Anh', count: 48, minutes: 60, source: 'physics', description: 'Chuyển động, điện, nhiệt và quang học.' },
  { id: 'chemistry', name: 'Hóa học', icon: '⚗', color: 'sand', languages: 'Anh / Trung', practice: 'Tiếng Anh', count: 48, minutes: 60, source: 'chemistry', description: 'Nguyên tử, phản ứng và tính toán hóa học.' },
  { id: 'humanities', name: 'Trung văn · Xã hội', icon: '文', color: 'rose', languages: 'Trung', practice: 'Tiếng Trung', count: 80, minutes: 90, source: 'chinese', syllabus:'humanitiesSyllabus', description: 'Từ vựng học thuật và đọc hiểu văn bản xã hội.' },
  { id: 'stem', name: 'Trung văn · STEM', icon: '理', color: 'lilac', languages: 'Trung', practice: 'Tiếng Trung', count: 80, minutes: 90, source: 'chinese', syllabus:'stemSyllabus', description: 'Ngôn ngữ dùng trong toán, khoa học và thực nghiệm.' },
];
export const syllabusTopics = [
  ['Toán học', 'Tập hợp và bất phương trình, hàm số và đạo hàm, hình học và đại số, xác suất và thống kê.'],
  ['Vật lý', 'Cơ học, điện từ, nhiệt học, quang học và kiến thức mở đầu về vật lý hiện đại.'],
  ['Hóa học', 'Khái niệm và tính toán, tính chất và phản ứng, lý thuyết hóa học, thí nghiệm và ứng dụng.'],
  ['Trung văn · Xã hội', 'Đọc ngôn ngữ chuyên ngành qua chủ đề văn học, giáo dục, lịch sử, luật, xã hội và nghệ thuật.'],
  ['Trung văn · Khoa học', 'Đọc công thức, thuật ngữ khoa học và tin học, mô tả thí nghiệm, biểu đồ và văn bản học thuật.'],
];
const syllabus = (name) => 'https://csca.cn/files/CSCA%20' + name + '%20Examination%20Syllabus-2025.pdf';
const chineseSyllabus = (name) => 'https://csca.cn/files/' + encodeURIComponent('CSCA考试大纲-'+name+'-2025版.pdf');
const ncsa = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
export const sources = {
  exam: { group: 'Kỳ thi', name: 'CSCA · Giới thiệu kỳ thi', url: 'https://csca.cn/about/examintro', use: 'Tham chiếu cấu trúc, ngôn ngữ và thời lượng chính thức.', rights: 'Thông tin tóm lược, liên kết tới nguồn.' },
  schedule: { group: 'Kỳ thi', name: 'CSCA · Lịch kỳ thi', url: 'https://csca.cn/', use: 'Đối chiếu ngày thi tháng 12/2026 đến tháng 6/2027. Xem thông báo mới trên cổng chính thức.', rights: 'Ngày thi công bố và liên kết tới nguồn.' },
  examNotice: { group: 'Kỳ thi', name: 'CSCA · Thông báo lịch thi 2026–2027', url: 'https://csca.cn/articles/notice', use: 'Thông báo gốc, hình lịch thi theo môn và hướng dẫn kiểm tra thay đổi theo đợt.', rights: 'Liên kết tới đơn vị tổ chức kỳ thi.' },
  announcements: { group: 'Kỳ thi', name: 'CSCA · Thông báo công khai', url: 'https://csca.cn/home', use: 'Xem trạng thái đăng ký và thông báo công khai của đơn vị tổ chức kỳ thi trên trang chủ.', rights: 'Liên kết tới nguồn.' },
  candidateLogin: { group: 'Kỳ thi', name: 'CSCA · Tài khoản thí sinh', url: 'https://csca.cn/login', use: 'Đăng nhập để xem thông tin hồ sơ, giấy báo thi và đăng ký.', rights: 'Liên kết tới nguồn.' },
  ustbNotice: { group: 'Kỳ thi', name: 'ĐH Khoa học và Công nghệ Bắc Kinh · Bảng CSCA', url: 'https://isc.ustb.edu.cn/tz/819b0d0625ce4eee9efec8afe175d477.htm', use: 'Nguồn đối chiếu lịch đăng ký công bố bởi trường. Ưu tiên thông báo mới nhất của CSCA khi các nguồn khác nhau.', rights: 'Liên kết tới cổng tuyển sinh chính thức.' },
  ustbNotices: { group: 'Kỳ thi', name: 'ĐH Khoa học và Công nghệ Bắc Kinh · Thông báo tuyển sinh', url: 'https://isc.ustb.edu.cn/tz/index.htm', use: 'Mục thông báo công khai được CEZO theo dõi để tìm bài liên quan đến CSCA.', rights: 'Liên kết tới cổng tuyển sinh chính thức.' },
  bnuNotice: { group: 'Kỳ thi', name: 'ĐH Sư phạm Bắc Kinh · Thông báo lịch CSCA', url: 'https://admission-is.bnu.edu.cn/english/noticennouncement/caebb3ad752b4e759d0f3cbe9e4de8b0.html', use: 'Nguồn đối chiếu bằng tiếng Anh, thời điểm thi và hình thức thi.', rights: 'Liên kết tới cổng tuyển sinh chính thức.' },
  registration: { group: 'Kỳ thi', name: 'CSCA · Quy trình đăng ký', url: 'https://csca.cn/about/registprocess', use: 'Xem hướng dẫn đăng ký, giấy tờ và hình thức thi.', rights: 'Thông tin tóm lược, liên kết tới nguồn.' },
  handbook: { group: 'Kỳ thi', name: 'CSCA · Sổ tay thi tại nhà, tháng 9/2026', url: 'https://csca.cn/files/CSCA%20Home-based%20Handbook%20for%20Test%20Takers%20%28September%202026%20Edition%29.pdf', use: 'Xem thiết bị, môi trường, kiểm tra hệ thống và lịch thi thử kỹ thuật theo thông báo.', rights: 'Tài liệu giới hạn sử dụng. Liên kết PDF chính thức.' },
  math: { group: 'Kỳ thi', name: 'CSCA · Đề cương Toán 2025', url: syllabus('Mathematics'), use: 'Đối chiếu các chủ đề của câu Toán.', rights: 'Tài liệu CSC có điều khoản hạn chế sao chép và phát hành.' },
  physics: { group: 'Kỳ thi', name: 'CSCA · Đề cương Vật lý 2025', url: syllabus('Physics'), use: 'Đối chiếu các chủ đề của câu Vật lý.', rights: 'Tài liệu CSC có điều khoản hạn chế sao chép và phát hành.' },
  chemistry: { group: 'Kỳ thi', name: 'CSCA · Đề cương Hóa học 2025', url: syllabus('Chemistry'), use: 'Đối chiếu các chủ đề của câu Hóa học.', rights: 'Tài liệu CSC có điều khoản hạn chế sao chép và phát hành.' },
  mathSample: { group:'Kỳ thi', name:'CSCA · Câu mẫu Toán', url:'https://csca.cn/files/CSCA_%E6%95%B0%E5%AD%A6%E6%A0%B7%E9%A2%98_Mathematics%20Sample.pdf', use:'Xem dạng câu về hàm ngược, bất phương trình và đường conic.', rights:'Tài liệu CSC. Liên kết PDF gốc.' },
  physicsSample: { group:'Kỳ thi', name:'CSCA · Câu mẫu Vật lý', url:'https://csca.cn/files/CSCA_%E7%89%A9%E7%90%86%E6%A0%B7%E9%A2%98_Physics%20Sample.pdf', use:'Xem dạng câu về chuyển động tròn, đồ thị và cảm ứng điện từ.', rights:'Tài liệu CSC. Liên kết PDF gốc.' },
  chemistrySample: { group:'Kỳ thi', name:'CSCA · Câu mẫu Hóa học', url:'https://csca.cn/files/CSCA_%E5%8C%96%E5%AD%A6%E6%A0%B7%E9%A2%98_Chemistry%20Sample.pdf', use:'Xem dạng câu về dung dịch, phản ứng ion, cấu tạo chất và đọc số liệu thí nghiệm.', rights:'Tài liệu CSC. Liên kết PDF gốc.' },
  chinese: { group: 'Kỳ thi', name: 'CSCA · Cổng tài liệu ôn thi', url: 'https://csca.cn/about/testprep', use: 'Tra đề cương và câu mẫu do ban tổ chức đăng. Mục Trung văn chuyên ngành chưa cung cấp câu mẫu tại thời điểm kiểm tra.', rights: 'Liên kết tới nguồn.' },
  humanitiesSyllabus: { group:'Kỳ thi', name:'CSCA · Đề cương Trung văn Xã hội 2025', url:chineseSyllabus('文科中文'), use:'Phạm vi chủ đề và sáu dạng câu của Trung văn Xã hội. Bản tiếng Trung.', rights:'Tài liệu CSC có điều khoản hạn chế xuất bản và sử dụng thương mại.' },
  stemSyllabus: { group:'Kỳ thi', name:'CSCA · Đề cương Trung văn Khoa học 2025', url:chineseSyllabus('理科中文'), use:'Phạm vi chủ đề và sáu dạng câu của Trung văn Khoa học. Bản tiếng Trung.', rights:'Tài liệu CSC có điều khoản hạn chế xuất bản và sử dụng thương mại.' },
  chineseVocabulary: { group:'Kỳ thi', name:'CSCA · Từ vựng và ngữ pháp Trung văn cơ bản', url:'https://csca.cn/files/%E5%9F%BA%E7%A1%80%E4%B8%AD%E6%96%87%E8%AF%8D%E6%B1%87%E8%A1%A8.pdf', use:'Tài liệu bổ trợ để tra từ, phiên âm và ngữ pháp khi học Trung văn.', rights:'Tài liệu CSC có giới hạn xuất bản và sử dụng thương mại. Liên kết PDF gốc.' },
  shanghai: { group: 'Kỳ thi', name: 'Chính quyền Thượng Hải · Hướng dẫn ôn CSCA', url: 'https://english.shanghai.gov.cn/en-FAQs-StudyinShanghai/20260107/32663f024608488391ef105048656e8f.html', use: 'Hướng dẫn chọn môn và chuẩn bị tài liệu.', rights: 'Thông tin tóm lược, liên kết tới nguồn.' },
  campus: { group: 'Du học', name: 'Campus China · Cổng thông tin CSC', url: 'https://campuschina.org/', use: 'Cổng tra cứu thông tin du học và học bổng. Nội dung trang chủ chưa xác minh được trong lần kiểm tra.', rights: 'Liên kết tới nguồn.' },
  universities: { group: 'Du học', name: 'Campus China · Danh sách trường tiếp nhận', url: 'https://campuschina.org/Upload/file/20240408/20240408111834_0971.pdf', use: 'Nguồn danh mục trường chọn lọc. Không dùng để xác định điều kiện tuyển sinh hiện hành.', rights: 'Tên trường và địa phương, kèm liên kết tài liệu gốc.' },
  campusGuide: { group: 'Du học', name: 'Campus China · Hướng dẫn hệ thống nộp hồ sơ', url: 'https://campuschina.org/Upload/file/20240408/20240408111909_5912.pdf#page=3', use: 'Tài liệu hướng dẫn thao tác cho chương trình trong PDF.', rights: 'Liên kết tới nguồn.' },
  scholarship: { group: 'Du học', name: 'Chính quyền Thượng Hải · Học bổng Chính phủ Trung Quốc', url: 'https://english.shanghai.gov.cn/en-Individuals-HigherEducation-Scholarships/20260813/305c553a1e5946929d81b3715bff50e0.html', use: 'Tham khảo nhóm học bổng, hồ sơ và yêu cầu CSCA cho bậc cử nhân.', rights: 'Thông tin tóm lược, liên kết tới nguồn.' },
  algebraBook: { group: 'Tài liệu mở', name: 'OpenStax · College Algebra 2e', url: 'https://openstax.org/books/college-algebra-2e/pages/preface', use: 'Đọc thêm về đại số và hàm số.', rights: 'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license: ncsa },
  physicsBook: { group: 'Tài liệu mở', name: 'OpenStax · College Physics 2e', url: 'https://openstax.org/books/college-physics-2e/pages/preface', use: 'Đọc thêm về cơ học, nhiệt, điện và quang học.', rights: 'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license: ncsa },
  chemistryBook: { group: 'Tài liệu mở', name: 'OpenStax · Chemistry 2e', url: 'https://openstax.org/books/chemistry-2e/pages/preface', use: 'Đọc thêm về cấu tạo chất, dung dịch và phản ứng.', rights: 'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license: ncsa },
  functions: { group:'Tài liệu mở', name:'OpenStax · Hàm số', url:'https://openstax.org/books/college-algebra-2e/pages/3-introduction-to-functions', use:'Chương hàm số trong College Algebra 2e.', rights:'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license:ncsa },
  circularMotion: { group:'Tài liệu mở', name:'OpenStax · Chuyển động tròn', url:'https://openstax.org/books/college-physics-2e/pages/6-introduction-to-uniform-circular-motion-and-gravitation', use:'Chương chuyển động tròn đều và hấp dẫn trong College Physics 2e.', rights:'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license:ncsa },
  solutions: { group:'Tài liệu mở', name:'OpenStax · Dung dịch và nồng độ', url:'https://openstax.org/books/chemistry-2e/pages/3-introduction', use:'Chương thành phần dung dịch trong Chemistry 2e.', rights:'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license:ncsa },
  precalculus: { group:'Tài liệu mở', name:'OpenStax · Precalculus 2e', url:'https://openstax.org/books/precalculus-2e/pages/preface', use:'Tra hàm số, lượng giác, vectơ và hình học giải tích.', rights:'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license:ncsa },
  calculus: { group:'Tài liệu mở', name:'OpenStax · Calculus Volume 1', url:'https://openstax.org/books/calculus-volume-1/pages/preface', use:'Đọc phần đạo hàm và ứng dụng tốc độ biến thiên.', rights:'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license:ncsa },
  statistics: { group:'Tài liệu mở', name:'OpenStax · Introductory Statistics 2e', url:'https://openstax.org/books/introductory-statistics-2e/pages/preface', use:'Đọc phần xác suất, thống kê mô tả và phân phối chuẩn.', rights:'CC BY-NC-SA 4.0 · Liên kết đọc thêm', license:ncsa },
};
// CEZO uses these groups to keep a mock from omitting a syllabus module.
// The organizer's syllabus does not specify this sampling allocation.
export const mockModules = {
  math: [
    ['Tập hợp','Bất phương trình'],
    ['Hàm số','Hàm ngược','Hàm số bậc hai','Logarit','Lượng giác','Cấp số','Đạo hàm'],
    ['Hình học tọa độ','Đường conic','Vectơ','Số phức','Hình học không gian'],
    ['Tổ hợp','Xác suất','Thống kê','Phân phối chuẩn'],
  ],
  physics: [
    ['Động học','Định luật Newton','Động lượng','Công và năng lượng','Chuyển động tròn','Hấp dẫn','Dao động','Sóng cơ','Đổi đơn vị'],
    ['Tĩnh điện','Mạch điện','Từ trường','Cảm ứng điện từ'],
    ['Nhiệt học','Áp suất'],
    ['Quang học','Giao thoa'],
    ['Quang điện','Vật lý hạt nhân'],
  ],
  chemistry: [
    ['Công thức hóa học','Dung dịch','Hỗn hợp','Khí lý tưởng','Lượng chất','Nồng độ phần trăm','Pha loãng','Tỉ lượng','Độ tan'],
    ['Axit và bazơ','Hữu cơ','Oxi hóa – khử','Phản ứng ion'],
    ['Cân bằng hóa học','Cấu tạo nguyên tử','Liên kết hóa học','Tốc độ phản ứng','Bảng tuần hoàn','Sự điện li'],
    ['Tách chất','Đo và đọc số liệu thí nghiệm'],
  ],
};
export const mockModuleFloor = 3;
export const mockChineseFormats = [
  ['Nhận diện chữ Hán'], ['Chọn từ điền chỗ trống'], ['Phân biệt từ gần nghĩa'],
  ['Chọn cụm từ hoàn chỉnh đoạn'], ['Hoàn chỉnh câu'], ['Đọc hiểu','Đọc hiểu khoa học'],
];
export const examSessions = [];
export const examScheduleReviewed = '';

const morningSessions = new Set();
const beijingSlots = {
  morning:[['08:00','09:30'],['11:00','12:00'],['08:00','09:00'],['10:30','11:30']],
  afternoon:[['14:00','15:30'],['17:00','18:00'],['14:00','15:00'],['16:30','17:30']],
};
const vietnamClock = new Intl.DateTimeFormat('en-GB',{
  hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Ho_Chi_Minh',
});

export function examTimeSlots(first,last) {
  if (!examSessions.some(([start,end])=>start === first && end === last)) return [];
  const periods = beijingSlots[morningSessions.has(first) ? 'morning' : 'afternoon'];
  const subjects = ['Trung văn chuyên ngành','Toán học','Vật lý','Hóa học'];
  return periods.map(([start,end],index)=>{
    const day = index < 2 ? first : last;
    const local = (time) => vietnamClock.format(new Date(day+'T'+time+':00+08:00'));
    return {day,subject:subjects[index],beijing:start+'–'+end,vietnam:local(start)+'–'+local(end)};
  });
}
export const universities = [];
