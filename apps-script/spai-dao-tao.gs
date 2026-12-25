/**
 * SPAI — Đào tạo AI Agent: (1) lưu kết quả Bài test xếp lớp (https://ai-practical.acgentic.com/phan-lop/)
 *        (2) đăng ký + thanh toán khoá AI Agent 5 buổi (https://ai-practical.acgentic.com/dang-ky/) — phần 2.
 *
 * NÂNG CẤP 22/12/2026 (khoá 5 buổi thay ba gói BB / P2P / 2M): dán mã mới → chạy caiDat() MỘT lần (tự thêm cột "Buổi 5",
 * "Số người", "Giờ học", tab "Ngày bận", bỏ lịch nhắc học tiếp) → Triển khai → Quản lý bản triển khai → Chỉnh sửa → Phiên bản mới.
 * Đường link /exec giữ nguyên. Dòng đăng ký cũ không bị sửa.
 *
 * Dự án Apps Script RIÊNG, tách hẳn khỏi script đăng ký / thanh toán GLD Training
 * (không đọc, không ghi Sheet đăng ký) để không ảnh hưởng luồng thu tiền.
 *
 * Cài một lần:
 *   1. Chạy hàm caiDat()  → tự tạo Sheet "SPAI – Kết quả test xếp lớp" trong Drive, in đường link ra Nhật ký.
 *   2. Triển khai → Ứng dụng web (Thực thi: Tôi · Ai có quyền truy cập: Bất kỳ ai) → lấy URL /exec
 *      dán vào CFG.API_URL trong phan-lop/index.html.
 *
 * Trang web gửi: POST (text/plain) JSON {action:'test', ten, lienhe, goi, p1:{0..5}, p2:{0..7}, dt, prompt, p3:{...}, muctieu, website}
 * Trả về: {ok:true, ma:'T…'} hoặc {ok:false, error:'…'}
 * ID của Sheet cất trong Script Properties (không nằm trong mã, vì mã này để công khai trên GitHub).
 */

const TEN_SHEET = 'SPAI – Kết quả test xếp lớp';
const TAB = 'Kết quả';
const TZ = 'Asia/Ho_Chi_Minh';
const COT = ['Thời điểm (VN)', 'Mã', 'Họ tên', 'SĐT / Zalo', 'Gói gợi ý', 'Tổng /32',
  'Máy tính /12', 'AI /16', 'Thực hành sơ bộ /4', 'Thực hành GV chấm /4', 'Lớp GV xếp (A/B)',
  'Học cho', 'Việc thật', 'Phối hợp', 'Đi học', 'Thiết bị', 'Mục tiêu 1 tháng', 'Câu thực hành',
  'Chi tiết Phần 1', 'Chi tiết Phần 2', 'Ghi chú'];
const P3 = {
  choai: ['Bản thân', 'Công việc cá nhân / hộ kinh doanh', 'Một bộ phận trong DN', 'Nhiều bộ phận / cả DN'],
  viec: ['Chưa', 'Có ý tưởng', 'Có việc cụ thể, có dữ liệu'],
  phoihop: ['1', '2–3', 'Trên 3'],
  dihoc: ['Một mình', 'Nhóm 2–5 người cùng đơn vị', 'Muốn kèm 1-1'],
  thietbi: ['Chỉ điện thoại', 'Laptop Windows', 'MacBook']
};
const TRINH_DO = ['Mới bắt đầu', 'Đã quen dùng AI', 'Đã tự động hoá'];
const GOI = ['BB', 'P2P', '2M'].concat(TRINH_DO);        // bài test bản mới gửi trình độ; bản cũ (còn mở trên máy khách) gửi tên gói

function caiDat() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID'), ss;
  if (id) { ss = SpreadsheetApp.openById(id); }
  else { ss = SpreadsheetApp.create(TEN_SHEET); props.setProperty('SHEET_ID', ss.getId()); }
  tab_(ss);
  caiDatDangKy_(ss);
  Logger.log('XONG. Sheet kết quả: ' + ss.getUrl());
  return ss.getUrl();
}

function tab_(ss) {
  let sh = ss.getSheetByName(TAB);
  if (!sh) {
    sh = ss.getSheets()[0];
    sh.setName(TAB);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(COT);
    sh.getRange(1, 1, 1, COT.length).setFontWeight('bold').setBackground('#17121F').setFontColor('#E6CC8F');
    sh.setFrozenRows(1);
  }
  return sh;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action) { try { return json_(dangKyGet_(p)); } catch (x) { return json_({ ok: false, error: 'Máy chủ lỗi: ' + x.message }); } }
  return json_({ ok: true, dichVu: 'SPAI test xếp lớp + đăng ký khoá 5 buổi' });
}

function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json_({ ok: false, error: 'Dữ liệu không đọc được' }); }
  if (d.website) return json_({ ok: true, ma: '' });              // bẫy bot: ô ẩn có chữ → bỏ qua, không ghi
  if (d.action === 'lab_dangnhap') { try { return json_(labDangNhap_(d)); } catch (x) { return json_({ ok: false, error: 'Máy chủ lỗi: ' + x.message }); } }
  if (d.action && d.action !== 'test') { try { return json_(dangKyPost_(d)); } catch (x) { return json_({ ok: false, error: 'Máy chủ lỗi: ' + x.message }); } }
  const kiem = kiemTra_(d);
  if (kiem.loi) return json_({ ok: false, error: kiem.loi });
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) return json_({ ok: false, error: 'Máy chủ chưa cài đặt (chưa chạy caiDat)' });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = tab_(SpreadsheetApp.openById(id));
    const ma = 'T' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
    const v = kiem.v;
    sh.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), ma, v.ten, '', v.goi,
      v.d1 + v.d2 + v.dt, v.d1, v.d2, v.dt, '', '',
      P3.choai[v.p3.choai], P3.viec[v.p3.viec], P3.phoihop[v.p3.phoihop], P3.dihoc[v.p3.dihoc], P3.thietbi[v.p3.thietbi],
      v.muctieu, v.prompt, v.p1.join(' '), v.p2.join(' '), '']);
    const r = sh.getLastRow();
    if (v.lienhe) sh.getRange(r, 4).setNumberFormat('@').setValue(v.lienhe);   // định dạng chữ trước khi ghi → giữ số 0 đầu SĐT
    return json_({ ok: true, ma: ma });
  } finally { lock.releaseLock(); }
}

/* Kiểm và làm sạch dữ liệu. Điểm Phần 1 / Phần 2 tính lại ở máy chủ từ từng câu, không tin số trang web gửi. */
function kiemTra_(d) {
  const chu = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim().slice(0, n);
  const chongCongThuc = s => /^[=+\-@]/.test(s) ? "'" + s : s;   // chặn chèn công thức vào Sheet
  const cau = (o, n) => { const a = []; for (let i = 0; i < n; i++) { const x = Number(o && o[i]); if (!(x === 0 || x === 1 || x === 2)) return null; a.push(x); } return a; };
  if (d.action !== 'test') return { loi: 'Sai hành động' };
  const p1 = cau(d.p1, 6), p2 = cau(d.p2, 8);
  if (!p1 || !p2) return { loi: 'Thiếu câu trả lời Phần 1 / Phần 2' };
  const p3 = {};
  for (const k in P3) { const x = Number(d.p3 && d.p3[k]); if (!(x >= 0 && x < P3[k].length && x % 1 === 0)) return { loi: 'Thiếu câu trả lời phần Mục tiêu' }; p3[k] = x; }
  if (GOI.indexOf(d.goi) < 0) return { loi: 'Gói không hợp lệ' };
  const dt = Number(d.dt);
  if (!(dt >= 0 && dt <= 4 && dt % 1 === 0)) return { loi: 'Điểm thực hành không hợp lệ' };
  const prompt = chu(d.prompt, 3000);
  if (prompt.length < 10) return { loi: 'Thiếu câu thực hành' };
  let lienhe = String(d.lienhe || '').replace(/\D/g, '').slice(0, 15);   // chỉ giữ chữ số
  if (/^84\d{9,10}$/.test(lienhe)) lienhe = '0' + lienhe.slice(2);
  if (lienhe && !/^0\d{9,10}$/.test(lienhe)) return { loi: 'Số điện thoại không đúng' };
  return { v: {
    ten: chongCongThuc(chu(d.ten, 80)), lienhe: lienhe, goi: d.goi,
    p1: p1, p2: p2, d1: p1.reduce((a, b) => a + b, 0), d2: p2.reduce((a, b) => a + b, 0), dt: dt,
    p3: p3, muctieu: chongCongThuc(chu(d.muctieu, 300)), prompt: chongCongThuc(prompt)
  } };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* =====================================================================================================
 * PHẦN 2 — ĐĂNG KÝ + THANH TOÁN KHOÁ AI AGENT 5 BUỔI (gói AI5)
 * Chốt 22/12/2026: bỏ ba gói BB / P2P / 2M, chỉ còn một khoá:
 *  - Cá nhân 3.500.000đ · Doanh nghiệp 7.300.000đ (tối đa 5 người). Giá CHƯA gồm VAT.
 *  - 5 buổi × 120 phút, học online Jitsi Meet. Lịch chốt 25/12/2026:
 *    + CÁ NHÂN học lớp ghép tối đa 10 người cùng trình độ, một khung cố định mỗi tuần (14:00–16:00 hoặc 20:00–22:00), 5 tuần.
 *      Học viên chọn các khung mình trống; học phí về thì máy tự xếp lớp (xem xepLop_).
 *    + DOANH NGHIỆP học riêng, tự chọn 5 ngày và giờ riêng trong một tháng.
 *    + Mỗi ngày dạy tối đa hai buổi (DK.AI5.MOI_NGAY), tính cả lớp ghép lẫn doanh nghiệp, không trùng giờ.
 *  - Bất khả kháng: báo học viên trước ít nhất 1 tiếng để đổi khung giờ hoặc chuyển ngày khác trong tuần (xem doiLich_).
 *  - Mã lớp CN-<MMyy><số thứ tự>-<ngày buổi 1 ddMMyyyy>, doanh nghiệp là DN-… (xem maLop_). Lớp mới tự vào tab "Nhóm Zalo";
 *    dán link nhóm vào cột B là cả lớp nhận email có link.
 *  - Bài test KHÔNG bắt buộc. Không làm thì tính là "Mới bắt đầu".
 *  - Học viên gói cũ học hết quyền lợi đã mua: dòng cũ vẫn đối soát, gửi xác nhận, đăng nhập Phòng Lab như trước;
 *    không nhận đăng ký mới và không gia hạn gói cũ.
 *  - Bất khả kháng: báo học viên trước ít nhất 1 tiếng để đổi khung giờ hoặc chuyển ngày khác trong tuần (xem doiLich_).
 * Giữ từ chính sách duyệt 07/12/2026: tiền vào tài khoản trong DK.BANKS, tự đối soát SePay; chỉ đăng ký "Đã CK" mới giữ ngày;
 *  quá 24 giờ chưa CK tự huỷ; hoàn 100% nếu báo trước buổi 1, sau buổi 1 không hoàn; ô "Cần hoá đơn" + MST, BOSS xuất tay.
 *
 * GET  ?action=test&q=<SĐT hoặc mã test>   → kết quả test gần nhất còn hạn {goi, ma, ngay}
 * GET  ?action=lich5                        → giá + khung lớp ghép còn nhận (cá nhân) + khoảng ngày, giờ, lịch bận (doanh nghiệp)
 * GET  ?action=status&id=<mã đăng ký>       → PENDING / PAID / PAID_HOLD / CANCELLED (đã CK: + mã lớp, lịch, link Zalo)
 * POST {action:'dangky', goi:'AI5', loai:'CN', khung:[{thu:0–6, gio}], …} hoặc
 *      {…, loai:'DN', soNguoi, buoi:[5 × {ngay, gio}], …} → ghi tab "Đăng ký", trả {id, memo, fee, buoi, gio, duKien, nhan: [tài khoản nhận]}
 * POST {action:'paid', id}                  → khách báo đã CK → "Khách báo đã CK – chờ đối soát" + email BOSS
 * ===================================================================================================== */
const DK = {
  TAB: 'Đăng ký', ZALO_TAB: 'Nhóm Zalo', NHATKY_TAB: 'Nhật ký',
  GIO: '21:00', GIO_HET: '22:30',                    // giờ của các gói cũ
  AI5: { ten: 'Khoá AI Agent 5 buổi', PHUT: 120, SO_BUOI: 5, GIO: ['14:00', '20:00'],   // khung giờ của lớp cá nhân
         GIO_DN: ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'],   // giờ bắt đầu doanh nghiệp chọn được
         LOP_TOI_DA: 10, THU_TRONG_TUAN: 3,          // lớp ghép tối đa 10 người; đăng ký Thứ Hai đến Thứ Tư (3) thì học trong tuần, sau đó sang tuần sau
         LOAI: { CN: { ten: 'Cá nhân', gia: 3500000, nguoi: 1 }, DN: { ten: 'Doanh nghiệp', gia: 7300000, nguoi: 5 } },
         MOI_NGAY: 2 },                              // tối đa hai buổi dạy mỗi ngày, không trùng giờ
  BAN_TAB: 'Ngày bận',
  // Tài khoản nhận học phí, khách chọn ở bước thanh toán; dòng đầu là mặc định. Dòng chưa có số tài khoản thì trang không hiện, SePay không đọc.
  // token: tên thuộc tính tập lệnh giữ mã kết nối của tài khoản SePay đang nối ngân hàng đó (công ty và cá nhân là hai tài khoản SePay khác nhau).
  // Chỉ điền số tài khoản SAU KHI đã liên kết ngân hàng đó trong SePay, nếu không tiền về mà máy không tự xác nhận.
  BANKS: [
    { code: 'mb', bin: '970422', label: 'MB Bank', account: '1278558888', name: 'CTY TNHH GP CN SPAI', token: 'SEPAY_TOKEN_CTY' },
    { code: 'tpb', bin: '970423', label: 'TPBank', account: '', name: '', token: 'SEPAY_TOKEN_CTY' },
    { code: 'mb', bin: '970422', label: 'MB Bank (cá nhân, cũ)', account: '0974393727', name: 'TON BINH TINH', token: 'SEPAY_TOKEN', an: true }   // không hiện với khách, vẫn đối soát người đã lưu mã QR cũ
  ],
  GIA: { BB: { tc: 2000000, ud: 1600000, ten: 'Basic Begin', max: 10 },
         P2P: { tc: 3500000, ud: 3200000, ten: 'Project Practice Pro', max: 8 },
         '2M': { tc: 5000000, ud: 4800000, ten: 'Master Mind', max: 6 } },
  LOP: [ { ma: 'BB-A', goi: 'BB', thu: 1 }, { ma: 'P2P-A', goi: 'P2P', thu: 2 }, { ma: '2M-A', goi: '2M', thu: 3 },
         { ma: 'BB-B', goi: 'BB', thu: 4 }, { ma: 'P2P-B', goi: 'P2P', thu: 5 }, { ma: '2M-B', goi: '2M', thu: 6 } ],
  SO_TUAN_CHON: 6,             // buổi đầu nằm trong 6 tuần tới
  TEST_NGAY: 30, HOLD_GIO: 24,
  JITSI: 'https://meet.jit.si/SPAI-AIAgent-',
  BOSS_EMAIL: 'jackton6487@gmail.com', TEN_GUI: 'SPAI · Đào tạo AI Agent', HOTLINE: '0974 393 727',
  DON_VI: 'Công ty TNHH Giải Pháp Công Nghệ SPAI',
  STATUS: ['Chờ chuyển khoản', 'Khách báo đã CK – chờ đối soát', 'Đã CK', 'Huỷ', 'Huỷ – quá 24h chưa CK', 'Đã hoàn tiền'],
  COT: ['Thời điểm (VN)', 'Mã đăng ký', 'Họ tên', 'SĐT', 'Email', 'Tên DN', 'Cần hoá đơn', 'MST', 'Địa chỉ DN',
        'Gói', 'Gói gợi ý (test)', 'Mã test', 'Lớp', 'Buổi 1', 'Buổi 2', 'Buổi 3', 'Buổi 4', 'Học phí (đ)', 'Loại giá',
        'Nội dung CK', 'Trạng thái TT', 'Email đã gửi', 'Đã nhắc tháng sau', 'Gia hạn từ', 'Ghi chú đối soát', 'Ghi chú',
        'Buổi 5', 'Số người', 'Giờ học', 'Khung trống', 'Trình độ'],                       // cột mới luôn thêm vào CUỐI để dòng cũ không lệch
  ZALO_COT: ['Lớp', 'Link nhóm Zalo (https://zalo.me/g/...)', 'Học viên', 'Gửi link cho khách'],
  NK_COT: ['Thời điểm (VN)', 'Hành động', 'Mã đăng ký', 'Tác nhân', 'Chi tiết']
};
const DC = {}; DK.COT.forEach((h, i) => DC[h] = i);
const THU_VN = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/* ---------- cài đặt (gọi từ caiDat) ---------- */
function caiDatDangKy_(ss) {
  let sh = ss.getSheetByName(DK.TAB);
  if (!sh) {
    sh = ss.insertSheet(DK.TAB);
    if (sh.getMaxColumns() < DK.COT.length) sh.insertColumnsAfter(sh.getMaxColumns(), DK.COT.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1000, DK.COT.length).setNumberFormat('@');          // mọi ô là chữ: giữ số 0 SĐT, ngày không bị đổi
    sh.getRange(1, 1, 1, DK.COT.length).setValues([DK.COT]).setFontWeight('bold').setBackground('#070E1C').setFontColor('#FFD45C');
    sh.setFrozenRows(1);
    sh.getRange(2, DC['Trạng thái TT'] + 1, 999, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(DK.STATUS, true).setAllowInvalid(false).build());
  }
  nangCot_(sh);
  let z = ss.getSheetByName(DK.ZALO_TAB);
  if (!z) {
    z = ss.insertSheet(DK.ZALO_TAB);
    z.getRange(1, 1, 2, 4).setValues([DK.ZALO_COT, ['Mặc định', '', '', '']]);
    z.getRange(1, 1, 1, 4).setFontWeight('bold');
  }
  let nk = ss.getSheetByName(DK.NHATKY_TAB);
  if (!nk) { nk = ss.insertSheet(DK.NHATKY_TAB); nk.appendRow(DK.NK_COT); nk.getRange(1, 1, 1, DK.NK_COT.length).setFontWeight('bold'); }
  if (!ss.getSheetByName(DK.BAN_TAB)) {              // giảng viên ghi ngày không dạy được, mỗi dòng một ngày dd/MM/yyyy
    const b = ss.insertSheet(DK.BAN_TAB);
    b.getRange(1, 1, 200, 4).setNumberFormat('@');
    b.getRange(1, 1, 1, 4).setValues([['Ngày không dạy (dd/MM/yyyy)', 'Từ giờ (trống = cả ngày)', 'Đến giờ', 'Lý do']]).setFontWeight('bold');
  }
  // Trigger: xoá bản cũ của chính các hàm này rồi tạo lại (chạy caiDat nhiều lần không bị nhân đôi)
  const can = ['syncSePay', 'tuHuy', 'nhacThangSau', 'khiSuaSheet'];
  ScriptApp.getProjectTriggers().forEach(t => { if (can.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncSePay').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('tuHuy').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('khiSuaSheet').forSpreadsheet(ss).onEdit().create();
}

/* Sheet tạo từ bản 4 buổi có đúng 26 cột → thêm cột còn thiếu ở cuối, không đụng cột cũ */
function nangCot_(sh) {
  const thieu = DK.COT.length - sh.getMaxColumns();
  if (thieu > 0) sh.insertColumnsAfter(sh.getMaxColumns(), thieu);
  const co = sh.getRange(1, 1, 1, DK.COT.length).getDisplayValues()[0];
  DK.COT.forEach((h, i) => {
    if (co[i]) return;
    sh.getRange(2, i + 1, 999, 1).setNumberFormat('@');
    sh.getRange(1, i + 1).setValue(h).setFontWeight('bold').setBackground('#070E1C').setFontColor('#FFD45C');
  });
}

/* Mã kết nối SePay đặt ở Cài đặt dự án → Thuộc tính của tập lệnh, KHÔNG dán vào mã. Tên thuộc tính của từng tài khoản: DK.BANKS[].token. */

/* ---------- tiện ích ---------- */
const so_ = () => SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
const homNay_ = () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
const bayGio_ = () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
const congNgay_ = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const thuCua_ = s => new Date(s + 'T00:00:00Z').getUTCDay();
const ngayVN_ = s => THU_VN[thuCua_(s)] + ' ' + s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
const tien_ = n => Number(n).toLocaleString('vi-VN') + 'đ';
const chuanSdt_ = v => { let p = String(v || '').replace(/\D/g, ''); if (/^84\d{9,10}$/.test(p)) p = '0' + p.slice(2); return p; };
const norm_ = s => String(s || '').toUpperCase().normalize('NFD').replace(/[^A-Z0-9]/g, '');
const chu_ = (s, n) => { const t = String(s == null ? '' : s).replace(/[\u0000-\u001F]/g, ' ').trim().slice(0, n); return /^[=+\-@]/.test(t) ? "'" + t : t; };
function tsVN_(s) {                                                          // thời điểm giờ VN (yyyy-MM-dd HH:mm:ss hoặc dd/MM/yyyy HH:mm:ss) → ms
  const t = String(s || '').trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) { const v = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2})(?::(\d{2}))?/); if (v) m = [0, v[3], ('0' + v[2]).slice(-2), ('0' + v[1]).slice(-2), v[4], v[5], v[6]]; }
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 7, +m[5], +(m[6] || 0));
}
function nhatKy_(hd, id, ai, ct) {
  try { so_().getSheetByName(DK.NHATKY_TAB).appendRow([bayGio_(), hd, id || '', ai || '', String(ct || '').slice(0, 1000)]); } catch (x) {}
}
function baoBoss_(tieuDe, noiDung) {
  try { MailApp.sendEmail(DK.BOSS_EMAIL, '[SPAI đào tạo] ' + tieuDe, noiDung, { name: DK.TEN_GUI }); } catch (x) { nhatKy_('Lỗi gửi email báo BOSS', '', 'Hệ thống', x.message); }
}
function dongDK_() {                                                         // mọi dòng đăng ký (hiển thị) + số dòng
  const sh = so_().getSheetByName(DK.TAB), n = sh.getLastRow() - 1;
  if (sh.getMaxColumns() < DK.COT.length) nangCot_(sh);
  return { sh: sh, rows: n > 0 ? sh.getRange(2, 1, n, DK.COT.length).getDisplayValues() : [] };
}
/* Google có thể tự đổi chuỗi thành số / ngày khi ghi → luôn chuẩn hoá khi đọc */
function ngayKey_(v) {
  const t = String(v || '').trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return t;
}
const sdtKey_ = v => { const p = chuanSdt_(v); return /^[1-9]\d{8,9}$/.test(p) ? '0' + p : p; };
const soTien_ = v => +String(v || '').replace(/\D/g, '') || 0;
const laAI5_ = row => row[DC['Gói']] === 'AI5';
const buoi_ = row => ['Buổi 1', 'Buổi 2', 'Buổi 3', 'Buổi 4'].concat(laAI5_(row) ? ['Buổi 5'] : []).map(k => ngayKey_(row[DC[k]]));
const phut_ = h => { const m = String(h || '').trim().match(/^(\d{1,2})[:h](\d{2})?/); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? +m[1] * 60 + +(m[2] || 0) : null; };
const hhmm_ = p => ('0' + Math.floor(p / 60)).slice(-2) + ':' + ('0' + p % 60).slice(-2);
/* [giờ vào, giờ ra] của từng buổi. Cột "Giờ học" ghi theo thứ tự buổi: "19:00, 19:00, 08:00, 20:00, 20:00" */
const gioHoc_ = row => {
  if (!laAI5_(row)) return buoi_(row).map(() => [DK.GIO, DK.GIO_HET]);
  const g = String(row[DC['Giờ học']]).split(',').map(phut_);
  return buoi_(row).map((d, i) => { const p = g[i] != null ? g[i] : g[0] != null ? g[0] : phut_(DK.AI5.GIO[DK.AI5.GIO.length - 1]); return [hhmm_(p), hhmm_(p + DK.AI5.PHUT)]; });
};
const tenGoi_ = row => laAI5_(row) ? DK.AI5.ten : row[DC['Gói']] + ' · ' + DK.GIA[row[DC['Gói']]].ten;

/* Số học viên ĐÃ CK của một lớp ở từng ngày học */
function daCo_(rows, lop) {
  const n = {};
  rows.forEach(r => { if (r[DC['Lớp']] === lop && r[DC['Trạng thái TT']] === 'Đã CK') buoi_(r).forEach(d => n[d] = (n[d] || 0) + 1); });
  return n;
}
/* Lịch bận {ngày: [[phút bắt đầu, phút hết, nặng]…]}. Khoảng giờ có tổng nặng ≥ MOI_NGAY là kín.
   Mỗi buổi dạy (một lớp ghép nhiều người chỉ tính một) nặng 1 cho cả ngày và khoá hẳn khung giờ của nó; lớp gói cũ khoá trọn ngày */
const them_ = (ban, d, a, z, nang) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) (ban[d] = ban[d] || []).push([a, z, nang]); };
function lichDay_(rows) {
  const ban = {}, co = {};
  rows.forEach(r => { if (r[DC['Trạng thái TT']] !== 'Đã CK') return;
    if (!laAI5_(r)) return buoi_(r).forEach(d => them_(ban, d, 0, 1440, DK.AI5.MOI_NGAY));
    const g = gioHoc_(r), lop = laGhep_(r) ? r[DC['Lớp']] : '';
    buoi_(r).forEach((d, i) => { const a = phut_(g[i][0]), k = lop + d + a; if (lop && co[k]) return; co[k] = 1;
      them_(ban, d, 0, 1440, 1); them_(ban, d, a, a + DK.AI5.PHUT, DK.AI5.MOI_NGAY - 1); }); });
  return ban;
}
/* Tab "Ngày bận": giảng viên không dạy được, theo giờ ghi trong đó (trống = cả ngày) */
function lichNghi_() {
  const ban = {}, b = so_().getSheetByName(DK.BAN_TAB), m = b ? b.getLastRow() - 1 : 0;
  if (m > 0) b.getRange(2, 1, m, 3).getDisplayValues().forEach(x => { const a = phut_(x[1]), z = phut_(x[2]); them_(ban, ngayKey_(x[0]), a == null ? 0 : a, z == null ? 1440 : z, DK.AI5.MOI_NGAY); });
  return ban;
}
function lichBan_(rows) {
  const ban = lichDay_(rows), nghi = lichNghi_();
  Object.keys(nghi).forEach(d => ban[d] = (ban[d] || []).concat(nghi[d]));
  return ban;
}
const biBan_ = (ban, d, gio) => { const a = phut_(gio), z = a + DK.AI5.PHUT; return (ban[d] || []).filter(k => k[0] < z && k[1] > a).reduce((t, k) => t + k[2], 0) >= DK.AI5.MOI_NGAY; };

/* ---------- Xếp lớp ghép cho cá nhân (chốt 25/12/2026) ----------
 * 1. Vào lớp cùng trình độ, trùng khung học viên trống, chưa học buổi 1, còn chỗ. Nhiều lớp thì ưu tiên lớp có người làm test
 *    cùng ngày, rồi cùng tuần, rồi lớp học sớm hơn. Ai chưa làm test thì tính theo ngày đăng ký.
 * 2. Không có thì mở lớp mới ở khung trống sớm nhất: đăng ký Thứ Hai đến Thứ Tư học trong tuần nếu khung chưa qua, còn lại tuần sau.
 * 3. Không còn khung nào → trả null, BOSS xếp tay. */
const laGhep_ = r => laAI5_(r) && !!r[DC['Khung trống']];
const MA_LOP = /^(CN|DN)-\d{6,}-\d{8}$/;
const chuKhung_ = k => (k.thu ? 'T' + (k.thu + 1) : 'CN') + ' ' + k.gio;                      // {thu:2, gio:'20:00'} → "T3 20:00"
const docKhung_ = s => String(s || '').split(',').map(x => x.trim().match(/^(T([2-7])|CN) (\d{2}:\d{2})$/)).filter(Boolean).map(m => ({ thu: m[2] ? +m[2] - 1 : 0, gio: m[3] }));
const thuHai_ = d => congNgay_(d, -((thuCua_(d) + 6) % 7));
const trinhDo_ = t => { const g = t && !t.hetHan ? t.goi : ''; return TRINH_DO.indexOf(g) >= 0 ? g : ({ P2P: TRINH_DO[1], '2M': TRINH_DO[2] })[g] || TRINH_DO[0]; };
const batDau_ = (d, gio) => tsVN_(d + ' ' + gio);
/* Ngày làm test (lấy từ mã T + yyMMdd…), không có thì ngày đăng ký */
const ngayTest_ = r => { const m = String(r[DC['Mã test']]).match(/^T(\d{2})(\d{2})(\d{2})/); return m ? '20' + m[1] + '-' + m[2] + '-' + m[3] : ngayKey_(r[0]); };
function cacLop_(rows) {
  const o = {};
  rows.forEach(r => { const ma = r[DC['Lớp']]; if (!laGhep_(r) || r[DC['Trạng thái TT']] !== 'Đã CK' || !MA_LOP.test(ma) || !buoi_(r)[0]) return;
    const l = o[ma] = o[ma] || { ma: ma, trinhDo: r[DC['Trình độ']], buoi: buoi_(r), gio: gioHoc_(r).map(x => x[0]), hv: [] }; l.hv.push(r); });
  return Object.keys(o).map(k => { const l = o[k], n = {}, ks = l.buoi.map((d, i) => thuCua_(d) + ' ' + l.gio[i]);   // khung cố định = khung gặp nhiều nhất, để một buổi bị dời không làm sai
    ks.forEach(x => n[x] = (n[x] || 0) + 1); const x = ks.sort((a, b) => n[b] - n[a])[0].split(' '); l.khung = { thu: +x[0], gio: x[1] }; return l; });
}
/* 5 buổi của lớp mới ở một khung: mỗi tuần một buổi, tuần giảng viên nghỉ thì lùi sang tuần kế. Vướng lớp khác → null */
function lichMoi_(k, day, nghi) {
  const hn = homNay_(), trongTuan = (thuCua_(hn) + 6) % 7 < DK.AI5.THU_TRONG_TUAN, b = [];
  let d = congNgay_(thuHai_(hn), (k.thu + 6) % 7);
  if (!trongTuan || batDau_(d, k.gio) <= Date.now()) d = congNgay_(d, 7);
  for (let i = 0; b.length < DK.AI5.SO_BUOI && i < 12; i++, d = congNgay_(d, 7)) {
    if (biBan_(nghi, d, k.gio)) continue;
    if (biBan_(day, d, k.gio)) return null;
    b.push(d);
  }
  return b.length === DK.AI5.SO_BUOI ? b : null;
}
const conNhan_ = l => l.hv.length < DK.AI5.LOP_TOI_DA && batDau_(l.buoi[0], l.gio[0]) > Date.now();
function xepLop_(khung, trinhDo, ngayTest, rows) {
  const trung = l => khung.some(k => k.thu === l.khung.thu && k.gio === l.khung.gio);
  const diem = l => l.hv.some(r => ngayTest_(r) === ngayTest) ? 0 : l.hv.some(r => thuHai_(ngayTest_(r)) === thuHai_(ngayTest)) ? 1 : 2;
  const co = cacLop_(rows).filter(l => l.trinhDo === trinhDo && conNhan_(l) && trung(l))
    .map(l => ({ l: l, k: diem(l) + l.buoi[0] + l.gio[0] + l.ma })).sort((a, b) => a.k < b.k ? -1 : 1)[0];
  if (co) return { ma: co.l.ma, buoi: co.l.buoi, gio: co.l.gio };
  const day = lichDay_(rows), nghi = lichNghi_();
  const moi = khung.map(k => ({ b: lichMoi_(k, day, nghi), gio: k.gio })).filter(x => x.b).sort((a, b) => a.b[0] + a.gio < b.b[0] + b.gio ? -1 : 1)[0];
  return moi ? { ma: '', buoi: moi.b, gio: moi.b.map(() => moi.gio) } : null;
}
/* 14 khung trong tuần cho trang đăng ký: mở được lớp mới không, đang có lớp trình độ nào còn nhận */
function khungTuan_(rows) {
  const day = lichDay_(rows), nghi = lichNghi_(), lop = cacLop_(rows).filter(conNhan_), o = [];
  [1, 2, 3, 4, 5, 6, 0].forEach(thu => DK.AI5.GIO.forEach(gio => o.push({ thu: thu, gio: gio, moi: !!lichMoi_({ thu: thu, gio: gio }, day, nghi),
    lop: lop.filter(l => l.khung.thu === thu && l.khung.gio === gio).map(l => l.trinhDo) })));
  return o;
}
/* Mã lớp = loại - tháng năm mở lớp + số thứ tự trong tháng - ngày buổi 1, vd CN-122601-29122026 */
function maLop_(loai, buoi1, rows) {
  const dau = loai + '-' + Utilities.formatDate(new Date(), TZ, 'MMyy');
  const so = rows.reduce((m, r) => { const x = String(r[DC['Lớp']]); return MA_LOP.test(x) && x.indexOf(dau) === 0 ? Math.max(m, +x.slice(dau.length).split('-')[0]) : m; }, 0) + 1;
  return dau + ('0' + so).slice(-Math.max(2, String(so).length)) + '-' + buoi1.split('-').reverse().join('');
}

/* Cùng ngày tháng sau; tháng sau ngắn hơn thì lấy ngày cuối tháng (31/01 → 28/02) */
function congThang_(s) {
  const y = +s.slice(0, 4), m = +s.slice(5, 7), cuoi = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(+s.slice(8, 10), cuoi))).toISOString().slice(0, 10);
}
const tuNgay_ = () => congNgay_(homNay_(), 1);
const denNgay_ = () => congNgay_(homNay_(), 7 * DK.SO_TUAN_CHON);              // hạn chọn buổi đầu
/* 5 buổi khách chọn [{ngay, gio}] → {loi} hoặc {buoi, gio} đã xếp theo ngày tăng dần */
function kiemBuoi_(ds, ban) {
  const b = (Array.isArray(ds) ? ds : []).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.ngay) && !isNaN(Date.parse(x.ngay + 'T00:00:00Z')) && congNgay_(x.ngay, 0) === x.ngay)
    .map(x => ({ ngay: x.ngay, gio: String(x.gio) })).sort((x, y) => x.ngay < y.ngay ? -1 : 1);
  if (b.length !== DK.AI5.SO_BUOI || b.some((x, i) => i && x.ngay === b[i - 1].ngay)) return { loi: 'Cần chọn đủ 5 ngày học khác nhau' };
  if (b.some(x => DK.AI5.GIO_DN.indexOf(x.gio) < 0)) return { loi: 'Giờ học không hợp lệ, vui lòng chọn lại' };
  const d = b.map(x => x.ngay);
  if (d[0] < tuNgay_() || d[0] > denNgay_()) return { loi: 'Buổi đầu phải từ ngày mai đến ' + ngayVN_(denNgay_()) };
  if (d[4] > congThang_(d[0])) return { loi: 'Năm buổi phải nằm trong một tháng kể từ buổi đầu' };
  const trung = b.filter(x => biBan_(ban, x.ngay, x.gio));
  if (trung.length) return { loi: trung.map(x => x.gio + ' ' + ngayVN_(x.ngay)).join(', ') + ' vừa kín lịch. Vui lòng chọn giờ hoặc ngày khác.', kin: trung.map(x => x.ngay) };
  return { buoi: d, gio: b.map(x => x.gio) };
}

/* Kết quả test gần nhất (≤ 30 ngày) theo SĐT hoặc mã test */
function timTest_(q) {
  const k = String(q || '').trim().toUpperCase(), sdt = chuanSdt_(q);
  const sh = so_().getSheetByName(TAB), n = sh.getLastRow() - 1;
  if (n < 1) return null;
  const han = Date.now() - DK.TEST_NGAY * 864e5;
  const rows = sh.getRange(2, 1, n, 5).getDisplayValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i], t = tsVN_(r[0]);
    const khop = (/^T\d{14}$/.test(k) && r[1] === k) || (/^0\d{9,10}$/.test(sdt) && sdtKey_(r[3]) === sdt);
    if (khop) return t >= han ? { goi: r[4], ma: r[1], ngay: r[0].slice(0, 10) } : { hetHan: true, ma: r[1], ngay: r[0].slice(0, 10) };
  }
  return null;
}

const GOI_CU_DUNG = 'Các gói BB, P2P, 2M đã ngừng nhận đăng ký. Vui lòng tải lại trang để đăng ký khoá AI Agent 5 buổi.';

/* ---------- GET ---------- */
function dangKyGet_(p) {
  if (p.action === 'test') {
    const t = timTest_(p.q);
    if (!t) return { ok: false, error: 'KHONG_CO_TEST' };
    if (t.hetHan) return { ok: false, error: 'TEST_HET_HAN', ngay: t.ngay };
    return { ok: true, goi: t.goi, ma: t.ma, ngay: t.ngay };
  }
  if (p.action === 'lich5') {
    const L = DK.AI5.LOAI, rows = dongDK_().rows, ban = lichBan_(rows), tu = tuNgay_(), den = denNgay_(), cuoi = congThang_(den);
    return { ok: true, gia: { CN: L.CN.gia, DN: L.DN.gia }, doiSoat: doiSoat_(), gio: DK.AI5.GIO_DN, khung: khungTuan_(rows), lopToiDa: DK.AI5.LOP_TOI_DA, phut: DK.AI5.PHUT, moiNgay: DK.AI5.MOI_NGAY, tu: tu, den: den, cuoi: cuoi,
             ban: Object.keys(ban).filter(d => d >= tu && d <= cuoi).sort().reduce((o, d) => { o[d] = ban[d]; return o; }, {}) };
  }
  if (p.action === 'lich' || p.action === 'tiep') return { ok: false, error: GOI_CU_DUNG };
  if (p.action === 'status') return trangThai_(p.id);
  return { ok: false, error: 'Sai hành động' };
}
function timDK_(id) {
  if (!/^SP\d{12}-\d{4}$/.test(String(id || ''))) return null;
  const t = dongDK_();
  for (let i = t.rows.length - 1; i >= 0; i--) if (t.rows[i][DC['Mã đăng ký']] === id) return { sh: t.sh, r: i + 2, row: t.rows[i] };
  return null;
}
function tinhTrang_(row) {
  const st = row[DC['Trạng thái TT']];
  if (st === 'Đã CK') return /^Chưa gửi/.test(row[DC['Email đã gửi']]) ? 'PAID_HOLD' : 'PAID';
  if (/^Huỷ|^Đã hoàn/.test(st)) return 'CANCELLED';
  return 'PENDING';
}
function trangThai_(id) {
  let f = timDK_(id);
  if (!f) return { ok: false, error: 'NOT_FOUND' };
  if (tinhTrang_(f.row) === 'PENDING') {                                    // đối soát SePay ngay, tối đa 30 giây/lần
    const P = PropertiesService.getScriptProperties();
    if (Date.now() - (+P.getProperty('SEPAY_SYNC_AT') || 0) > 30e3) { P.setProperty('SEPAY_SYNC_AT', String(Date.now())); syncSePay(3000); f = timDK_(id); }
  }
  const out = { ok: true, status: tinhTrang_(f.row) };
  if (out.status === 'PAID') { const z = linkZalo_(f.row[DC['Lớp']]); if (z) out.zalo = z;
    if (laAI5_(f.row)) { out.lop = f.row[DC['Lớp']]; out.buoi = buoi_(f.row); out.gio = gioHoc_(f.row).map(x => x[0]); } }
  return out;
}

/* ---------- POST ---------- */
function dangKyPost_(d) {
  if (d.action === 'paid') return khachBaoCK_(String(d.id || ''));
  if (d.action !== 'dangky') return { ok: false, error: 'Sai hành động' };
  if (d.goi !== 'AI5' || d.tiep) return { ok: false, error: GOI_CU_DUNG };
  const L = Object.prototype.hasOwnProperty.call(DK.AI5.LOAI, d.loai) ? DK.AI5.LOAI[d.loai] : null;
  if (!L) return { ok: false, error: 'Chọn Cá nhân hoặc Doanh nghiệp' };
  const soNguoi = Number(d.soNguoi || 1);
  if (!(soNguoi >= 1 && soNguoi <= L.nguoi && soNguoi % 1 === 0)) return { ok: false, error: L.nguoi === 1 ? 'Học phí cá nhân dành cho 1 người' : 'Doanh nghiệp đăng ký từ 1 đến ' + L.nguoi + ' người' };
  const ten = chu_(d.ten, 80), email = String(d.email || '').trim().toLowerCase().slice(0, 120), sdt = chuanSdt_(d.sdt);
  if (ten.length < 2) return { ok: false, error: 'Thiếu họ tên' };
  if (!/^0\d{9,10}$/.test(sdt)) return { ok: false, error: 'Số điện thoại không đúng' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Email không đúng' };
  const hd = !!d.hoaDon, mst = String(d.mst || '').replace(/[^\d-]/g, '').slice(0, 14);
  if (d.loai === 'DN' && chu_(d.tenDN, 150).length < 2) return { ok: false, error: 'Thiếu tên doanh nghiệp' };
  if (hd && !/^\d{10}(-\d{3})?$/.test(mst)) return { ok: false, error: 'MST phải có 10 số (hoặc 10 số-3 số)' };
  if (hd && chu_(d.tenDN, 150).length < 2) return { ok: false, error: 'Cần hoá đơn thì phải có tên doanh nghiệp' };
  if (hd && chu_(d.diaChi, 200).length < 5) return { ok: false, error: 'Cần hoá đơn thì phải có địa chỉ doanh nghiệp' };

  let test = d.maTest ? timTest_(d.maTest) : null;                          // bài test không bắt buộc: có thì ghi kèm cho giảng viên
  if (!test || test.hetHan) test = timTest_(sdt);
  if (!test || test.hetHan) test = { goi: '', ma: '' };
  const ghep = d.loai === 'CN', khung = [];
  if (ghep) {
    (Array.isArray(d.khung) ? d.khung : []).forEach(k => { const x = k && { thu: Number(k.thu), gio: String(k.gio) };
      if (x && x.thu >= 0 && x.thu <= 6 && x.thu % 1 === 0 && DK.AI5.GIO.indexOf(x.gio) >= 0 && !khung.some(y => y.thu === x.thu && y.gio === x.gio)) khung.push(x); });
    khung.sort((a, b) => (a.thu + 6) % 7 - (b.thu + 6) % 7 || (a.gio < b.gio ? -1 : 1));
    if (!khung.length) return { ok: false, error: 'Chọn ít nhất một khung giờ bạn trống trong tuần. Không thấy chỗ chọn thì tải lại trang.' };
  }
  const chuKhung = khung.map(chuKhung_).join(', '), trinhDo = trinhDo_(test);

  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const t = dongDK_(), k = ghep ? { buoi: ['', '', '', '', ''], gio: [] } : kiemBuoi_(d.buoi, lichBan_(t.rows));
    const chon = ghep ? chuKhung : Array.isArray(d.buoi) ? d.buoi.map(x => x && x.ngay + ' ' + x.gio).sort().join() : '';
    const lichCua = r => { if (laGhep_(r)) return r[DC['Khung trống']]; const g = gioHoc_(r); return buoi_(r).map((x, i) => x + ' ' + g[i][0]).sort().join(); };
    const xep = ghep ? xepLop_(khung, trinhDo, test.ma ? ngayTest_(DK.COT.map((c, i) => i === DC['Mã test'] ? test.ma : '')) : homNay_(), t.rows) : null;
    const duKien = xep ? { buoi: xep.buoi, gio: xep.gio, trinhDo: trinhDo } : undefined;
    const cung = t.rows.filter(r => laAI5_(r) && sdtKey_(r[DC['SĐT']]) === sdt && r[DC['Loại giá']] === L.ten && lichCua(r) === chon);
    const daTra = cung.filter(r => r[DC['Trạng thái TT']] === 'Đã CK' && (!ghep || !buoi_(r)[4] || buoi_(r)[4] >= homNay_()))[0];
    if (daTra) return { ok: false, error: 'Số ' + sdt + ' đã đăng ký và thanh toán ' + (ghep ? 'khoá này' : 'đúng 5 buổi này') + ' (mã ' + daTra[DC['Mã đăng ký']] + ').' };
    if (k.loi) return { ok: false, error: k.loi, kin: k.kin };
    if (ghep && !xep) return { ok: false, error: 'Các khung bạn chọn đang kín. Chọn thêm khung khác, hoặc gọi ' + DK.HOTLINE + ' để SPAI xếp giúp.', khungKin: true };
    const cho = cung.filter(r => r[DC['Trạng thái TT']] === DK.STATUS[0] && +r[DC['Số người']] === soNguoi && r[DC['Email']] === email && Date.now() - tsVN_(r[0]) < DK.HOLD_GIO * 3600e3).pop();
    if (cho) return { ok: true, cu: true, id: cho[DC['Mã đăng ký']], memo: cho[DC['Nội dung CK']], fee: soTien_(cho[DC['Học phí (đ)']]), goi: 'AI5', loai: d.loai, soNguoi: soNguoi, buoi: ghep ? [] : k.buoi, gio: k.gio, duKien: duKien, nhan: bankNhan_(), at: tsVN_(cho[0]) };
    const duoi = ('000' + Math.floor(Math.random() * 1e4)).slice(-4);
    const id = 'SP' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + '-' + duoi;
    const memo = 'SPAI5' + (d.loai === 'DN' ? 'D' : 'C') + duoi + '_' + sdt;   // đuôi ngẫu nhiên: một SĐT đăng ký nhiều lần không trùng nội dung CK
    const row = DK.COT.map(() => '');
    const dat = (c, v) => row[DC[c]] = v;
    dat('Thời điểm (VN)', bayGio_()); dat('Mã đăng ký', id); dat('Họ tên', ten); dat('SĐT', sdt); dat('Email', email);
    dat('Tên DN', chu_(d.tenDN, 150)); dat('Cần hoá đơn', hd ? 'Có' : ''); dat('MST', hd ? mst : ''); dat('Địa chỉ DN', hd ? chu_(d.diaChi, 200) : '');
    dat('Gói', 'AI5'); dat('Gói gợi ý (test)', test.goi); dat('Mã test', test.ma); dat('Khung trống', chuKhung);
    k.buoi.forEach((x, i) => dat('Buổi ' + (i + 1), x));
    dat('Học phí (đ)', String(L.gia)); dat('Loại giá', L.ten); dat('Nội dung CK', memo); dat('Trạng thái TT', DK.STATUS[0]); dat('Số người', String(soNguoi)); dat('Giờ học', k.gio.join(', '));
    const moi = t.sh.getLastRow() + 1, vung = t.sh.getRange(moi, 1, 1, DK.COT.length);
    vung.setNumberFormat('@'); vung.setValues([row]);                       // đặt định dạng chữ rồi mới ghi → giữ số 0 SĐT, ngày dạng yyyy-MM-dd
    nhatKy_('Đăng ký mới', id, 'Khách (web)', L.ten + ' · ' + soNguoi + ' người · ' + (ghep ? 'khung ' + chuKhung : k.buoi.map((x, i) => x + ' ' + k.gio[i]).join(', ')) + ' · ' + tien_(L.gia));
    return { ok: true, id: id, memo: memo, fee: L.gia, goi: 'AI5', loai: d.loai, soNguoi: soNguoi, buoi: ghep ? [] : k.buoi, gio: k.gio, duKien: duKien, nhan: bankNhan_(), at: Date.now() };
  } finally { lock.releaseLock(); }
}
function khachBaoCK_(id) {
  const f = timDK_(id); if (!f) return { ok: false, error: 'NOT_FOUND' };
  if (f.row[DC['Trạng thái TT']] === DK.STATUS[0]) {
    f.sh.getRange(f.r, DC['Trạng thái TT'] + 1).setValue(DK.STATUS[1]);
    nhatKy_('Khách báo đã CK', id, 'Khách (web)', '');
    baoBoss_('Khách báo đã chuyển khoản – ' + f.row[DC['Họ tên']], 'Mã ' + id + ' · ' + (laGhep_(f.row) ? 'khung ' + f.row[DC['Khung trống']] : laAI5_(f.row) ? DK.AI5.LOAI.DN.ten : 'lớp ' + f.row[DC['Lớp']]) + ' · ' + tien_(soTien_(f.row[DC['Học phí (đ)']])) +
      ' · nội dung ' + f.row[DC['Nội dung CK']] + '.\nSePay sẽ tự đối soát trong vài phút; nếu tiền đã về mà chưa tự chốt, chọn "Đã CK" trong tab Đăng ký.');
  }
  return trangThai_(id);
}

/* ---------- đối soát SePay (trigger 5 phút + khi trang hỏi trạng thái) ---------- */
function syncSePay(choMs) {
  const P = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(typeof choMs === 'number' ? choMs : 30000)) return { ok: false, error: 'BUSY' };
  try {
    nangZalo_();
    let doc = 0, khop = 0; const loi = [];
    bankDoc_().forEach(tk => {                                              // một tài khoản lỗi không làm dừng tài khoản kia
      try { const k = docSePay_(P, tk); doc += k.doc; khop += k.khop; } catch (x) { loi.push(tk.label + ': ' + x); }
    });
    if (!loi.length) { P.deleteProperty('SEPAY_LOI_AT'); return { ok: true, doc: doc, khop: khop }; }
    throw new Error(loi.join(' | '));
  } catch (x) {
    nhatKy_('Lỗi đối soát SePay', '', 'Hệ thống', String(x));
    const last = +P.getProperty('SEPAY_LOI_AT') || 0;
    if (Date.now() - last > 6 * 3600e3) { P.setProperty('SEPAY_LOI_AT', String(Date.now())); baoBoss_('Đối soát SePay đang lỗi – chuyển sang đối soát tay', String(x)); }
    return { ok: false, error: String(x) };
  } finally { lock.releaseLock(); }
}
const bankDoc_ = () => DK.BANKS.filter(b => b.account), bankNhan_ = () => bankDoc_().filter(b => !b.an);
const doiSoat_ = () => bankDoc_().map(b => ({ so: '…' + b.account.slice(-4), hien: !b.an, doc: +PropertiesService.getScriptProperties().getProperty('SEPAY_DOC_' + b.account) || 0 }));
/* Đọc giao dịch mới của một tài khoản; mỗi tài khoản nhớ mốc riêng (tài khoản đầu tiên giữ tên mốc cũ) */
function docSePay_(P, tk) {
  const token = (P.getProperty(tk.token) || '').trim(); if (!token) throw new Error('chưa đặt ' + tk.token + ' trong Thuộc tính của tập lệnh');
  const moc = tk.account === '0974393727' ? 'SEPAY_LAST_ID' : 'SEPAY_LAST_ID_' + tk.code + '_' + tk.account;
  const tu = +P.getProperty(moc) || 0;
  const url = 'https://my.sepay.vn/userapi/transactions/list?account_number=' + tk.account + '&limit=200' +
    (tu ? '&since_id=' + (tu + 1) : '&transaction_date_min=' + encodeURIComponent(Utilities.formatDate(new Date(Date.now() - 3 * 864e5), TZ, 'yyyy-MM-dd HH:mm:ss')));
  const res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('SePay HTTP ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  const txs = (JSON.parse(res.getContentText()).transactions || []).filter(x => +x.id > tu).sort((a, b) => a.id - b.id);
  let maxId = tu, khop = 0;
  if (txs.length) {
    const t = dongDK_();
    const cho = t.rows.map((row, i) => ({ r: i + 2, row: row, key: norm_(row[DC['Nội dung CK']]) }))
      .filter(x => x.key && x.row[DC['Trạng thái TT']] !== 'Đã CK' && x.row[DC['Trạng thái TT']] !== 'Đã hoàn tiền');
    txs.forEach(x => {
      maxId = Math.max(maxId, +x.id);
      const tien = +x.amount_in || 0; if (tien <= 0) return;
      const nd = norm_(x.transaction_content);
      const mo = `SePay #${x.id} · ${tk.label} · ${tien_(tien)} · ${x.transaction_date} · "${x.transaction_content}"`;
      let hits = cho.filter(c => nd.indexOf(c.key) >= 0 && !c.xong);
      const dangCho = hits.filter(c => !/^Huỷ/.test(c.row[DC['Trạng thái TT']]));
      if (dangCho.length === 1) hits = dangCho;
      if (!hits.length) { if (/SP((BB|P2P|2M)[AB]|AI5[CD])\d{4}/.test(nd)) { nhatKy_('Tiền vào giống học phí SPAI nhưng không khớp đăng ký', '', 'SePay', mo); baoBoss_('CK không khớp đăng ký', mo + '\nKiểm tra tay trong tab Đăng ký.'); } return; }
      const c = hits[0], id = c.row[DC['Mã đăng ký']], st = c.row[DC['Trạng thái TT']];
      if (hits.length > 1) { nhatKy_('CK khớp nhiều đăng ký – cần BOSS', id, 'SePay', mo); baoBoss_('CK khớp nhiều đăng ký', mo); return; }
      const can = soTien_(c.row[DC['Học phí (đ)']]);
      if (tien < can) { nhatKy_('CK thiếu tiền – cần BOSS', id, 'SePay', mo); baoBoss_('CK thiếu tiền – ' + c.row[DC['Họ tên']], mo + '\nMã ' + id + ', học phí ' + tien_(can) + '.'); return; }
      c.xong = true;
      t.sh.getRange(c.r, DC['Ghi chú đối soát'] + 1).setValue(mo);
      if (/^Huỷ/.test(st)) {                                               // CK sau khi đã huỷ → để BOSS quyết
        t.sh.getRange(c.r, DC['Trạng thái TT'] + 1).setValue(DK.STATUS[1]);
        nhatKy_('CK sau khi đã huỷ – chờ BOSS', id, 'SePay', mo);
        baoBoss_('CK sau khi đăng ký đã huỷ – ' + c.row[DC['Họ tên']], mo + '\nMã ' + id + '. Còn chỗ thì chọn "Đã CK" để gửi xác nhận, không thì hoàn tiền + chọn "Đã hoàn tiền".');
        return;
      }
      t.sh.getRange(c.r, DC['Trạng thái TT'] + 1).setValue('Đã CK');
      nhatKy_('Tự đối soát: Đã CK', id, 'SePay', mo); khop++;
      xacNhan_(t.sh, c.r);
    });
  }
  P.setProperty(moc, String(maxId)); P.setProperty('SEPAY_DOC_' + tk.account, String(Date.now()));   // lần đọc được gần nhất, trang lich5 báo lại
  return { doc: txs.length, khop: khop };
}

/* ---------- xác nhận + email ---------- */
function xacNhan_(sh, r) {
  let row = sh.getRange(r, 1, 1, DK.COT.length).getDisplayValues()[0]; const id = row[DC['Mã đăng ký']];
  if (row[DC['Email đã gửi']] === 'Đã gửi') return;
  if (laGhep_(row)) { row = vaoLop_(sh, r, row); if (!row) return; }
  const t = dongDK_(), ai5 = laAI5_(row), max = ai5 ? DK.AI5.MOI_NGAY : DK.GIA[row[DC['Gói']]].max;
  const n = ai5 ? {} : daCo_(t.rows, row[DC['Lớp']]);
  const ban = ai5 ? lichBan_(t.rows.filter(x => x[DC['Mã đăng ký']] !== id)) : {}, g = gioHoc_(row);
  const vuot = laGhep_(row) ? [] : buoi_(row).filter((x, i) => ai5 ? biBan_(ban, x, g[i][0]) : (n[x] || 0) > max);
  if (vuot.length) {                                                         // không giữ chỗ → hai người cùng CK có thể vượt sĩ số
    sh.getRange(r, DC['Email đã gửi'] + 1).setValue(ai5 ? 'Chưa gửi – ngày đã kín: ' + vuot.join(', ') : 'Chưa gửi – vượt ' + max + ' học viên: ' + vuot.join(', '));
    nhatKy_('Vượt sĩ số – giữ email', id, 'Hệ thống', vuot.join(', '));
    baoBoss_((ai5 ? 'Trùng lịch – ' : 'Vượt sĩ số – ') + row[DC['Họ tên']], 'Mã ' + id + ' đã CK nhưng ' + (ai5 ? 'ngày ' + vuot.join(', ') + ' trùng giờ với đăng ký khác, đã đủ ' + max + ' lượt, hoặc nằm trong tab Ngày bận' :
      'lớp ' + row[DC['Lớp']] + ' ngày ' + vuot.join(', ') + ' vượt ' + max + ' học viên') + '. Email xác nhận CHƯA gửi. Đổi ngày cho khách (sửa các cột Buổi, Giờ học) rồi xoá ô "Email đã gửi" và chọn lại "Đã CK", hoặc hoàn tiền.');
    return;
  }
  if (ai5 && !MA_LOP.test(row[DC['Lớp']])) {
    row[DC['Lớp']] = maLop_(row[DC['Loại giá']] === DK.AI5.LOAI.DN.ten ? 'DN' : 'CN', buoi_(row).slice().sort()[0], t.rows);
    sh.getRange(r, DC['Lớp'] + 1).setValue(row[DC['Lớp']]);
  }
  if (ai5) themLopZalo_(row);
  let kq;
  try { guiXacNhan_(row); kq = 'Đã gửi'; } catch (x) { kq = 'Lỗi: ' + x.message; }
  sh.getRange(r, DC['Email đã gửi'] + 1).setValue(kq);
  nhatKy_(kq === 'Đã gửi' ? 'Gửi email xác nhận' : 'Lỗi gửi email xác nhận', id, 'Hệ thống', row[DC['Email']]);
}
/* Xếp học viên lớp ghép đã CK vào lớp, ghi Lớp, Buổi 1–5, Giờ học, Trình độ. BOSS xếp tay: gõ mã lớp đang có vào ô "Lớp" rồi chọn lại "Đã CK" */
function vaoLop_(sh, r, row) {
  const id = row[DC['Mã đăng ký']], rows = dongDK_().rows.filter(x => x[DC['Mã đăng ký']] !== id), dat = (c, v) => { row[DC[c]] = v; sh.getRange(r, DC[c] + 1).setNumberFormat('@').setValue(v); };
  if (MA_LOP.test(row[DC['Lớp']]) && buoi_(row)[0]) return row;              // đã xếp từ trước
  const tay = cacLop_(rows).filter(l => l.ma === row[DC['Lớp']].trim())[0];
  const test = timTest_(row[DC['SĐT']]);                                     // làm test sau khi đăng ký vẫn được tính
  if (test && !test.hetHan) { dat('Gói gợi ý (test)', test.goi); dat('Mã test', test.ma); }
  const trinhDo = tay ? tay.trinhDo : trinhDo_({ goi: row[DC['Gói gợi ý (test)']] });
  const x = tay || xepLop_(docKhung_(row[DC['Khung trống']]), trinhDo, ngayTest_(row), rows);
  if (!x) {
    sh.getRange(r, DC['Email đã gửi'] + 1).setValue('Chưa gửi – chưa xếp được lớp');
    nhatKy_('Chưa xếp được lớp – giữ email', id, 'Hệ thống', trinhDo + ' · ' + row[DC['Khung trống']]);
    baoBoss_('Chưa xếp được lớp – ' + row[DC['Họ tên']], 'Mã ' + id + ' · ' + row[DC['SĐT']] + ' đã CK, trình độ ' + trinhDo + ', trống ' + row[DC['Khung trống']] +
      '. Các khung này đang kín. Email xác nhận CHƯA gửi.\nXếp tay: sửa ô "Khung trống" (vd T3 20:00, T7 14:00) hoặc gõ mã một lớp đang có vào ô "Lớp", rồi chọn lại "Đã CK". Hoặc hoàn tiền.');
    return null;
  }
  dat('Lớp', x.ma || maLop_('CN', x.buoi[0], rows)); dat('Trình độ', trinhDo);
  x.buoi.forEach((d, i) => dat('Buổi ' + (i + 1), d)); dat('Giờ học', x.gio.join(', '));
  nhatKy_(x.ma ? 'Xếp vào lớp đang có' : 'Mở lớp mới', id, tay ? 'Sheet (tay)' : 'Hệ thống', row[DC['Lớp']] + ' · ' + trinhDo + ' · ' + x.buoi[0] + ' ' + x.gio[0]);
  return row;
}
/* Lớp có mã: cả lớp chung một phòng, tên phòng có đuôi băm nên người ngoài không đoán được. Đăng ký chưa có mã lớp: phòng theo mã đăng ký */
function phong_(row, d) {
  const lop = row[DC['Lớp']];
  if (!laAI5_(row)) return DK.JITSI + lop.replace('-', '') + '-' + d.replace(/-/g, '');
  const duoi = MA_LOP.test(lop) ? lop.slice(0, 2) + Utilities.computeHmacSha256Signature(lop, PropertiesService.getScriptProperties().getProperty('SHEET_ID')).slice(0, 6).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('')
    : row[DC['Mã đăng ký']].replace('-', '');
  return DK.JITSI + 'AI5-' + duoi + '-' + d.replace(/-/g, '');
}
const LAB_LINK = 'https://ai-lab.acgentic.com', TEST_LINK = 'https://ai-practical.acgentic.com/phan-lop/';
function guiXacNhan_(row, doi) {                                            // doi = true: email báo đổi lịch, cùng bảng lịch và tệp .ics mới
  const ai5 = laAI5_(row), lop = row[DC['Lớp']], b = buoi_(row), g = gioHoc_(row), id = row[DC['Mã đăng ký']], z = linkZalo_(lop);
  const ds = b.map((d, i) => `<tr><td style="padding:4px 10px 4px 0"><b>Buổi ${i + 1}</b></td><td>${ngayVN_(d)} · ${g[i][0]}–${g[i][1]}</td><td style="padding-left:10px"><a href="${phong_(row, d)}">Vào phòng học</a></td></tr>`).join('');
  const choNao = ai5 ? `Lịch học <b>${DK.AI5.ten}</b> của bạn đã giữ (${row[DC['Loại giá']].toLowerCase()}${+row[DC['Số người']] > 1 ? ', ' + row[DC['Số người']] + ' người' : ''}). Mã lớp <b>${lop}</b>${laGhep_(row) ? `, trình độ ${row[DC['Trình độ']]}, lớp ghép tối đa ${DK.AI5.LOP_TOI_DA} người, mỗi tuần một buổi` : ''}`
    : `Bạn đã có chỗ ở lớp <b>${lop}</b> — gói <b>${tenGoi_(row)}</b>`;
  const html = `<div style="font:15px/1.6 Georgia,serif;color:#111;max-width:560px">
    <p>Chào ${esc_(row[DC['Họ tên']])},</p>
    ${doi ? `<p><b>Lịch học của bạn đã thay đổi.</b> SPAI xin lỗi vì sự bất tiện này. Lịch mới ở bảng dưới, thay cho lịch đã gửi trước đó. Nếu lịch mới không phù hợp, gọi ${DK.HOTLINE}.</p>` : ''}
    <p>${doi ? '' : `SPAI đã nhận học phí <b>${tien_(soTien_(row[DC['Học phí (đ)']]))}</b>. `}${choNao}, học online qua Jitsi Meet (trình duyệt hoặc điện thoại, không cần cài phần mềm).</p>
    <table style="border-collapse:collapse">${ds}</table>
    ${ai5 ? `<p><b>Mở giáo trình:</b> vào <a href="${LAB_LINK}">${LAB_LINK.slice(8)}</a>, bấm Đăng nhập, nhập Mã đăng ký <b>${id}</b> và số điện thoại <b>${row[DC['SĐT']]}</b>.${+row[DC['Số người']] > 1 ? ' Cả nhóm dùng chung mã này.' : ''} Trước buổi 1, làm mục "Chuẩn bị" ở đầu bài Buổi 1.</p>` : ''}
    ${ai5 && !row[DC['Mã test']] ? `<p><b>Bài test 10 phút:</b> làm tại <a href="${TEST_LINK}">${TEST_LINK.slice(8)}</a> và để lại số điện thoại này, để giảng viên chuẩn bị bài đúng trình độ.</p>` : ''}
    ${z ? `<p><b>Vào nhóm Zalo${ai5 ? ' lớp ' + lop : ''}:</b> <a href="${z}">${z}</a></p>` : `<p>SPAI sẽ gửi link nhóm Zalo${ai5 ? ' lớp <b>' + lop + '</b>' : ''} trước buổi 1.</p>`}
    <p>Tệp lịch đính kèm: mở để thêm ${b.length} buổi vào lịch điện thoại / Google Calendar.</p>
    <p style="color:#555;font-size:13px">Mã đăng ký ${id} · Nội dung CK ${esc_(row[DC['Nội dung CK']])}<br>
    ${ai5 ? 'Học phí chưa gồm VAT. ' : ''}Huỷ trước buổi 1: hoàn 100% học phí. Sau buổi 1: không hoàn, ${ai5 ? 'cần đổi ngày giờ các buổi còn lại thì gọi SPAI' : 'được chuyển sang lớp khác trong tháng'}.<br>
    ${ai5 ? 'Trường hợp bất khả kháng, SPAI báo trước ít nhất 1 tiếng để đổi khung giờ hoặc chuyển buổi học sang ngày khác trong tuần.<br>' : ''}
    Hỗ trợ: ${DK.HOTLINE} · ${DK.DON_VI}</p></div>`;
  const opt = { name: DK.TEN_GUI, replyTo: DK.BOSS_EMAIL, htmlBody: html, attachments: [Utilities.newBlob(ics_(row), 'text/calendar', 'SPAI-' + (ai5 ? 'AI-Agent' : lop) + '.ics')] };
  MailApp.sendEmail(row[DC['Email']], doi ? 'SPAI · Đổi lịch học ' + (ai5 ? 'khoá AI Agent' : 'lớp ' + lop) + ' · ' + id :
    'SPAI · Xác nhận ' + (ai5 ? 'khoá AI Agent' : 'lớp ' + lop) + ' bắt đầu ' + ngayVN_(b[0]), 'Bản xem dạng HTML.', opt);
}
function ics_(row) {
  const ten = laAI5_(row) ? 'AI Agent' : row[DC['Lớp']], id = row[DC['Mã đăng ký']], g = gioHoc_(row);
  const t = (d, h) => d.replace(/-/g, '') + 'T' + h.replace(':', '') + '00';
  const ev = buoi_(row).map((d, i) => ['BEGIN:VEVENT', 'UID:' + id + '-' + (i + 1) + '@spai', 'DTSTAMP:' + Utilities.formatDate(new Date(), 'UTC', "yyyyMMdd'T'HHmmss'Z'"),
    'SEQUENCE:' + Math.floor(Date.now() / 6e4),                              // số tăng dần để lịch gửi sau thay lịch gửi trước
    'DTSTART;TZID=Asia/Ho_Chi_Minh:' + t(d, g[i][0]), 'DTEND;TZID=Asia/Ho_Chi_Minh:' + t(d, g[i][1]),
    'SUMMARY:SPAI ' + ten + ' – buổi ' + (i + 1), 'LOCATION:' + phong_(row, d), 'END:VEVENT'].join('\r\n'));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SPAI//Dao tao AI Agent//VI'].concat(ev).concat(['END:VCALENDAR']).join('\r\n');
}
const LINK_ZALO = /^https:\/\/zalo\.me\/\S+$/i;
/* Lớp có người vừa đã CK: thêm hoặc cập nhật dòng ở tab "Nhóm Zalo", lớp mới thì nhắc BOSS tạo nhóm. Lỗi ở đây không được cản email xác nhận */
function themLopZalo_(row) {
  try {
    const z = so_().getSheetByName(DK.ZALO_TAB), lop = row[DC['Lớp']]; if (!z) return;
    const n = z.getLastRow() - 1, i = n > 0 ? z.getRange(2, 1, n, 1).getDisplayValues().map(x => x[0].trim()).indexOf(lop) : -1;
    const hv = hocVien_(lop), ten = hv.map(x => x[DC['Họ tên']] + ' ' + x[DC['SĐT']]).join('; ');
    const chu = laGhep_(row) ? row[DC['Trình độ']] + ' · ' + hv.length + '/' + DK.AI5.LOP_TOI_DA + ' người: ' + ten : row[DC['Tên DN']] + ' · ' + row[DC['Số người']] + ' người: ' + ten;
    if (i >= 0) { z.getRange(i + 2, 3).setValue(chu); return; }
    const v = z.getRange(z.getLastRow() + 1, 1, 1, 4);
    v.setNumberFormat('@'); v.setValues([[lop, '', chu, '']]);
    if (!linkZalo_(lop)) baoBoss_('Lớp mới ' + lop + ' – cần tạo nhóm Zalo', chu + '\nBuổi 1: ' + ngayVN_(buoi_(row).slice().sort()[0]) + ' · ' + gioHoc_(row)[0][0] + '.\n\n1. Tạo nhóm Zalo tên ' + lop +
      '.\n2. Mở tab "Nhóm Zalo" trong Sheet, dán link nhóm vào cột B cùng dòng.\nCả lớp tự nhận email có link. Ai vào lớp sau thì nhận link trong email xác nhận.');
  } catch (x) { nhatKy_('Lỗi thêm lớp vào Nhóm Zalo', row[DC['Mã đăng ký']], 'Hệ thống', x.message); }
}
const hocVien_ = lop => dongDK_().rows.filter(k => k[DC['Lớp']] === lop && k[DC['Trạng thái TT']] === 'Đã CK');
/* BOSS dán link vào cột B của tab "Nhóm Zalo" → gửi link cho cả lớp, ghi kết quả ở cột D */
function guiLinkZalo_(z, r) {
  const x = z.getRange(r, 1, 1, 2).getDisplayValues()[0], lop = x[0].trim(), link = x[1].trim(), ghi = v => z.getRange(r, 4).setValue(v);
  if (!lop || lop === 'Mặc định' || !link) return;
  if (!LINK_ZALO.test(link)) return ghi('Chưa gửi: link phải có dạng https://zalo.me/g/...');
  const hv = hocVien_(lop); if (!hv.length) return ghi('Chưa gửi: không thấy học viên đã CK của lớp này');
  let loi = '';
  hv.forEach(row => { try {
    MailApp.sendEmail(row[DC['Email']], 'SPAI · Link nhóm Zalo lớp ' + lop, 'Link nhóm Zalo: ' + link, { name: DK.TEN_GUI, replyTo: DK.BOSS_EMAIL,
      htmlBody: `<div style="font:15px/1.6 Georgia,serif;color:#111;max-width:560px"><p>Chào ${esc_(row[DC['Họ tên']])},</p><p>Mời bạn vào nhóm Zalo của lớp <b>${esc_(lop)}</b>: <a href="${esc_(link)}">${esc_(link)}</a></p>${+row[DC['Số người']] > 1 ? '<p>Bạn chuyển link này cho cả nhóm cùng học.</p>' : ''}<p style="color:#555;font-size:13px">Hỗ trợ: ${DK.HOTLINE} · ${DK.DON_VI}</p></div>` });
  } catch (e) { loi += ' ' + row[DC['Họ tên']] + ': ' + e.message + '.'; } });
  ghi(loi ? 'Lỗi:' + loi : 'Đã gửi ' + hv.length + ' người ' + bayGio_()); nhatKy_(loi ? 'Lỗi gửi link nhóm Zalo' : 'Gửi link nhóm Zalo', '', 'Sheet (tay)', lop + ' · ' + hv.length + ' người' + loi);
}
/* Chạy một lần sau khi dán mã 25/12/2026 (gọi từ syncSePay): thêm cột mới ở tab "Đăng ký" và "Nhóm Zalo", bỏ các dòng lớp gói cũ CHƯA có link ở tab "Nhóm Zalo" */
function nangZalo_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('ZALO_MA_MOI')) return;
  try {
    nangCot_(so_().getSheetByName(DK.TAB));
    const z = so_().getSheetByName(DK.ZALO_TAB); if (!z) return;
    z.getRange(1, 1, 1, 4).setValues([DK.ZALO_COT]).setFontWeight('bold');
    const cu = DK.LOP.map(l => l.ma).concat('AI5');
    for (let r = z.getLastRow(); r > 1; r--) { const x = z.getRange(r, 1, 1, 2).getDisplayValues()[0]; if (cu.indexOf(x[0].trim()) >= 0 && !x[1].trim()) z.deleteRow(r); }
    P.setProperty('ZALO_MA_MOI', '1'); nhatKy_('Đổi tab Nhóm Zalo sang mã lớp mới', '', 'Hệ thống', '');
  } catch (x) { nhatKy_('Lỗi đổi tab Nhóm Zalo', '', 'Hệ thống', x.message); }
}
function linkZalo_(lop) {
  const z = so_().getSheetByName(DK.ZALO_TAB); if (!z || z.getLastRow() < 2) return '';
  const rows = z.getRange(2, 1, z.getLastRow() - 1, 2).getDisplayValues(), ok = l => LINK_ZALO.test(String(l).trim());
  const chon = k => { const r = rows.filter(x => String(x[0]).trim().toUpperCase() === k.toUpperCase() && ok(x[1]))[0]; return r ? String(r[1]).trim() : ''; };
  return chon(lop) || chon('Mặc định');
}
const esc_ = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- Đổi lịch khi bất khả kháng ----------
 * Trong tab "Đăng ký": sửa ô Buổi 1–5 (yyyy-MM-dd hoặc dd/MM/yyyy) và ô "Giờ học" (5 giờ, cách nhau dấu phẩy), rồi gõ
 * "Đổi lịch" vào ô "Email đã gửi" → khách nhận email lịch mới + tệp .ics mới, ô tự về "Đã gửi".
 * Lớp ghép: chỉ cần sửa dòng của MỘT học viên, lịch mới tự chép và gửi cho cả lớp.
 * Có lỗi thì không gửi email, ô ghi lý do. Nhắn hoặc gọi thêm cho khách khi sát giờ học. */
const DOI_LICH = /^\s*đổi lịch\s*$/i;
function doiLich_(sh, r) {
  const row = sh.getRange(r, 1, 1, DK.COT.length).getDisplayValues()[0], id = row[DC['Mã đăng ký']];
  const b = buoi_(row), gio = String(row[DC['Giờ học']]).split(',').map(x => x.trim());
  const ghi = v => sh.getRange(r, DC['Email đã gửi'] + 1).setValue(v);
  let loi = '';
  if (row[DC['Trạng thái TT']] !== 'Đã CK' || !laAI5_(row)) loi = 'chỉ dùng cho khoá 5 buổi đã CK';
  else if (b.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d + 'T00:00:00Z')) || congNgay_(d, 0) !== d)) loi = 'ngày học không hợp lệ';
  else if (b.some((d, i) => b.indexOf(d) !== i)) loi = 'hai buổi trùng ngày';
  else if (gio.length !== DK.AI5.SO_BUOI || gio.some(g => phut_(g) == null)) loi = 'ô Giờ học phải có đủ ' + DK.AI5.SO_BUOI + ' giờ, ví dụ 20:00, 20:00, 14:00, 20:00, 20:00';
  else {
    const ban = lichBan_(dongDK_().rows.filter(x => x[DC['Mã đăng ký']] !== id && !(laGhep_(row) && x[DC['Lớp']] === row[DC['Lớp']]))), g = gioHoc_(row), nay = Date.now();
    const trung = b.filter((d, i) => tsVN_(d + ' ' + g[i][0]) > nay && biBan_(ban, d, g[i][0]));   // buổi đã học qua thì không xét
    if (trung.length) loi = 'kín lịch ngày ' + trung.join(', ');
  }
  if (loi) { ghi('Chưa đổi lịch: ' + loi); nhatKy_('Đổi lịch không gửi được', id, 'Sheet (tay)', loi); return; }
  const t = dongDK_();
  t.rows.forEach((x, i) => {
    if (x[DC['Mã đăng ký']] !== id && !(laGhep_(row) && x[DC['Lớp']] === row[DC['Lớp']] && x[DC['Trạng thái TT']] === 'Đã CK')) return;
    const o = c => sh.getRange(i + 2, DC[c] + 1); let kq;
    b.forEach((d, j) => { x[DC['Buổi ' + (j + 1)]] = d; o('Buổi ' + (j + 1)).setNumberFormat('@').setValue(d); });
    x[DC['Giờ học']] = gio.join(', '); o('Giờ học').setNumberFormat('@').setValue(x[DC['Giờ học']]);
    try { guiXacNhan_(x, true); kq = 'Đã gửi'; } catch (e) { kq = 'Lỗi: ' + e.message; }
    o('Email đã gửi').setValue(kq);
    nhatKy_(kq === 'Đã gửi' ? 'Gửi email đổi lịch' : 'Lỗi gửi email đổi lịch', x[DC['Mã đăng ký']], 'Sheet (tay)', b.map((d, j) => d + ' ' + gio[j]).join(', '));
  });
}

/* ---------- BOSS sửa tay trong Sheet: chọn "Đã CK" → gửi xác nhận; gõ "Đổi lịch" → gửi lịch mới (trigger onEdit cài trong caiDat) ---------- */
function khiSuaSheet(e) {
  try {
    const sh = e.range.getSheet();
    if (sh.getName() === DK.ZALO_TAB) {
      if (e.range.getColumn() <= 2 && e.range.getLastColumn() >= 2)
        for (let r = Math.max(2, e.range.getRow()); r < e.range.getRow() + e.range.getNumRows(); r++) guiLinkZalo_(sh, r);
      return;
    }
    if (sh.getName() !== DK.TAB) return;
    const cot = DC['Trạng thái TT'] + 1, cotMail = DC['Email đã gửi'] + 1;
    if (e.range.getColumn() === cotMail && e.range.getLastColumn() === cotMail)
      for (let r = Math.max(2, e.range.getRow()); r < e.range.getRow() + e.range.getNumRows(); r++)
        if (DOI_LICH.test(sh.getRange(r, cotMail).getDisplayValue().normalize('NFC'))) doiLich_(sh, r);
    if (e.range.getColumn() > cot || e.range.getLastColumn() < cot) return;
    for (let i = 0; i < e.range.getNumRows(); i++) {
      const r = e.range.getRow() + i; if (r < 2) continue;
      const v = sh.getRange(r, cot).getDisplayValue();
      nhatKy_('BOSS đổi trạng thái → ' + v, sh.getRange(r, DC['Mã đăng ký'] + 1).getDisplayValue(), 'Sheet (tay)', '');
      if (v === 'Đã CK') { const lock = LockService.getScriptLock(); lock.waitLock(20000); try { xacNhan_(sh, r); } finally { lock.releaseLock(); } }   // khoá để không xếp lớp cùng lúc với đối soát SePay
    }
  } catch (x) { nhatKy_('Lỗi khiSuaSheet', '', 'Hệ thống', x.message); }
}

/* ---------- quá 24 giờ chưa CK → tự huỷ (trigger mỗi giờ) ---------- */
function tuHuy() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try {
    const t = dongDK_(), han = Date.now() - DK.HOLD_GIO * 3600e3; let n = 0;
    t.rows.forEach((row, i) => {
      if (row[DC['Trạng thái TT']] !== DK.STATUS[0] || tsVN_(row[0]) > han) return;
      t.sh.getRange(i + 2, DC['Trạng thái TT'] + 1).setValue(DK.STATUS[4]); n++;
      nhatKy_('Tự huỷ – quá 24h chưa CK', row[DC['Mã đăng ký']], 'Hệ thống', '');
    });
    return n;
  } finally { lock.releaseLock(); }
}

/* =====================================================================================================
 * PHẦN 3 — CỔNG ĐĂNG NHẬP AI LAB (https://ai-lab.acgentic.com)
 * BOSS duyệt 08/12/2026 phương án A + cả 9 mục (a):
 *  1. Học viên đăng nhập bằng Mã đăng ký + SĐT đã đăng ký (dòng tab "Đăng ký" có Trạng thái TT = "Đã CK").
 *  2. Khoá 5 buổi (AI5) mở bài khoá 5 buổi. Gói cũ giữ như đã bán: 2M → 2M, P2P, BB · P2P → P2P, BB · BB → BB.
 *     Cùng SĐT có cả hai loại còn hạn thì mở cả hai.
 *  3. Hạn xem: từ lúc chuyển khoản đến buổi cuối (Buổi 5, gói cũ là Buổi 4) + 7 ngày.
 *  4. Phiên giữ 7 ngày (không quá hạn học), không giới hạn thiết bị.
 *  6. Quản trị viên: mật khẩu riêng BOSS tự đặt ở Script Properties → AILAB_ADMIN (không nằm trong mã).
 *  7. Khoá mã hoá đổi mỗi tháng: khoá gói = HMAC-SHA256(AILAB_MASTER, "SPAI-AILAB|<GÓI>|<yyyy-MM>").
 *     Trả khoá tháng này + tháng trước để bài chưa kịp mã hoá lại vẫn mở được.
 *  8. Đăng ký "Huỷ" / "Đã hoàn tiền" mất quyền ở lần đăng nhập kế tiếp.
 * Chống dò mã: sai quá 8 lần / 1 giờ cho cùng SĐT (hoặc cho mật khẩu quản trị) → tạm khoá 1 giờ.
 *
 * POST {action:'lab_dangnhap', ma:'SP…-1234', sdt:'09…'}   hoặc   {action:'lab_dangnhap', admin:'<mật khẩu>'}
 * → {ok:true, ten, goi, cacGoi:[…], hetHan:<ms>, hanHoc:'yyyy-MM-dd', khoa:{BB:{'2026-12':'<base64>',…},…}, admin}
 * ===================================================================================================== */
const LAB = { PHIEN_NGAY: 7, CONG_NGAY: 7, SAI_TOI_DA: 8, KHOA_GIAY: 3600 };
const LAB_MO = { BB: ['BB'], P2P: ['BB', 'P2P'], '2M': ['BB', 'P2P', '2M'], AI5: ['AI5'] };
const LAB_GOI = ['AI5', '2M', 'P2P', 'BB'];                               // thứ tự chọn tên gói hiện trên trang

function labKhoa_(goi, ym) {
  const m = PropertiesService.getScriptProperties().getProperty('AILAB_MASTER');
  if (!m) throw new Error('chưa cài AILAB_MASTER trong Script Properties');
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature('SPAI-AILAB|' + goi + '|' + ym, m));
}
function labThang_() {                                                  // [tháng này, tháng trước] theo giờ VN
  const ym = Utilities.formatDate(new Date(), TZ, 'yyyy-MM'), y = +ym.slice(0, 4), mo = +ym.slice(5, 7);
  const truoc = mo === 1 ? (y - 1) + '-12' : y + '-' + ('0' + (mo - 1)).slice(-2);
  return [ym, truoc];
}
function labCapKhoa_(cacGoi) {
  const k = {}, thang = labThang_();
  cacGoi.forEach(g => { k[g] = {}; thang.forEach(ym => k[g][ym] = labKhoa_(g, ym)); });
  return k;
}
function labSai_(khoa, tang) {                                          // đếm lần sai trong 1 giờ
  const c = CacheService.getScriptCache(), k = 'labsai_' + khoa, n = +(c.get(k) || 0);
  if (tang) c.put(k, String(n + 1), LAB.KHOA_GIAY);
  return n;
}
function labDangNhap_(d) {
  const props = PropertiesService.getScriptProperties();
  if (d.admin != null) {
    if (labSai_('admin') >= LAB.SAI_TOI_DA) return { ok: false, error: 'Sai quá nhiều lần. Thử lại sau 1 giờ.' };
    const mk = props.getProperty('AILAB_ADMIN');
    if (!mk || String(d.admin) !== mk) { labSai_('admin', true); nhatKy_('AI Lab: sai mật khẩu quản trị', '', 'Quản trị', ''); return { ok: false, error: 'Mật khẩu quản trị viên không đúng.' }; }
    nhatKy_('AI Lab: quản trị viên đăng nhập', '', 'Quản trị', '');
    return { ok: true, admin: true, ten: 'Quản trị viên', goi: 'AI5', cacGoi: LAB_GOI.slice(), hetHan: Date.now() + LAB.PHIEN_NGAY * 864e5, hanHoc: '', khoa: labCapKhoa_(LAB_GOI) };
  }
  const ma = String(d.ma || '').toUpperCase().replace(/\s+/g, ''), sdt = sdtKey_(d.sdt);
  if (!/^SP\d{12}-\d{4}$/.test(ma) || !/^0\d{9,10}$/.test(sdt)) return { ok: false, error: 'Mã đăng ký hoặc số điện thoại chưa đúng dạng.' };
  if (labSai_(sdt) >= LAB.SAI_TOI_DA) return { ok: false, error: 'Sai quá nhiều lần. Thử lại sau 1 giờ.' };
  const rows = dongDK_().rows;
  const khop = rows.filter(r => String(r[DC['Mã đăng ký']]).toUpperCase() === ma && sdtKey_(r[DC['SĐT']]) === sdt)[0];
  if (!khop) { labSai_(sdt, true); nhatKy_('AI Lab: đăng nhập sai', ma, sdt, 'không khớp mã + SĐT'); return { ok: false, error: 'Không tìm thấy Mã đăng ký này với số điện thoại đã nhập.' }; }
  const st = khop[DC['Trạng thái TT']];
  if (st !== 'Đã CK') {
    if (st === 'Huỷ' || /^Huỷ/.test(st) || st === 'Đã hoàn tiền') return { ok: false, error: 'Đăng ký này đã huỷ hoặc đã hoàn tiền nên không còn quyền xem bài.' };
    return { ok: false, error: 'Đăng ký chưa ghi nhận thanh toán. Hệ thống tự đối soát vài phút sau khi tiền về; đã chuyển quá 30 phút thì gọi ' + DK.HOTLINE + '.' };
  }
  const homNay = homNay_(), hetHanDong = r => { const cuoi = buoi_(r).filter(String).sort().pop(); return cuoi ? congNgay_(cuoi, LAB.CONG_NGAY) : ''; };
  const conHan = rows.filter(r => sdtKey_(r[DC['SĐT']]) === sdt && r[DC['Trạng thái TT']] === 'Đã CK' && LAB_MO[r[DC['Gói']]] && hetHanDong(r) >= homNay);
  if (!conHan.length) {
    const het = hetHanDong(khop);
    return { ok: false, error: 'Khoá học đã hết hạn' + (het ? ' ngày ' + het.split('-').reverse().join('/') : '') + '. Cần xem lại bài, gọi SPAI ' + DK.HOTLINE + '.' };
  }
  const mua = conHan.map(r => r[DC['Gói']]), goi = LAB_GOI.filter(g => mua.indexOf(g) >= 0)[0];
  const cacGoi = LAB_GOI.filter(g => mua.some(m => LAB_MO[m].indexOf(g) >= 0)).reverse();
  const hanHoc = conHan.map(hetHanDong).sort().pop();
  const cuoiNgay = Date.parse(hanHoc + 'T23:59:59+07:00');
  nhatKy_('AI Lab: học viên đăng nhập', ma, sdt, 'gói ' + goi + ' · hạn ' + hanHoc);
  return { ok: true, admin: false, ten: khop[DC['Họ tên']], goi: goi, cacGoi: cacGoi, hanHoc: hanHoc,
           hetHan: Math.min(Date.now() + LAB.PHIEN_NGAY * 864e5, cuoiNgay), khoa: labCapKhoa_(cacGoi) };
}

