# GLD Training — Thư mời khoá thực hành AI Agent System Action

Trang thư mời và đăng ký khoá **"Thiết lập AI Agent System Action"** của **Golive Dev**, do JACK TON trực tiếp hướng dẫn.

🌐 **Trang chính thức:** https://ai-practical.acgentic.com

> Từ một trợ lý AI đến một bộ máy agent biết giao việc, chấm điểm và hành động thật.

## Thông tin khoá học

| | |
|---|---|
| Hình thức | Trực tuyến qua Jitsi Meet (trình duyệt hoặc điện thoại, không cần cài phần mềm) |
| Thời lượng | 3 buổi, 21:00 – 22:30 |
| Lịch | 2 lịch mỗi tuần: Thứ Hai · Thứ Tư · Thứ Sáu hoặc Thứ Ba · Thứ Năm · Thứ Bảy |
| Sĩ số | Tối đa 10 học viên mỗi buổi |
| Học phí | Buổi 1 miễn phí · Buổi 2 + 3: 400.000đ/khoá |
| Mã khoá | Dạng `K02-10-26` = tuần 02 của tháng 10/2026 |

## Lộ trình

1. **Giải phẫu một AI Agent** (miễn phí)
2. **Dựng bộ máy agent**: tổng chỉ huy + agent chuyên trách, phiếu giao việc chuẩn, kết nối công cụ qua MCP (Drive, Gmail, Sheets)
3. **Thực hành thật** trong môi trường sandbox riêng của từng học viên

## Trang hoạt động thế nào

- **Chọn lịch** trên lịch kiểu Google Calendar: chọn buổi 1, hệ thống tự điền 2 buổi sau cùng tuần; buổi đủ chỗ tự khoá.
- **Đăng ký + thanh toán** bằng mã VietQR động (số tiền và nội dung điền sẵn), có nút mở thẳng app ngân hàng trên điện thoại.
- **Tự xác nhận** khi tiền về: gửi email kèm link phòng học, mã QR nhóm Zalo của khoá và nút thêm buổi học vào Google Calendar.
- Đăng ký chưa thanh toán sau 24 giờ sẽ tự huỷ.
- Dữ liệu đăng ký lưu vào Google Sheet qua Google Apps Script.

## Cấu trúc repo

| Tệp | Nội dung |
|---|---|
| `index.html` | Toàn bộ trang thư mời (HTML + CSS + JS trong một tệp, không cần build) |
| `CNAME` | Tên miền riêng `ai-practical.acgentic.com` cho GitHub Pages |
| `phan-lop/index.html` | Bài test xếp lớp 10 phút: gợi ý gói BB / P2P / 2M, chấm ngay trên máy, không gửi dữ liệu đi |
| `dang-ky/index.html` | Đăng ký + thanh toán gói BB / P2P / 2M (bắt buộc có kết quả test ≤ 30 ngày, VietQR, tự xác nhận qua SePay). Đang ở bản thử: chưa gắn nút trên trang thư mời |
| `apps-script/spai-dao-tao.gs` | Apps Script SPAI (tách khỏi script đăng ký GLD cũ): lưu kết quả test + đăng ký gói, đối soát SePay, email xác nhận + lịch .ics, tự huỷ sau 24 giờ, nhắc học tiếp |

## Bài test xếp lớp (`/phan-lop/`)

<https://ai-practical.acgentic.com/phan-lop/> — 4 phần: kỹ năng máy tính (6 câu), kinh nghiệm AI (8 câu), câu thực hành viết yêu cầu cho AI (chấm sơ bộ tự động 0–4), mục tiêu học. Kết quả gợi ý gói; học viên bấm "Gửi kết quả cho giảng viên" (ghi vào Sheet qua `apps-script/spai-dao-tao.gs`, chỉ hiện khi `CFG.API_URL` có URL) hoặc "Sao chép kết quả" gửi qua Zalo. Ngưỡng điểm và giá gói nằm trong khối `CFG` đầu thẻ `<script>` (ngưỡng 8 / 12 / 18 đã duyệt 07/12/2026).

Phòng Lab đào tạo AI Agent: <https://ai-lab.acgentic.com> (repo riêng, nội dung khoá theo gói, đăng nhập bằng Mã đăng ký).
Phòng Lab cũ `/lab/` đã gỡ ngày 08/12/2026 theo yêu cầu BOSS.

## Triển khai

Trang chạy bằng **GitHub Pages** từ nhánh `main`. Sửa `index.html`, đẩy lên `main` là trang tự cập nhật sau khoảng 1 phút.

---
© Golive Dev — Practical Technology
