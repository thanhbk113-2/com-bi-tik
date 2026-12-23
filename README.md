# Bilibili + TikTok MP3

Ứng dụng web bằng tiếng Việt để lấy video từ Bilibili, lấy âm thanh MP3 từ TikTok, rồi ghép âm thanh vào video ngay trong trình duyệt. Dự án dùng các serverless function của Vercel và không có bước build frontend.

## Tính năng

- Nhận diện link video Bilibili (kể cả link rút gọn `b23.tv`) và tải video MP4; trang riêng `/batch.html` hỗ trợ dán và tải tuần tự nhiều link Bilibili.
- Lấy âm thanh từ link TikTok hoặc chọn tệp MP3 trên máy.
- Xem trước video và âm thanh, cắt khoảng thời gian MP3 (nhập giây hoặc định dạng `mm:ss` như `1:30`) và nhập tốc độ phát (0.5–2) trước khi ghép.
- Ghép MP3 vào video bằng FFmpeg WebAssembly chạy trong trình duyệt; có tùy chọn lặp phần đầu video nếu video ngắn hơn âm thanh.
- Trước khi ghép hiển thị tóm tắt video/MP3 đang dùng và cảnh báo nếu MP3 dài hơn video mà bỏ tùy chọn lấp đầy.
- Hiển thị tiến trình tải và ghép; khi đang xử lý, nút thao tác hiện nhãn "Đang..." kèm vòng xoay, có cảnh báo trước khi rời trang và tự cuộn tới video kết quả khi ghép xong.
- Cảnh báo khi video quá lớn (>500 MB) có thể hết bộ nhớ của trình duyệt; hiển thị tên MP3, tóm tắt trước khi ghép và kích thước/thời lượng của video đã ghép.
- Chọn tệp MP3 bằng khung kéo thả, hiện kích thước/thời lượng của video và MP3 đã tải, nút tải kết quả nổi bật kèm nút Thử lại khi tải hoặc ghép lỗi.

## Cấu trúc dự án

```text
.
├── api/
│   ├── bilibili.js   # Lấy thông tin và URL video từ Bilibili
│   ├── proxy.js      # Proxy/stream media từ các CDN được cho phép
│   └── tiktok.js     # Lấy thông tin và URL âm thanh qua TikWM
├── batch.html        # Trang riêng tải tuần tự nhiều video Bilibili
├── index.html        # Giao diện, logic frontend và FFmpeg WebAssembly
├── package.json      # Metadata dự án và yêu cầu Node.js
└── vercel.json       # Cấu hình khu vực và thời gian chạy function
```

## Chạy và triển khai

Yêu cầu Node.js `26.x`. Dự án được thiết kế để chạy trên Vercel:

1. Cài Vercel CLI nếu máy chưa có: `npm install --global vercel`.
2. Tại thư mục dự án, chạy `vercel dev` để chạy local.
3. Triển khai bằng `vercel` hoặc kết nối repository với Vercel.

Không có lệnh build, bộ kiểm thử hay dependency npm được khai báo trong dự án hiện tại. Frontend tải FFmpeg WebAssembly từ jsDelivr.

## Cấu hình tùy chọn

- `BILI_COOKIE`: cookie khách Bilibili dùng khi API Bilibili yêu cầu xác thực bổ sung. Có thể khai báo trong Vercel Project Settings hoặc tệp `.env` local; không commit giá trị bí mật vào repository. Nếu không khai báo, function sẽ thử lấy cookie khách tự động.

## API

- `GET /api/bilibili?url=<video-url>`: trả về tiêu đề, ảnh bìa, thời lượng và URL proxy video.
- `GET /api/tiktok?url=<video-url>`: trả về tiêu đề, ảnh bìa, thời lượng và URL proxy âm thanh.
- `GET /api/proxy?u=<media-url>`: stream media từ các hostname CDN được allowlist; hỗ trợ HTTP Range để tua video.

TikTok sử dụng API không chính thức của TikWM, có thể bị giới hạn tần suất hoặc thay đổi. Các dịch vụ nguồn và CDN bên ngoài cần truy cập được từ môi trường chạy.

## Lưu ý

Chỉ sử dụng nội dung bạn có quyền truy cập và tải xuống, đồng thời tuân thủ điều khoản của các nền tảng liên quan.
