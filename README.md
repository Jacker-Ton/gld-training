# SPAI — Khoá AI Agent 5 buổi

Trang giới thiệu, bài test đầu vào và đăng ký khoá AI Agent của **Công ty TNHH Giải Pháp Công Nghệ SPAI**, do JACK TON trực tiếp hướng dẫn.

**Trang chính thức:** https://ai-practical.acgentic.com · Phòng Lab (giáo trình): https://ai-lab.acgentic.com

## Khoá học (chốt 22/12/2026, thay ba gói BB / P2P / 2M)

| | |
|---|---|
| Học phí | Cá nhân 3.500.000đ · Doanh nghiệp 7.300.000đ (tối đa 5 người), chưa gồm VAT |
| Thời lượng | 5 buổi × 120 phút trong một tháng, học viên tự chọn 5 ngày |
| Lượt nhận | Mỗi khung giờ một lượt đăng ký, tối đa hai lượt mỗi ngày |
| Hình thức | Trực tuyến qua Jitsi Meet |
| Khung giờ | 14:00–16:00 và 20:00–22:00, tất cả các ngày trong tuần; sửa ở `DK.AI5.GIO` trong Apps Script |
| Bất khả kháng | Báo học viên trước ít nhất 1 tiếng để đổi khung giờ hoặc chuyển ngày khác trong tuần |

## Trang hoạt động thế nào

- **Bài test** (`/phan-lop/`) cho biết trình độ để giảng viên chuẩn bị bài, không bắt buộc. **Đăng ký** (`/dang-ky/`): chọn người học → chọn 5 ngày và giờ → thông tin → VietQR, tự xác nhận qua SePay.
- Email xác nhận kèm lịch 5 buổi (.ics), link phòng học, nhóm Zalo và **Mã đăng ký** để đăng nhập Phòng Lab.
- Mã lớp: `CN-<SĐT><MMyy>-<ddMMyyyy>` (cá nhân) hoặc `DN-…` (doanh nghiệp), theo ngày đăng ký. Khi học phí về, mã lớp tự vào tab **Nhóm Zalo** và SPAI nhận email nhắc tạo nhóm. Dán link nhóm vào cột B, khách tự nhận email có link.
- Đăng ký chưa thanh toán sau 24 giờ tự huỷ. Giảng viên bận ngày hoặc giờ nào thì ghi vào tab **Ngày bận** của Sheet (để trống giờ là bận cả ngày).
- Đổi lịch của một học viên: trong tab Đăng ký sửa các ô **Buổi** và **Giờ học**, rồi gõ `Đổi lịch` vào ô **Email đã gửi**. Khách nhận email lịch mới, ô tự về `Đã gửi`.
- Học viên gói cũ: dòng đăng ký cũ vẫn đối soát, đăng nhập như trước; không nhận đăng ký mới hay gia hạn gói cũ.

## Đưa bản mới lên chạy thật (đúng thứ tự)

1. Apps Script: dán `apps-script/spai-dao-tao.gs`, lưu, chạy `caiDat` một lần, rồi Triển khai → Quản lý bản triển khai → Chỉnh sửa → Phiên bản mới (link `/exec` giữ nguyên).
2. Phòng Lab: `bash trien-khai.sh chinh` trong repo `ai-lab-nguon`.
3. Trang này: gộp nhánh vào `main`.

Bản thử (máy chủ giả, không nhận tiền): `python3 ban-thu/sinh-ban-thu.py <thư mục xuất>`. Bộ kiểm: `ai-lab-nguon/kiem-thu/kiem-dang-ky.js`.

## Cấu trúc repo

| Tệp | Nội dung |
|---|---|
| `index.html` | Trang giới thiệu khoá học (một tệp, không cần build) |
| `assets/spai-logo.svg` | Logo SPAI (toà tháp) dùng ở đầu trang, chân trang, biểu tượng tab |
| `CNAME` | Tên miền riêng `ai-practical.acgentic.com` cho GitHub Pages |
| `phan-lop/index.html` | Bài test 10 phút: xác định trình độ, gợi ý việc chuẩn bị |
| `dang-ky/index.html` | Đăng ký + thanh toán khoá 5 buổi |
| `apps-script/spai-dao-tao.gs` | Kết quả test, đăng ký, đối soát SePay, email + lịch, tự huỷ 24 giờ, đăng nhập Phòng Lab |
| `ban-thu/` | Sinh bản thử của trang đăng ký |

## Triển khai

Trang chạy bằng **GitHub Pages** từ nhánh `main`. Sửa `index.html`, đẩy lên `main` là trang tự cập nhật sau khoảng 1 phút.

---
© Công ty TNHH Giải Pháp Công Nghệ SPAI
