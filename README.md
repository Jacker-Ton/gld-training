# SPAI — Khoá thực hành AI Agent (BB · P2P · 2M)

Trang giới thiệu, test xếp lớp và đăng ký khoá thực hành AI Agent của **Công ty TNHH Giải Pháp Công Nghệ SPAI**, do JACK TON trực tiếp hướng dẫn.

🌐 **Trang chính thức:** https://ai-practical.acgentic.com · Phòng Lab (bài giảng 12 buổi): https://ai-lab.acgentic.com

> Từ một trợ lý AI đến một bộ máy agent biết giao việc, chấm điểm và hành động thật.

## Thông tin khoá học

| | |
|---|---|
| Hình thức | Trực tuyến qua Jitsi Meet (trình duyệt hoặc điện thoại, không cần cài phần mềm) |
| Gói | BB · Basic Begin · P2P · Project Practice Pro · 2M · Master Mind — mỗi gói 4 buổi liên tiếp, 21:00 – 22:30 |
| Lịch | 6 lớp mỗi tuần: T2 BB-A · T3 P2P-A · T4 2M-A · T5 BB-B · T6 P2P-B · T7 2M-B |
| Sĩ số | BB 10 · P2P 8 · 2M 6 học viên mỗi lớp |
| Học phí / tháng | BB 2.000.000đ · P2P 3.500.000đ · 2M 5.000.000đ; ưu đãi đến hết 31/12/2026: 1.600.000đ · 3.200.000đ · 4.800.000đ |

## Lộ trình

1. **BB** (buổi 1–4): làm quen Claude/ChatGPT/Gemini, prompt 5 phần, tệp và dữ liệu, trợ lý riêng đầu tiên
2. **P2P** (buổi 5–8): giải phẫu agent, Terminal/Git/Claude Code, API–Webhook–MCP, quy trình tự động chạy thật
3. **2M** (buổi 9–12): bộ máy đa agent, bộ nhớ và RAG, an toàn và người duyệt, vận hành và chi phí

Giá trên trang tự chuyển sang giá tiêu chuẩn sau 31/12/2026.

## Trang hoạt động thế nào

- **Test xếp lớp** (`/phan-lop/`) → gợi ý gói; **đăng ký + thanh toán** (`/dang-ky/`) bằng VietQR động, tự xác nhận qua SePay.
- Email xác nhận kèm lịch 4 buổi, link phòng học, nhóm Zalo của lớp và **Mã đăng ký** để đăng nhập xem bài giảng ở ai-lab.acgentic.com.
- Đăng ký chưa thanh toán sau 24 giờ tự huỷ. Dữ liệu lưu vào Google Sheet qua Google Apps Script.

## Cấu trúc repo

| Tệp | Nội dung |
|---|---|
| `index.html` | Trang giới thiệu 3 gói (HTML + CSS + JS trong một tệp, không cần build) |
| `assets/spai-logo.svg` | Logo SPAI (toà tháp) dùng ở đầu trang, chân trang, biểu tượng tab |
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
© Công ty TNHH Giải Pháp Công Nghệ SPAI
