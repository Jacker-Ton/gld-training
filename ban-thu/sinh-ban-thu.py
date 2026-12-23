#!/usr/bin/env python3
"""Sinh bản thử của trang đăng ký (không nối máy chủ thật, không có số tài khoản nhận tiền).
Chạy:  python3 ban-thu/sinh-ban-thu.py <thư mục xuất>"""
import os, re, shutil, sys
GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DICH = os.path.abspath(sys.argv[1])
JS = open(os.path.join(GOC, "ban-thu", "gia-lap.js"), encoding="utf-8").read()
shutil.rmtree(DICH, ignore_errors=True)
shutil.copytree(os.path.join(GOC, "assets"), os.path.join(DICH, "assets"))
for ten in ("index.html", "phan-lop/index.html", "dang-ky/index.html"):
    s = open(os.path.join(GOC, ten), encoding="utf-8").read()
    s = re.sub(r'API_URL:"https://script\.google\.com[^"]*"', 'API_URL:"may-chu-gia"', s)
    s = s.replace('account:"0974393727",name:"TON BINH TINH"', 'account:"0000000000",name:"BẢN THỬ, KHÔNG CHUYỂN TIỀN"')
    s = s.replace("text:vietqr(S.pay.memo,S.pay.fee)", 'text:"BAN THU - KHONG CHUYEN TIEN"')
    s = s.replace("</head>", '<meta name="robots" content="noindex"><script>' + JS + "</script></head>", 1)
    # chặn nhầm: bản thử không được còn đường nối thật
    for cam in ("script.google.com", "0974393727", "TON BINH TINH"):
        if cam in s: sys.exit(f"LỖI: {ten} bản thử còn chứa {cam}")
    os.makedirs(os.path.dirname(os.path.join(DICH, ten)), exist_ok=True)
    open(os.path.join(DICH, ten), "w", encoding="utf-8").write(s)
print("Đã sinh bản thử trang đăng ký →", DICH)
