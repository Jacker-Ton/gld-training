/**
 * SPAI — Lưu kết quả Bài test xếp lớp (https://ai-practical.acgentic.com/phan-lop/) vào Google Sheet.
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

function doGet() { return json_({ ok: true, dichVu: 'SPAI test xếp lớp' }); }

function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json_({ ok: false, error: 'Dữ liệu không đọc được' }); }
  if (d.website) return json_({ ok: true, ma: '' });              // bẫy bot: ô ẩn có chữ → bỏ qua, không ghi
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
