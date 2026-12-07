// Keep each version's wording in source history alongside its server-side receipt version.
export const privacyVersion = '2026-12-07.1';
export const privacyPath = '/quyen-rieng-tu';
export const privacyLocales = ['vi','en','zh-Hans'];
export const privacyLocale = (value) => privacyLocales.includes(value) ? value : 'vi';

export const privacyCopy = {
  vi: {
    title:'Quyền riêng tư và dữ liệu cá nhân',
    summary:'Xem CEZO xử lý dữ liệu gì và quản lý lựa chọn của bạn.',
    account:'Tôi đồng ý để CEZO xử lý dữ liệu cần thiết cho tài khoản, đăng nhập và bảo mật.',
    learning:'Tôi đồng ý để CEZO lưu bài làm, kết quả và tiến độ để phục vụ việc học của tôi.',
    age:'Tôi xác nhận đã đủ 16 tuổi để tự mở hoặc xác nhận tài khoản CEZO.',
    notice:'Đọc thông báo quyền riêng tư', manage:'Quản lý dữ liệu của tôi', signIn:'Đăng nhập', back:'Về trang CEZO',
    google:'Nếu tiếp tục bằng Google, Google xác thực tài khoản và gửi mã định danh cùng email đã xác minh cho CEZO.',
    sections:[
      ['Tài khoản và bảo mật','CEZO xử lý tên đăng nhập, tên hiển thị, thông tin xác thực, phiên đăng nhập và dấu vết đồng ý. Khi bạn chọn Google, CEZO nhận mã định danh và email đã xác minh từ Google. Mật khẩu CEZO được lưu dưới dạng giá trị băm có muối. Hệ thống dùng giá trị băm từ địa chỉ IP và tên đăng nhập để giới hạn thử đăng nhập trong ngắn hạn. Cookie thiết yếu giữ phiên đăng nhập và hoàn tất xác thực.'],
      ['Hồ sơ học tập','Khi bạn bật mục đích học tập, CEZO xử lý bài làm, điểm, lịch sử ôn tập, mục đã lưu, kế hoạch học và báo cáo câu hỏi để cung cấp các tính năng tương ứng. Hệ thống đối chiếu câu trả lời với đáp án có sẵn. Điểm thi thử và đối chiếu tiêu chí chỉ dùng để ôn tập. Dữ liệu học sinh và bài làm không được gửi cho Gemini. Thiết bị có thể lưu tùy chọn giao diện và tiến độ đọc.'],
      ['Hạ tầng và dịch vụ bên ngoài','CEZO dùng Cloudflare Workers và D1 để phục vụ website và lưu dữ liệu. Dữ liệu có thể được xử lý hoặc lưu ngoài Việt Nam. Google tham gia khi bạn chọn đăng nhập bằng Google. Nếu mở liên kết ngoài hoặc tải ảnh từ website trường, nhà cung cấp đó có thể nhận địa chỉ IP và thông tin kết nối. Zalo, WeChat, Facebook và các trường vận hành dịch vụ riêng. CEZO không xin đồng ý cho quảng cáo hoặc bán hồ sơ học tập.'],
      ['Lưu giữ và rút lại','CEZO giữ hồ sơ phục vụ tài khoản trong thời gian cung cấp dịch vụ hoặc xử lý yêu cầu còn mở, trừ dữ liệu cần giữ theo căn cứ pháp luật. Phiên tài khoản tối đa 30 ngày. Rút đồng ý cho học tập sẽ khóa các tính năng dùng hồ sơ học tập. Rút đồng ý cho tài khoản sẽ khóa truy cập CEZO, trừ khu vực quản lý dữ liệu và xác thực cần thiết để truy cập khu vực đó. Bạn có thể gửi yêu cầu xóa riêng. Bản khôi phục kỹ thuật còn tồn tại theo thời hạn của nhà cung cấp.'],
      ['Quyền và cách liên hệ','Bạn có thể xem thông tin, yêu cầu cung cấp, chỉnh sửa, xóa, rút đồng ý, hạn chế hoặc phản đối xử lý và yêu cầu biện pháp bảo vệ. CEZO tiếp nhận qua trang Quản lý dữ liệu và đăng phản hồi tại đó. Bạn có quyền khiếu nại, tố cáo, khởi kiện và yêu cầu bồi thường theo luật. Người chưa đủ 16 tuổi chưa thể tự mở tài khoản. Người đại diện hoặc người không đăng nhập được có thể liên hệ đầu mối CEZO. Chỉ gửi mô tả yêu cầu ban đầu, không gửi mật khẩu, mã xác thực hoặc ảnh giấy tờ qua Zalo.'],
    ],
  },
  en: {
    title:'Privacy and personal data',
    summary:'See how CEZO handles personal data and manage your choices.',
    account:'I agree to CEZO processing data needed for my account, sign-in and security.',
    learning:'I agree to CEZO saving my answers, scores and progress to support my learning.',
    age:'I confirm that I am at least 16 years old and may open or confirm a CEZO account myself.',
    notice:'Read the privacy notice', manage:'Manage my data', signIn:'Sign in', back:'Back to CEZO',
    google:'If you continue with Google, Google verifies your account and sends CEZO your account identifier and verified email address.',
    sections:[
      ['Account and security','CEZO processes usernames, display names, authentication information, sign-in sessions and consent records. If you choose Google, CEZO receives your account identifier and verified email address from Google. CEZO passwords are stored as salted hashes. Hashes derived from IP addresses and usernames are used for short-term sign-in rate limiting. Essential cookies maintain your session and complete authentication.'],
      ['Learning record','If you enable learning, CEZO processes answers, scores, review history, saved items, study plans and question reports to provide those features. CEZO grades answers against stored answer keys. Practice scores and comparisons with admissions criteria are for study purposes. CEZO does not send learner records or work to Gemini. Your device may store interface preferences and reading progress.'],
      ['Infrastructure and external services','CEZO uses Cloudflare Workers and D1 to serve the website and store data. Data may be processed or stored outside Vietnam. Google is involved when you choose Google sign-in. If you open an external link or load an image from a university website, that provider may receive your IP address and connection information. Zalo, WeChat, Facebook and universities operate their own services. CEZO does not seek consent for advertising or sell learning records.'],
      ['Retention and withdrawal','CEZO retains records to provide the account or handle open requests, subject to lawful retention requirements. Account sessions last up to 30 days. Withdrawing learning consent blocks features that use your learning record. Withdrawing account consent blocks CEZO access except for data controls and authentication needed to reach them. You can request deletion separately. Technical recovery copies remain for the provider’s retention period.'],
      ['Your rights and how to contact us','You may access information, request a copy, correction or deletion, withdraw consent, restrict or object to processing, and request protective measures. CEZO accepts requests and posts replies through Manage my data. You have the right to complain, report violations, bring legal proceedings and claim compensation in accordance with law. Under-16s cannot open their own accounts. Representatives and people who cannot sign in can contact CEZO. Send only an initial description and never send passwords, verification codes or identity documents via Zalo.'],
    ],
  },
  'zh-Hans': {
    title:'隐私与个人数据',
    summary:'了解 CEZO 如何处理个人数据，并管理您的选择。',
    account:'我同意 CEZO 处理账户、登录和安全保护所需的数据。',
    learning:'我同意 CEZO 保存我的答题记录、成绩和进度，以提供学习功能。',
    age:'我确认已年满 16 周岁，可以自行开设或确认 CEZO 账户。',
    notice:'阅读隐私声明', manage:'管理我的数据', signIn:'登录', back:'返回 CEZO',
    google:'通过 Google 继续时，Google 将验证您的账户，并向 CEZO 提供账户标识符及已验证的电子邮箱地址。',
    sections:[
      ['账户与安全','CEZO 处理用户名、显示名称、身份验证信息、登录会话及同意记录。选择 Google 登录时，CEZO 会从 Google 获取账户标识符及已验证的电子邮箱地址。CEZO 密码以加盐哈希值存储。系统使用根据 IP 地址和用户名生成的哈希值对登录尝试进行短期频率限制。必要的 Cookie 用于维持会话和完成身份验证。'],
      ['学习档案','启用学习功能后，CEZO 处理答题记录、成绩、复习记录、收藏、学习计划和题目反馈，以提供相应功能。系统依据预存答案判分。模拟考试成绩及与招生标准的对照仅供学习参考。CEZO 不向 Gemini 发送学习者档案或答题记录。设备可能保存界面偏好和阅读进度。'],
      ['基础设施与外部服务','CEZO 使用 Cloudflare Workers 和 D1 提供网站服务和存储数据。数据可能在越南境外处理或存储。选择 Google 登录时会使用 Google 服务。访问外部链接或加载学校网站的图片时，相应提供方可能收到您的 IP 地址和连接信息。Zalo、WeChat、Facebook 和各学校独立运营其服务。CEZO 不为广告征求同意，也不出售学习档案。'],
      ['保留与撤回同意','CEZO 在提供账户服务或处理未结请求期间保留相关记录，依法必须保留的数据除外。账户会话最长为 30 天。撤回学习同意后，使用学习档案的功能将停用。撤回账户处理同意后，仅保留数据管理及其必要的身份验证入口。您可另行提出删除请求。技术恢复副本按提供方的保留期限保存。'],
      ['您的权利与联系方式','您可以查阅数据、请求提供副本、更正或删除数据、撤回同意、限制或反对处理，并请求采取保护措施。CEZO 在“管理我的数据”收取请求并发布回复。您有权依法投诉、举报、起诉和请求赔偿。未满 16 周岁者目前无法自行创建账户。法定代理人或无法登录的用户可以联系 CEZO。首次只需描述请求，请勿通过 Zalo 发送密码、验证码或身份证件照片。'],
    ],
  },
};
