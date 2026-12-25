/* BẢN THỬ trang đăng ký: chặn mọi lệnh gọi máy chủ thật, trả dữ liệu giả ngay trong trình duyệt.
   Không ghi Sheet, không gửi email, không có số tài khoản. Chỉ sinh-ban-thu.py nhúng tệp này; bản chính không dùng. */
(function(){
  var that=window.fetch.bind(window),DB="spaiThu:dk",tu=function(n){return new Date(Date.now()+(7*36e5)+n*864e5).toISOString().slice(0,10)};
  function tra(o){return new Promise(function(r){setTimeout(function(){r(new Response(JSON.stringify(o),{headers:{"Content-Type":"application/json"}}))},350)})}
  window.fetch=function(u,o){
    u=String(u&&u.url||u);if(u.indexOf("may-chu-gia")<0)return that(u,o);
    if(!o||o.method!=="POST"){var q=new URL(u,location.href).searchParams,a=q.get("action");
      if(a==="lich5"){var ban={};ban[tu(3)]=[[0,1440,2]];ban[tu(5)]=[[0,1440,1],[1200,1320,1]];ban[tu(7)]=[[0,1440,2]];ban[tu(12)]=[[840,960,2]];var cuoi=new Date(tu(42)+"T00:00:00Z");cuoi.setUTCMonth(cuoi.getUTCMonth()+1);
        return tra({ok:true,gia:{CN:3500000,DN:7300000},gio:Array.from({length:13},function(_,i){return ("0"+(i+8)).slice(-2)+":00"}),lopToiDa:10,khung:[1,2,3,4,5,6,0].reduce(function(o,t){return o.concat(["14:00","20:00"].map(function(g){return {thu:t,gio:g,moi:t!==3,lop:t===3&&g==="20:00"?["Mới bắt đầu"]:[]}}))},[]),phut:120,moiNgay:2,tu:tu(1),den:tu(42),cuoi:cuoi.toISOString().slice(0,10),ban:ban})}
      if(a==="status"){var d=JSON.parse(localStorage.getItem(DB)||"{}");return tra(d.bao&&Date.now()-d.bao>5000?Object.assign({ok:true,status:"PAID"},d.lop):{ok:true,status:"PENDING"})}
      return tra({ok:false,error:"Bản thử không có chức năng này"})}
    var b=JSON.parse(o.body),duoi=String(Math.floor(Math.random()*9000)+1000);
    if(b.action==="test")return tra({ok:true,ma:"T"+tu(0).replace(/-/g,"").slice(2)+"120000"+duoi.slice(2)});
    if(b.action==="dangky"){var g=b.khung&&b.khung[0],lich=g?[0,1,2,3,4].map(function(i){for(var n=7;;n++)if(new Date(tu(n)+"T00:00:00Z").getUTCDay()===g.thu)return tu(n+7*i)}):null;localStorage.setItem(DB,JSON.stringify(g?{lop:{lop:"CN-000001-"+lich[0].split("-").reverse().join(""),buoi:lich,gio:lich.map(function(){return g.gio})}}:{}));return tra({ok:true,id:"SP"+tu(0).replace(/-/g,"").slice(2)+"120000-"+duoi,memo:"BAN THU",fee:b.loai==="DN"?7300000:3500000,goi:"AI5",loai:b.loai,soNguoi:b.soNguoi,buoi:g?[]:b.buoi.map(function(x){return x.ngay}),gio:g?[]:b.buoi.map(function(x){return x.gio}),duKien:g?{buoi:lich,gio:lich.map(function(){return g.gio}),trinhDo:"Mới bắt đầu"}:undefined,at:Date.now()})}
    if(b.action==="paid"){localStorage.setItem(DB,JSON.stringify(Object.assign(JSON.parse(localStorage.getItem(DB)||"{}"),{bao:Date.now()})));return tra({ok:true,status:"PENDING"})}
    return tra({ok:false,error:"Bản thử không có chức năng này"})};
  document.addEventListener("DOMContentLoaded",function(){var d=document.createElement("div");
    d.style.cssText="position:sticky;top:0;z-index:99;background:#FF8A7A;color:#070E1C;font:700 14px/1.4 sans-serif;padding:8px 12px;text-align:center";
    d.textContent="BẢN THỬ: không gửi dữ liệu, KHÔNG chuyển tiền thật.";document.body.prepend(d)});
})();
