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

- Bước 2 chọn nguồn MP3: link TikTok (API `/api/tiktok` + fallback gọi thẳng `https://www.tikwm.com/api/` từ trình duyệt khi server lỗi không phải 400, rồi tải qua `/api/proxy`) hoặc tệp MP3 local (`accept` `.mp3`/`audio/mpeg`). Tệp không phải MP3 bị từ chối. Cắt/tốc độ/ghép dùng chung Blob sau khi đã có audio.
- `api/tiktok.js` đọc `r.text()` rồi `JSON.parse` để trả lỗi `502` rõ HTTP status/body rỗng thay vì `Unexpected end of JSON input`.
- MP3 được tải hoặc chọn ở bước 2; nút Cắt/Hủy cắt nằm ngay trong phần này sau khi audio đã tải.
- Cắt MP3 chỉ tạo bản MP3 giới hạn độ dài dùng cho ghép, không thay endpoint TikTok hay file tải gốc.
- Phần cắt MP3 gồm ô nhập giây bắt đầu và ô nhập giây kết thúc (chấp nhận số giây hoặc `mm:ss`); giây bắt đầu mặc định là `0`, có thể chỉnh trong khoảng hợp lệ.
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
- Thời lượng ghép lấy `S.aDur`. Ghép chỉ `-c:v copy` + AAC 44.1 kHz stereo 192k; không fallback libx264. `genpts`/`avoid_negative_ts`, probe audio 20MB. Tệp local copy ra Blob `audio/mpeg` trước khi nạp.
- Tăng tốc MP3 nhập tay (0.5–2, mặc định 1) trong phần cắt; FFmpeg `atempo` cùng lệnh cắt, encode lại MP3. Ngoài 0.5–2 báo lỗi dưới ô nhập. Hủy cắt khôi phục MP3 gốc 1x; ô tốc độ giữ giá trị đã nhập.

## Giao diện và trạng thái bận

- Nút chính (Lấy video, Lấy mp3, Cắt, Ghép) khi đang xử lý hiển thị nhãn "Đang..." kèm spinner nhỏ qua `withWork(fn, btn, busyText)` + `setBtnBusy`; cơ chế khóa khi bận và các thanh tiến trình giữ nguyên. Nhãn nút Cắt ("Cắt"/"Cắt lại") đổi qua `setCutLabel` để `data-label` không lệch.
- Khi sẵn sàng ghép, khối `mergeSummary` hiện tóm tắt "Video Xs + MP3 Ys (đã cắt a→b, tốc độ s → Zs)" dựa trên `tkCutStart`/`tkCutEnd` đã áp dụng, và cảnh báo khi MP3 dài hơn video mà người dùng bỏ tick lấp đầy; cập nhật trong `refresh()`, gồm cả khi đổi tick.
- Ô giây bắt đầu/kết thúc nhập được cả số giây và `mm:ss` (vd `1:30`) qua `parseTimeStr`; sai cú pháp hiển thị thông báo riêng dưới ô nhập, các quy tắc khoảng hợp lệ (bắt đầu ≥ 0, kết thúc > bắt đầu, ≤ độ dài gốc) giữ nguyên.
- Sau khi ghép xong tự cuộn tới video kết quả bằng `scrollIntoView` (`block: nearest`, dùng `auto` thay `smooth` khi người dùng bật `prefers-reduced-motion`).
- Nguồn MP3 (Link TikTok / Tệp MP3) là segmented control 2 nút pill: radio ẩn `.seg-radio` + label `.seg` (`:checked +` đổi màu); vẫn dùng `tkSrcLink`/`tkSrcFile` và `syncTkSrc` như cũ, khóa khi bận qua `.seg-radio:disabled + .seg`.
- Nút "Làm lại" thứ hai `resetOut` cạnh kết quả ghép gọi chung `doResetAll` với `resetAll` trên header; chỉ hiện khi có `outObj`, khóa khi bận.
- `beforeunload` cảnh báo trước khi rời trang khi `isBusy()`.
- Enter trong ô giây bắt đầu/kết thúc/tốc độ = bấm Cắt (qua `data-enter="cutMP3"`, dùng chung handler `input[data-enter]`).
- `tkName` hiện tên bài MP3 dưới player; ẩn khi chưa có audio, khi reset audio và khi Làm lại.
- `BIG_FILE` (500 MB): video Bilibili tải về lớn hơn ngưỡng sẽ hiện cảnh báo hết bộ nhớ khi ghép, nối dưới tiêu đề trong `biliMsg`.
- Sau khi ghép, `outInfo` hiện "Kết quả ghép: <kích thước> • <X>s": kích thước từ blob hiện ngay khi có kết quả, thời lượng được nối thêm trong `onloadedmetadata` của `outVideo`; ẩn khi bắt đầu ghép lại và khi Làm lại.
- Chọn tệp MP3 là drop-zone kéo thả: input `tkFile` ẩn (`.sr` + `aria-label`) trước label `#tkDrop.dropzone`; chọn qua picker hoặc thả file đều chạy `handleTkFile`; từ chối file không phải MP3 và từ chối khi bận; `#tkFile:disabled + .dropzone` làm mờ drop-zone khi bận, `.over` highlight khi kéo qua.
- Metadata dưới preview: `biliInfo` hiện "Video: X MB • Ys" trong `onloadedmetadata` của video Bilibili; `tkInfo` hiện "MP3: X MB • Ys" khi nạp MP3, đổi thành "(đã cắt)" sau khi cắt và trở lại bản gốc khi hủy cắt; cả hai ẩn khi reset/Làm lại.
- Nút "Tải video đã ghép" (`outDl`) dùng `class="btn primary"`; CSS CTA gộp `button.primary, a.btn.primary`, mobile cho `.actions > .primary` chiếm hết hàng.
- `<head>` có meta description, `og:title`/`og:description` và favicon SVG data-URI (không thêm file tĩnh).
- Nút "Thử lại" `mergeRetry` hiện ngay dưới `mergeMsg` khi ghép lỗi, bấm lại nút Ghép; ẩn khi bắt đầu ghép, khi thành công và khi Làm lại; nằm trong danh sách khóa khi bận.
- Nút "Thử lại" `biliRetry`/`tkRetry` tương tự cho bước 1–2: hiện dưới `biliMsg`/`tkMsg` khi tải video/MP3 qua link lỗi, bấm lại `biliGo`/`tkGo`; ẩn khi bắt đầu tải, khi thành công và khi Làm lại (tệp MP3 local không có retry).
- Empty-state bước 1–2: `biliHint` ("Dán link video Bilibili...") và `tkHint` ("Dán link TikTok hoặc chọn tệp MP3...") hiện khi bước chưa có dữ liệu, ẩn khi đã tải hoặc đang bận; bật/tắt trong `refresh()`.
- Preview media có `aria-label`: "Xem trước video Bilibili", "Nghe trước MP3", "Xem trước video đã ghép".
- Nhập/dán link Bilibili (`#biliUrl`, nút Dán `data-paste="biliUrl"`, `biliGo`, và `api/bilibili.js`) tự lọc lấy URL `bilibili.com`/`b23.tv` từ văn bản chia sẻ (vd `【...】 https://b23.tv/...`) qua `cleanBiliUrl` rồi tải tự động khi bấm Dán.
- Trang tách riêng `batch.html` (link `<a href="/batch.html">` trên header `index.html`, không đụng logic ghép): dán nhiều link Bilibili (toolbar cạnh label có nút `Dán` nối thêm dòng mới qua clipboard và `Xóa link` chỉ xóa ô nhập; tự lọc link qua `extractBiliUrls`, tự xuống dòng khi dán nhiều link cùng 1 dòng hoặc dán nối vào dòng đã có link, bỏ trùng; dùng `splitMultiLinkLines` chạy trực tiếp ở `input` (bỏ qua khi `isComposing`) và `compositionend` để bắt cả dán thủ công trên điện thoại khi không bắn `paste` hoặc `clipboardData.getData` rỗng), gọi `/api/bilibili` tuần tự cách nhau 1.5s để hạn chế 412 và chỉ liệt kê danh sách sẵn sàng kèm `<video controls playsinline preload="none">` xem trước (`poster` dùng `j.cover` đổi `http://` -> `https://` qua `/api/proxy`, `src` trỏ `/api/proxy?u=...`, tự pause video khác khi phát; không tự tải, người dùng bấm nút `Tải` từng dòng hoặc `Tải tất cả (n)` ở thanh summary trên list để gọi tải cách nhau 400ms qua `/api/proxy?u=...&dl=1&name=...`, không giữ Blob trong RAM), có `Xóa tất cả`, `Dừng` và `Thử lại mục lỗi`. `api/proxy.js` đặt thêm `filename*=UTF-8''` cho `Content-Disposition` để giữ tiêu đề gốc khi tải.

## Kiểm tra

- Chưa có script build, linter hoặc test được khai báo trong `package.json`.
- Khi sửa frontend, kiểm tra thủ công các luồng Bilibili, TikTok và ghép media trên môi trường Vercel tương thích.
- Có thể kiểm thử tự động: chạy `node server.js` (localhost:3000, phục index.html + api/ local) và dùng Playwright (`playwright-core`, channel `msedge`/`chrome`) để test UI — đã xác minh 47 assertion gồm drop-zone, segmented control, mm:ss, cắt thật qua FFmpeg CDN và ghép E2E với video Bilibili thật.
- Khi sửa API, xác minh đầu vào không hợp lệ trả lỗi phù hợp, phản hồi thành công giữ đúng cấu trúc và proxy vẫn từ chối host ngoài allowlist.

## Bắt buộc

- Sau mỗi thay đổi code trong dự án luôn phải cập nhật AGENTS.md lại theo những gì đã thay đổi
