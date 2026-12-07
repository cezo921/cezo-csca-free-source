# CEZO CSCA FREE

Mã nguồn phần mềm luyện thi. Bản này khởi động với một cơ sở dữ liệu trống. Kho chứa giao diện, logic đăng nhập, chấm bài, quản trị và cấu trúc bảng. Các kênh liên hệ và nguồn dữ liệu của từng đơn vị triển khai được cấu hình riêng.

## Chạy cục bộ

Cài Node.js 22.13 trở lên, rồi chạy `npm test` và `npm run dev`. Mở [trang cục bộ](http://127.0.0.1:8787). Tệp SQLite được tạo trong thư mục bị Git bỏ qua. Lưu dữ liệu và câu hỏi do bạn có quyền sử dụng qua ứng dụng quản trị của bản triển khai.

## Triển khai

Dùng `wrangler.example.toml` để tạo cấu hình riêng. Cấp một cơ sở dữ liệu D1 mới, chạy các migration cấu trúc và thiết lập thông tin xác thực qua cơ chế quản lý bí mật của Cloudflare. Để sử dụng Google OAuth, cung cấp mã ứng dụng, đường dẫn phản hồi và bí mật dành riêng cho bản triển khai của bạn.

Đăng ký tài khoản quản trị trên hệ thống, rồi cấp vai trò `admin` cho tài khoản đã xác minh bằng công cụ quản trị D1. Cấu hình đơn vị vận hành, hộp thư quyền riêng tư và nguồn nội dung trước khi mở dịch vụ cho người dùng. Tài nguyên hoặc thương hiệu mà bên thứ ba sở hữu tuân theo các điều khoản của bên đó.

## Giấy phép

[MIT](LICENSE) áp dụng cho mã nguồn và tài liệu phần mềm trong kho này. Tên và nhãn hiệu được bảo lưu theo quyền của bên sở hữu.
