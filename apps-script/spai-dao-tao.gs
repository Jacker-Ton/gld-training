/**
 * SPAI — Đào tạo AI Agent: (1) lưu kết quả Bài test xếp lớp (https://ai-practical.acgentic.com/phan-lop/)
 *        (2) đăng ký + thanh toán theo gói BB / P2P / 2M (https://ai-practical.acgentic.com/dang-ky/) — phần cuối tệp.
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
const GOI = ['BB', 'P2P', '2M'];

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
  return json_({ ok: true, dichVu: 'SPAI test xếp lớp + đăng ký gói' });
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
 * PHẦN 2 — ĐĂNG KÝ + THANH TOÁN THEO GÓI BB / P2P / 2M
 * Chính sách BOSS duyệt 07/12/2026 (chọn (a) cả 16 mục — SPAI-gia-va-diem-hoa-von-dao-tao.md mục 7.3):
 *  - TK nhận: MB 0974393727 TON BINH TINH, tự đối soát qua SePay (token riêng của dự án này, Script Properties).
 *  - 6 lớp: T2 BB-A · T3 P2P-A · T4 2M-A · T5 BB-B · T6 P2P-B · T7 2M-B, 21:00–22:30, học online Jitsi Meet.
 *  - Sĩ số tối đa: BB 10 · P2P 8 · 2M 6. Khai giảng cuốn chiếu: 4 buổi liên tiếp từ buổi đầu khách chọn.
 *  - Không giữ chỗ khi chưa CK; quá 24 giờ chưa CK tự huỷ. Chỉ đăng ký "Đã CK" mới chiếm chỗ.
 *  - Giá ưu đãi đến hết 31/12/2026 (theo ngày đăng ký), sau đó giá gốc. Học tháng tiếp: giữ lớp + giữ giá đang học,
 *    email nhắc trước buổi 4 ba ngày.
 *  - Bắt buộc có kết quả test (≤ 30 ngày) trước khi đăng ký; chọn gói cao hơn gợi ý: cho học, chỉ cảnh báo (ở trang web).
 *  - Hoàn 100% nếu báo trước buổi 1; sau buổi 1 không hoàn, được chuyển lớp trong tháng (BOSS xử lý tay trong Sheet).
 *  - Mỗi lớp một nhóm Zalo (tab "Nhóm Zalo"). Ô "Cần hoá đơn" + MST, BOSS xuất tay. Đứng tên SPAI.
 *
 * GET  ?action=test&q=<SĐT hoặc mã test>   → kết quả test gần nhất còn hạn {goi, ma, ngay}
 * GET  ?action=lich&lop=BB-A                → các ngày bắt đầu có thể chọn + số chỗ đã có
 * GET  ?action=tiep&id=<mã đăng ký>         → thông tin đăng ký tháng tiếp (giữ lớp + giá)
 * GET  ?action=status&id=<mã đăng ký>       → PENDING / PAID / PAID_HOLD / CANCELLED (+ link Zalo khi đã CK)
 * POST {action:'dangky', ...}               → ghi tab "Đăng ký", trả {id, memo, fee, dates}
 * POST {action:'paid', id}                  → khách báo đã CK → "Khách báo đã CK – chờ đối soát" + email BOSS
 * ===================================================================================================== */
const DK = {
  TAB: 'Đăng ký', ZALO_TAB: 'Nhóm Zalo', NHATKY_TAB: 'Nhật ký',
  GIO: '21:00', GIO_HET: '22:30',
  BANK: { account: '0974393727', name: 'TON BINH TINH', label: 'MB Bank' },
  HET_UU_DAI: '2026-12-31',
  GIA: { BB: { tc: 2000000, ud: 1600000, ten: 'Basic Begin', max: 10 },
         P2P: { tc: 3500000, ud: 3200000, ten: 'Project Practice Pro', max: 8 },
         '2M': { tc: 5000000, ud: 4800000, ten: 'Master Mind', max: 6 } },
  LOP: [ { ma: 'BB-A', goi: 'BB', thu: 1 }, { ma: 'P2P-A', goi: 'P2P', thu: 2 }, { ma: '2M-A', goi: '2M', thu: 3 },
         { ma: 'BB-B', goi: 'BB', thu: 4 }, { ma: 'P2P-B', goi: 'P2P', thu: 5 }, { ma: '2M-B', goi: '2M', thu: 6 } ],
  SO_TUAN_CHON: 6,             // trang hiện 6 ngày bắt đầu gần nhất của mỗi lớp
  TEST_NGAY: 30, HOLD_GIO: 24, NHAC_TRUOC_NGAY: 3,
  JITSI: 'https://meet.jit.si/SPAI-AIAgent-',
  TRANG: 'https://ai-practical.acgentic.com/dang-ky/',
  BOSS_EMAIL: 'jackton6487@gmail.com', TEN_GUI: 'SPAI · Đào tạo AI Agent', HOTLINE: '0974 393 727',
  DON_VI: 'Công ty TNHH Giải Pháp Công Nghệ SPAI',
  STATUS: ['Chờ chuyển khoản', 'Khách báo đã CK – chờ đối soát', 'Đã CK', 'Huỷ', 'Huỷ – quá 24h chưa CK', 'Đã hoàn tiền'],
  COT: ['Thời điểm (VN)', 'Mã đăng ký', 'Họ tên', 'SĐT', 'Email', 'Tên DN', 'Cần hoá đơn', 'MST', 'Địa chỉ DN',
        'Gói', 'Gói gợi ý (test)', 'Mã test', 'Lớp', 'Buổi 1', 'Buổi 2', 'Buổi 3', 'Buổi 4', 'Học phí (đ)', 'Loại giá',
        'Nội dung CK', 'Trạng thái TT', 'Email đã gửi', 'Đã nhắc tháng sau', 'Gia hạn từ', 'Ghi chú đối soát', 'Ghi chú'],
  NK_COT: ['Thời điểm (VN)', 'Hành động', 'Mã đăng ký', 'Tác nhân', 'Chi tiết']
};
const DC = {}; DK.COT.forEach((h, i) => DC[h] = i);
const HANG = { BB: 1, P2P: 2, '2M': 3 };
const THU_VN = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/* ---------- cài đặt (gọi từ caiDat) ---------- */
function caiDatDangKy_(ss) {
  let sh = ss.getSheetByName(DK.TAB);
  if (!sh) {
    sh = ss.insertSheet(DK.TAB);
    sh.getRange(1, 1, 1000, DK.COT.length).setNumberFormat('@');          // mọi ô là chữ: giữ số 0 SĐT, ngày không bị đổi
    sh.getRange(1, 1, 1, DK.COT.length).setValues([DK.COT]).setFontWeight('bold').setBackground('#070E1C').setFontColor('#FFD45C');
    sh.setFrozenRows(1);
    sh.getRange(2, DC['Trạng thái TT'] + 1, 999, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(DK.STATUS, true).setAllowInvalid(false).build());
  }
  let z = ss.getSheetByName(DK.ZALO_TAB);
  if (!z) {
    z = ss.insertSheet(DK.ZALO_TAB);
    z.getRange(1, 1, 8, 2).setValues([['Lớp', 'Link nhóm Zalo (https://zalo.me/g/...)']].concat(DK.LOP.map(l => [l.ma, ''])).concat([['Mặc định', '']]));
    z.getRange(1, 1, 1, 2).setFontWeight('bold');
  }
  let nk = ss.getSheetByName(DK.NHATKY_TAB);
  if (!nk) { nk = ss.insertSheet(DK.NHATKY_TAB); nk.appendRow(DK.NK_COT); nk.getRange(1, 1, 1, DK.NK_COT.length).setFontWeight('bold'); }
  // Trigger: xoá bản cũ của chính các hàm này rồi tạo lại (chạy caiDat nhiều lần không bị nhân đôi)
  const can = ['syncSePay', 'tuHuy', 'nhacThangSau', 'khiSuaSheet'];
  ScriptApp.getProjectTriggers().forEach(t => { if (can.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncSePay').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('tuHuy').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('nhacThangSau').timeBased().atHour(9).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('khiSuaSheet').forSpreadsheet(ss).onEdit().create();
}

/* Chạy tay 1 lần: dán token SePay vào giữa hai dấu nháy, bấm Chạy, rồi XOÁ token khỏi mã và lưu lại. */
function caiTokenSePay() {
  const token = '';
  if (!token) throw new Error('Dán token SePay vào biến token trước khi chạy');
  PropertiesService.getScriptProperties().setProperty('SEPAY_TOKEN', token.trim());
  const r = syncSePay();
  Logger.log('Kết quả đối soát thử: ' + JSON.stringify(r));
}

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
const lopCua_ = ma => DK.LOP.filter(l => l.ma === ma)[0] || null;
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
const buoi_ = row => [row[DC['Buổi 1']], row[DC['Buổi 2']], row[DC['Buổi 3']], row[DC['Buổi 4']]].map(ngayKey_);
const giaHienTai_ = goi => homNay_() <= DK.HET_UU_DAI ? { fee: DK.GIA[goi].ud, loai: 'Ưu đãi' } : { fee: DK.GIA[goi].tc, loai: 'Giá gốc' };

/* Số học viên ĐÃ CK của một lớp ở từng ngày học */
function daCo_(rows, lop) {
  const n = {};
  rows.forEach(r => { if (r[DC['Lớp']] === lop && r[DC['Trạng thái TT']] === 'Đã CK') buoi_(r).forEach(d => n[d] = (n[d] || 0) + 1); });
  return n;
}
/* Ngày bắt đầu hợp lệ: đúng thứ của lớp, từ ngày mai trở đi, trong SO_TUAN_CHON tuần tới */
function ngayBatDau_(lop) {
  const l = lopCua_(lop), out = []; let d = congNgay_(homNay_(), 1);
  while (thuCua_(d) !== l.thu) d = congNgay_(d, 1);
  for (let i = 0; i < DK.SO_TUAN_CHON; i++) out.push(congNgay_(d, 7 * i));
  return out;
}
const bonBuoi_ = d0 => [0, 7, 14, 21].map(k => congNgay_(d0, k));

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

/* ---------- GET ---------- */
function dangKyGet_(p) {
  if (p.action === 'test') {
    const t = timTest_(p.q);
    if (!t) return { ok: false, error: 'KHONG_CO_TEST' };
    if (t.hetHan) return { ok: false, error: 'TEST_HET_HAN', ngay: t.ngay };
    return { ok: true, goi: t.goi, ma: t.ma, ngay: t.ngay };
  }
  if (p.action === 'lich') {
    const l = lopCua_(p.lop); if (!l) return { ok: false, error: 'Lớp không hợp lệ' };
    const n = daCo_(dongDK_().rows, l.ma), max = DK.GIA[l.goi].max;
    return { ok: true, lop: l.ma, max: max, gia: giaHienTai_(l.goi), ngay: ngayBatDau_(l.ma).map(d => {
      const b = bonBuoi_(d), con = Math.min.apply(null, b.map(x => max - (n[x] || 0)));
      return { batDau: d, buoi: b, con: Math.max(0, con) }; }) };
  }
  if (p.action === 'tiep') {
    const f = timDK_(p.id); if (!f) return { ok: false, error: 'NOT_FOUND' };
    const r = f.row;
    if (r[DC['Trạng thái TT']] !== 'Đã CK') return { ok: false, error: 'Đăng ký này chưa thanh toán nên chưa gia hạn được' };
    const d0 = congNgay_(buoi_(r)[3], 7);
    return { ok: true, goi: r[DC['Gói']], lop: r[DC['Lớp']], fee: soTien_(r[DC['Học phí (đ)']]), batDau: d0, buoi: bonBuoi_(d0), tu: r[DC['Mã đăng ký']] };
  }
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
  if (out.status === 'PAID') { const z = linkZalo_(f.row[DC['Lớp']]); if (z) out.zalo = z; }
  return out;
}

/* ---------- POST ---------- */
function dangKyPost_(d) {
  if (d.action === 'paid') return khachBaoCK_(String(d.id || ''));
  if (d.action !== 'dangky') return { ok: false, error: 'Sai hành động' };
  const ten = chu_(d.ten, 80), email = String(d.email || '').trim().toLowerCase().slice(0, 120), sdt = chuanSdt_(d.sdt);
  if (ten.length < 2) return { ok: false, error: 'Thiếu họ tên' };
  if (!/^0\d{9,10}$/.test(sdt)) return { ok: false, error: 'Số điện thoại không đúng' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Email không đúng' };
  const hd = !!d.hoaDon, mst = String(d.mst || '').replace(/[^\d-]/g, '').slice(0, 14);
  if (hd && !/^\d{10}(-\d{3})?$/.test(mst)) return { ok: false, error: 'MST phải có 10 số (hoặc 10 số-3 số)' };
  if (hd && chu_(d.tenDN, 150).length < 2) return { ok: false, error: 'Cần hoá đơn thì phải có tên doanh nghiệp' };
  if (hd && chu_(d.diaChi, 200).length < 5) return { ok: false, error: 'Cần hoá đơn thì phải có địa chỉ doanh nghiệp' };

  let goi, lop, fee, loai, d0, test = { goi: '', ma: '' }, tu = '';
  if (d.tiep) {                                                              // học tháng tiếp: giữ lớp + giữ giá
    const t = dangKyGet_({ action: 'tiep', id: d.tiep });
    if (!t.ok) return t;
    goi = t.goi; lop = t.lop; fee = t.fee; loai = 'Giữ giá tháng trước'; d0 = t.batDau; tu = t.tu;
  } else {
    const t = timTest_(d.maTest || sdt);
    if (!t) return { ok: false, error: 'KHONG_CO_TEST' };
    if (t.hetHan) return { ok: false, error: 'TEST_HET_HAN' };
    test = t;
    const l = lopCua_(d.lop); if (!l || l.goi !== d.goi) return { ok: false, error: 'Lớp không thuộc gói đã chọn' };
    if (ngayBatDau_(l.ma).indexOf(d.batDau) < 0) return { ok: false, error: 'Ngày bắt đầu không hợp lệ, vui lòng chọn lại' };
    goi = l.goi; lop = l.ma; d0 = d.batDau; const g = giaHienTai_(goi); fee = g.fee; loai = g.loai;
  }
  const buoi = bonBuoi_(d0), max = DK.GIA[goi].max;

  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const t = dongDK_(), n = daCo_(t.rows, lop);
    const day = buoi.filter(x => (n[x] || 0) >= max);
    if (day.length) return { ok: false, error: 'Lớp ' + lop + ' đã đủ ' + max + ' học viên ngày ' + day.join(', ') + '. Vui lòng chọn ngày khác.' };
    const trung = t.rows.filter(r => sdtKey_(r[DC['SĐT']]) === sdt && r[DC['Lớp']] === lop && buoi_(r)[0] === d0);
    const daTra = trung.filter(r => r[DC['Trạng thái TT']] === 'Đã CK');
    if (daTra.length) return { ok: false, error: 'Số ' + sdt + ' đã đăng ký và thanh toán lớp ' + lop + ' bắt đầu ' + d0 + ' (mã ' + daTra[0][DC['Mã đăng ký']] + ').' };
    const cho = trung.filter(r => r[DC['Trạng thái TT']] === DK.STATUS[0] && Date.now() - tsVN_(r[0]) < DK.HOLD_GIO * 3600e3);
    if (cho.length) { const r = cho[cho.length - 1];
      return { ok: true, cu: true, id: r[DC['Mã đăng ký']], memo: r[DC['Nội dung CK']], fee: soTien_(r[DC['Học phí (đ)']]), lop: lop, goi: goi, buoi: buoi, at: tsVN_(r[0]) }; }
    const id = 'SP' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + '-' + ('000' + Math.floor(Math.random() * 1e4)).slice(-4);
    const memo = 'SP' + goi + lop.slice(-1) + d0.slice(8, 10) + d0.slice(5, 7) + '_' + sdt;
    const row = DK.COT.map(() => '');
    const dat = (k, v) => row[DC[k]] = v;
    dat('Thời điểm (VN)', bayGio_()); dat('Mã đăng ký', id); dat('Họ tên', ten); dat('SĐT', sdt); dat('Email', email);
    dat('Tên DN', chu_(d.tenDN, 150)); dat('Cần hoá đơn', hd ? 'Có' : ''); dat('MST', hd ? mst : ''); dat('Địa chỉ DN', hd ? chu_(d.diaChi, 200) : '');
    dat('Gói', goi); dat('Gói gợi ý (test)', test.goi); dat('Mã test', test.ma); dat('Lớp', lop);
    dat('Buổi 1', buoi[0]); dat('Buổi 2', buoi[1]); dat('Buổi 3', buoi[2]); dat('Buổi 4', buoi[3]);
    dat('Học phí (đ)', String(fee)); dat('Loại giá', loai); dat('Nội dung CK', memo); dat('Trạng thái TT', DK.STATUS[0]); dat('Gia hạn từ', tu);
    const moi = t.sh.getLastRow() + 1, vung = t.sh.getRange(moi, 1, 1, DK.COT.length);
    vung.setNumberFormat('@'); vung.setValues([row]);                       // đặt định dạng chữ rồi mới ghi → giữ số 0 SĐT, ngày dạng yyyy-MM-dd
    nhatKy_('Đăng ký mới', id, 'Khách (web)', lop + ' · ' + d0 + ' · ' + tien_(fee) + (tu ? ' · gia hạn từ ' + tu : ''));
    return { ok: true, id: id, memo: memo, fee: fee, lop: lop, goi: goi, buoi: buoi, at: Date.now() };
  } finally { lock.releaseLock(); }
}
function khachBaoCK_(id) {
  const f = timDK_(id); if (!f) return { ok: false, error: 'NOT_FOUND' };
  if (f.row[DC['Trạng thái TT']] === DK.STATUS[0]) {
    f.sh.getRange(f.r, DC['Trạng thái TT'] + 1).setValue(DK.STATUS[1]);
    nhatKy_('Khách báo đã CK', id, 'Khách (web)', '');
    baoBoss_('Khách báo đã chuyển khoản – ' + f.row[DC['Họ tên']], 'Mã ' + id + ' · lớp ' + f.row[DC['Lớp']] + ' · ' + tien_(soTien_(f.row[DC['Học phí (đ)']])) +
      ' · nội dung ' + f.row[DC['Nội dung CK']] + '.\nSePay sẽ tự đối soát trong vài phút; nếu tiền đã về mà chưa tự chốt, chọn "Đã CK" trong tab Đăng ký.');
  }
  return trangThai_(id);
}

/* ---------- đối soát SePay (trigger 5 phút + khi trang hỏi trạng thái) ---------- */
function syncSePay(choMs) {
  const P = PropertiesService.getScriptProperties(), token = P.getProperty('SEPAY_TOKEN');
  if (!token) return { ok: false, error: 'NO_TOKEN' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(typeof choMs === 'number' ? choMs : 30000)) return { ok: false, error: 'BUSY' };
  try {
    const tu = +P.getProperty('SEPAY_LAST_ID') || 0;
    const url = 'https://my.sepay.vn/userapi/transactions/list?account_number=' + DK.BANK.account + '&limit=200' +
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
        const mo = `SePay #${x.id} · ${tien_(tien)} · ${x.transaction_date} · "${x.transaction_content}"`;
        let hits = cho.filter(c => nd.indexOf(c.key) >= 0 && !c.xong);
        const dangCho = hits.filter(c => !/^Huỷ/.test(c.row[DC['Trạng thái TT']]));
        if (dangCho.length === 1) hits = dangCho;
        if (!hits.length) { if (/SP(BB|P2P|2M)[AB]\d{4}/.test(nd)) { nhatKy_('Tiền vào giống học phí SPAI nhưng không khớp đăng ký', '', 'SePay', mo); baoBoss_('CK không khớp đăng ký', mo + '\nKiểm tra tay trong tab Đăng ký.'); } return; }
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
    P.setProperty('SEPAY_LAST_ID', String(maxId)); P.deleteProperty('SEPAY_LOI_AT');
    return { ok: true, doc: txs.length, khop: khop };
  } catch (x) {
    nhatKy_('Lỗi đối soát SePay', '', 'Hệ thống', String(x));
    const last = +P.getProperty('SEPAY_LOI_AT') || 0;
    if (Date.now() - last > 6 * 3600e3) { P.setProperty('SEPAY_LOI_AT', String(Date.now())); baoBoss_('Đối soát SePay đang lỗi – chuyển sang đối soát tay', String(x)); }
    return { ok: false, error: String(x) };
  } finally { lock.releaseLock(); }
}

/* ---------- xác nhận + email ---------- */
function xacNhan_(sh, r) {
  const row = sh.getRange(r, 1, 1, DK.COT.length).getDisplayValues()[0], id = row[DC['Mã đăng ký']];
  if (row[DC['Email đã gửi']] === 'Đã gửi') return;
  const t = dongDK_(), n = daCo_(t.rows, row[DC['Lớp']]), max = DK.GIA[row[DC['Gói']]].max;
  const vuot = buoi_(row).filter(x => (n[x] || 0) > max);
  if (vuot.length) {                                                         // không giữ chỗ → hai người cùng CK có thể vượt sĩ số
    sh.getRange(r, DC['Email đã gửi'] + 1).setValue('Chưa gửi – vượt ' + max + ' học viên: ' + vuot.join(', '));
    nhatKy_('Vượt sĩ số – giữ email', id, 'Hệ thống', vuot.join(', '));
    baoBoss_('Vượt sĩ số – ' + row[DC['Họ tên']], 'Mã ' + id + ' đã CK nhưng lớp ' + row[DC['Lớp']] + ' ngày ' + vuot.join(', ') + ' vượt ' + max +
      ' học viên. Email xác nhận CHƯA gửi. Đổi ngày cho khách (sửa Buổi 1–4) rồi xoá ô "Email đã gửi" và chọn lại "Đã CK", hoặc hoàn tiền.');
    return;
  }
  let kq;
  try { guiXacNhan_(row); kq = 'Đã gửi'; } catch (x) { kq = 'Lỗi: ' + x.message; }
  sh.getRange(r, DC['Email đã gửi'] + 1).setValue(kq);
  nhatKy_(kq === 'Đã gửi' ? 'Gửi email xác nhận' : 'Lỗi gửi email xác nhận', id, 'Hệ thống', row[DC['Email']]);
}
function phong_(lop, d) { return DK.JITSI + lop.replace('-', '') + '-' + d.replace(/-/g, ''); }
function guiXacNhan_(row) {
  const lop = row[DC['Lớp']], goi = row[DC['Gói']], b = buoi_(row), id = row[DC['Mã đăng ký']], z = linkZalo_(lop);
  const ds = b.map((d, i) => `<tr><td style="padding:4px 10px 4px 0"><b>Buổi ${i + 1}</b></td><td>${ngayVN_(d)} · ${DK.GIO}–${DK.GIO_HET}</td><td style="padding-left:10px"><a href="${phong_(lop, d)}">Vào phòng học</a></td></tr>`).join('');
  const html = `<div style="font:15px/1.6 Georgia,serif;color:#111;max-width:560px">
    <p>Chào ${esc_(row[DC['Họ tên']])},</p>
    <p>SPAI đã nhận học phí <b>${tien_(soTien_(row[DC['Học phí (đ)']]))}</b>. Bạn đã có chỗ ở lớp <b>${lop}</b> — gói <b>${goi} · ${DK.GIA[goi].ten}</b>, học online qua Jitsi Meet (trình duyệt hoặc điện thoại, không cần cài phần mềm).</p>
    <table style="border-collapse:collapse">${ds}</table>
    ${z ? `<p><b>Vào nhóm Zalo của lớp:</b> <a href="${z}">${z}</a></p>` : `<p>SPAI sẽ gửi link nhóm Zalo của lớp trước buổi 1.</p>`}
    <p>Tệp lịch đính kèm: mở để thêm 4 buổi vào lịch điện thoại / Google Calendar.</p>
    <p style="color:#555;font-size:13px">Mã đăng ký ${id} · Nội dung CK ${esc_(row[DC['Nội dung CK']])}<br>
    Huỷ trước buổi 1: hoàn 100% học phí. Sau buổi 1: không hoàn, được chuyển sang lớp khác trong tháng.<br>
    Trước buổi 4 ba ngày SPAI sẽ gửi email để bạn đóng tiếp tháng sau, giữ nguyên lớp và mức học phí.<br>
    Hỗ trợ: ${DK.HOTLINE} · ${DK.DON_VI}</p></div>`;
  const opt = { name: DK.TEN_GUI, replyTo: DK.BOSS_EMAIL, htmlBody: html, attachments: [Utilities.newBlob(ics_(row), 'text/calendar', 'SPAI-' + lop + '.ics')] };
  MailApp.sendEmail(row[DC['Email']], 'SPAI · Xác nhận lớp ' + lop + ' bắt đầu ' + ngayVN_(b[0]), 'Bản xem dạng HTML.', opt);
}
function ics_(row) {
  const lop = row[DC['Lớp']], id = row[DC['Mã đăng ký']];
  const t = (d, h) => d.replace(/-/g, '') + 'T' + h.replace(':', '') + '00';
  const ev = buoi_(row).map((d, i) => ['BEGIN:VEVENT', 'UID:' + id + '-' + (i + 1) + '@spai', 'DTSTAMP:' + Utilities.formatDate(new Date(), 'UTC', "yyyyMMdd'T'HHmmss'Z'"),
    'DTSTART;TZID=Asia/Ho_Chi_Minh:' + t(d, DK.GIO), 'DTEND;TZID=Asia/Ho_Chi_Minh:' + t(d, DK.GIO_HET),
    'SUMMARY:SPAI ' + lop + ' – buổi ' + (i + 1), 'LOCATION:' + phong_(lop, d), 'END:VEVENT'].join('\r\n'));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SPAI//Dao tao AI Agent//VI'].concat(ev).concat(['END:VCALENDAR']).join('\r\n');
}
function linkZalo_(lop) {
  const z = so_().getSheetByName(DK.ZALO_TAB); if (!z || z.getLastRow() < 2) return '';
  const rows = z.getRange(2, 1, z.getLastRow() - 1, 2).getDisplayValues(), ok = l => /^https:\/\/zalo\.me\/\S+$/i.test(String(l).trim());
  const chon = k => { const r = rows.filter(x => String(x[0]).trim().toUpperCase() === k.toUpperCase() && ok(x[1]))[0]; return r ? String(r[1]).trim() : ''; };
  return chon(lop) || chon('Mặc định');
}
const esc_ = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- BOSS sửa tay trong Sheet: chọn "Đã CK" → gửi xác nhận (trigger onEdit cài trong caiDat) ---------- */
function khiSuaSheet(e) {
  try {
    const sh = e.range.getSheet(); if (sh.getName() !== DK.TAB) return;
    const cot = DC['Trạng thái TT'] + 1;
    if (e.range.getColumn() > cot || e.range.getLastColumn() < cot) return;
    for (let i = 0; i < e.range.getNumRows(); i++) {
      const r = e.range.getRow() + i; if (r < 2) continue;
      const v = sh.getRange(r, cot).getDisplayValue();
      nhatKy_('BOSS đổi trạng thái → ' + v, sh.getRange(r, DC['Mã đăng ký'] + 1).getDisplayValue(), 'Sheet (tay)', '');
      if (v === 'Đã CK') xacNhan_(sh, r);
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

/* ---------- nhắc đóng tháng sau: trước buổi 4 ba ngày (trigger 9:00 hằng ngày) ---------- */
function nhacThangSau() {
  const t = dongDK_(), hom = homNay_(); let n = 0;
  t.rows.forEach((row, i) => {
    if (row[DC['Trạng thái TT']] !== 'Đã CK' || row[DC['Đã nhắc tháng sau']]) return;
    const b4 = buoi_(row)[3]; if (!b4 || congNgay_(b4, -DK.NHAC_TRUOC_NGAY) > hom || b4 < hom) return;
    const id = row[DC['Mã đăng ký']], lop = row[DC['Lớp']], d0 = congNgay_(b4, 7), link = DK.TRANG + '?tiep=' + encodeURIComponent(id);
    const html = `<div style="font:15px/1.6 Georgia,serif;color:#111;max-width:560px"><p>Chào ${esc_(row[DC['Họ tên']])},</p>
      <p>Buổi 4 của lớp <b>${lop}</b> là ${ngayVN_(b4)}. Để học tiếp tháng sau từ <b>${ngayVN_(d0)}</b>, giữ nguyên lớp và mức học phí <b>${tien_(soTien_(row[DC['Học phí (đ)']]))}</b>, bấm:</p>
      <p><a href="${link}" style="display:inline-block;background:#FFD45C;color:#070E1C;padding:10px 16px;text-decoration:none;font-weight:bold">Đăng ký học tiếp</a></p>
      <p style="color:#555;font-size:13px">Không học tiếp thì bỏ qua email này. Hỗ trợ: ${DK.HOTLINE} · ${DK.DON_VI}</p></div>`;
    let kq;
    try { MailApp.sendEmail(row[DC['Email']], 'SPAI · Học tiếp lớp ' + lop + ' từ ' + ngayVN_(d0), 'Bản xem dạng HTML.', { name: DK.TEN_GUI, replyTo: DK.BOSS_EMAIL, htmlBody: html }); kq = 'Đã nhắc ' + hom; n++; }
    catch (x) { kq = 'Lỗi: ' + x.message; }
    t.sh.getRange(i + 2, DC['Đã nhắc tháng sau'] + 1).setValue(kq);
    nhatKy_('Nhắc đóng tháng sau', id, 'Hệ thống', kq);
  });
  return n;
}

/* =====================================================================================================
 * PHẦN 3 — CỔNG ĐĂNG NHẬP AI LAB (https://ai-lab.acgentic.com)
 * BOSS duyệt 08/12/2026 phương án A + cả 9 mục (a):
 *  1. Học viên đăng nhập bằng Mã đăng ký + SĐT đã đăng ký (dòng tab "Đăng ký" có Trạng thái TT = "Đã CK").
 *  2. Gói cao xem được gói thấp: 2M → 2M, P2P, BB · P2P → P2P, BB · BB → BB.
 *  3. Hạn xem: từ lúc chuyển khoản đến Buổi 4 + 7 ngày; đóng tháng sau (dòng "Đã CK" mới cùng SĐT) thì tự kéo dài.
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
const LAB_GOI = ['BB', 'P2P', '2M'];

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
    return { ok: true, admin: true, ten: 'Quản trị viên', goi: '2M', cacGoi: LAB_GOI.slice(), hetHan: Date.now() + LAB.PHIEN_NGAY * 864e5, hanHoc: '', khoa: labCapKhoa_(LAB_GOI) };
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
  const homNay = homNay_(), hetHanDong = r => { const b = buoi_(r), b4 = b[3] || (b[0] ? congNgay_(b[0], 21) : ''); return b4 ? congNgay_(b4, LAB.CONG_NGAY) : ''; };
  const conHan = rows.filter(r => sdtKey_(r[DC['SĐT']]) === sdt && r[DC['Trạng thái TT']] === 'Đã CK' && HANG[r[DC['Gói']]] && hetHanDong(r) >= homNay);
  if (!conHan.length) {
    const het = hetHanDong(khop);
    return { ok: false, error: 'Khoá học đã hết hạn' + (het ? ' ngày ' + het.split('-').reverse().join('/') : '') + '. Đóng học phí tháng tiếp tại ' + DK.TRANG + ' để mở lại bài.' };
  }
  const hang = Math.max.apply(null, conHan.map(r => HANG[r[DC['Gói']]]));
  const goi = LAB_GOI[hang - 1], cacGoi = LAB_GOI.slice(0, hang);
  const hanHoc = conHan.map(hetHanDong).sort().pop();
  const cuoiNgay = Date.parse(hanHoc + 'T23:59:59+07:00');
  nhatKy_('AI Lab: học viên đăng nhập', ma, sdt, 'gói ' + goi + ' · hạn ' + hanHoc);
  return { ok: true, admin: false, ten: khop[DC['Họ tên']], goi: goi, cacGoi: cacGoi, hanHoc: hanHoc,
           hetHan: Math.min(Date.now() + LAB.PHIEN_NGAY * 864e5, cuoiNgay), khoa: labCapKhoa_(cacGoi) };
}

