# Hướng dẫn cho agent

## Tổng quan

Đây là ứng dụng web tiếng Việt triển khai trên Vercel: giao diện và logic ghép media nằm trong `index.html`; các API serverless dùng CommonJS nằm trong `api/`. Frontend lấy metadata qua `/api/bilibili` và `/api/tiktok`, tải media qua `/api/proxy`, rồi ghép MP3 vào MP4 bằng FFmpeg WebAssembly trong trình duyệt.

## Quy ước khi thay đổi

- Giữ nguyên cách triển khai hiện tại: không thêm framework, bước build hoặc dependency nếu yêu cầu không cần đến.
- Các function trong `api/` theo mẫu `module.exports = async (req, res) => ...`; giữ định dạng phản hồi JSON và mã trạng thái nhất quán với endpoint hiện có.
- `api/proxy.js` giới hạn hostname nguồn bằng allowlist. Nếu cần hỗ trợ CDN khác, chỉ thêm hostname cần thiết và giữ kiểm tra HTTPS; không mở proxy thành URL tùy ý.
- Không đưa cookie, token hay thông tin nhạy cảm vào mã nguồn. Cookie Bilibili tùy chọn được đọc từ biến môi trường `BILI_COOKIE`.
- Frontend hiện viết trực tiếp trong `index.html`, dùng JavaScript thuần và nhãn/thông báo tiếng Việt. Giữ các luồng tiến trình, lỗi, tải xuống và xem trước hiện có khi sửa giao diện hoặc xử lý media.
- FFmpeg WebAssembly và các API nguồn được tải từ dịch vụ bên ngoài; thay đổi phiên bản hoặc URL có thể ảnh hưởng khả năng tải/ghép media.
- Cập nhật `README.md` khi thay đổi endpoint, cấu hình, cách chạy hoặc tính năng chính.

## Luồng MP3 và tiến trình

- MP3 TikTok được tải ở bước 2; nút Cắt/Hủy cắt nằm ngay trong phần này sau khi audio đã tải.
- Cắt MP3 chỉ tạo bản MP3 giới hạn độ dài dùng cho ghép, không thay endpoint TikTok hay file tải gốc.
- Phần cắt MP3 gồm ô nhập giây bắt đầu và ô nhập giây kết thúc; giây bắt đầu mặc định là `0`, có thể chỉnh trong khoảng hợp lệ.
- Khi cắt phải giữ đúng khoảng từ giây bắt đầu đến giây kết thúc; độ dài bản cắt bằng giây kết thúc trừ giây bắt đầu.
- Khi cắt, chỉ xử lý luồng audio và mã hóa lại thành MP3 để bảo đảm header/codec parameters hợp lệ; không stream-copy toàn bộ input.
- Giây bắt đầu phải lớn hơn hoặc bằng `0`, giây kết thúc phải lớn hơn giây bắt đầu và không vượt quá độ dài MP3 gốc.
- Xem trước MP3 gốc phải phát trong khoảng đã chọn và tự dừng tại giây kết thúc; sau khi cắt, xem trước MP3 đã cắt bắt đầu lại từ `0`.
- Hủy cắt phải khôi phục Blob MP3 gốc, độ dài gốc và trạng thái preview.
- Thanh tiến trình ghép và thanh tiến trình FFmpeg cắt MP3 phải tách biệt: không để tiến trình cắt làm thanh ghép hiển thị phần trăm sai.
- Khi tải hoặc cắt MP3, khóa ô link, nút thao tác và nút ghép để tránh xử lý trùng.
- Hiển thị rõ trạng thái tải/cắt/thành công/lỗi bằng thông báo tiếng Việt.
- Thời lượng MP3 phải nằm trong khoảng 1 giây đến độ dài MP3 gốc; hiển thị lỗi ngay dưới ô nhập.
- Nhãn MP3 gốc/MP3 đã cắt phải luôn phản ánh bản đang được dùng cho ghép.
- Badge bước 1–3 phải chuyển thành ✓ sau khi bước tương ứng hoàn tất.
- Khi chọn thời lượng bằng thanh trượt, hiển thị giá trị giây ngay bằng tooltip/nhãn động.
- Nút Làm lại phải hỏi xác nhận nếu đang có dữ liệu hoặc kết quả đã xử lý.
- Thời lượng ghép lấy độ dài thực của MP3 đang sử dụng: nếu đã cắt thì dùng độ dài bản cắt (`giây kết thúc - giây bắt đầu`), không dùng giây kết thúc làm độ dài ghép.

## Kiểm tra

- Chưa có script build, linter hoặc test được khai báo trong `package.json`.
- Khi sửa frontend, kiểm tra thủ công các luồng Bilibili, TikTok và ghép media trên môi trường Vercel tương thích.
- Khi sửa API, xác minh đầu vào không hợp lệ trả lỗi phù hợp, phản hồi thành công giữ đúng cấu trúc và proxy vẫn từ chối host ngoài allowlist.

## Bắt buộc

- Sau mỗi thay đổi code trong dự án luôn phải cập nhật AGENTS.md lại theo nhưng gì đã thay đổi
