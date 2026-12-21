/* Tài khoản cửa hàng: checklist theo giờ hạn (treo + cảnh báo) và bảng việc tồn đọng. */
(function(){
'use strict';
var TZ='Asia/Ho_Chi_Minh',WIN=3;
var DEF=[ /* [id, hạn (giờ kết thúc khung), khung giờ, việc] theo bảng CHECK LIST CH */
  ['g01','06:00','5H-6H',"Mở đèn pha, đèn bảng hiệu cửa hàng"],
  ['g02','06:00','5H-6H',"Kiểm tra nguyên liệu, chuẩn bị nguyên liệu bán hàng"],
  ['g03','06:00','5H-6H',"Sắp xếp bàn ghế (nếu có)"],
  ['g04','06:00','5H-6H',"Nhân bánh sẵn chuẩn bị giờ cao điểm"],
  ['g05','06:00','5H-6H',"Dọn dẹp phía trước mặt tiền cửa hàng (rác...)"],
  ['g06','06:00','5H-6H',"Kiểm tra khởi động máy nhận đơn"],
  ['g07','06:00','5H-6H',"Chuẩn bị tác phong, công cụ dụng cụ bán hàng"],
  ['g08','07:00','6H-7H',"Tập trung bán hàng, order ngoài (mang bộ đàm)"],
  ['g09','07:30','7H-7H30',"Tắt đèn pha và đèn bảng hiệu, chụp hình cửa hàng gửi lên nhóm"],
  ['g10','09:00','7H-9H',"Kiểm tra máy POS (complain sao), dưới 4 sao báo cáo quản lý, CHP"],
  ['g11','09:00','7H-9H',"Vệ sinh tủ giữ nhiệt (lau bụi) và tủ trưng bày (nếu có)"],
  ['g12','09:00','7H-9H',"Vệ sinh khu vực làm bánh"],
  ['g13','09:00','7H-9H',"Vệ sinh khu vực chiên đồ"],
  ['g14','09:00','7H-9H',"Quét nhà, lau nhà, vệ sinh mặt tiền (quét rác, lau bảng hiệu di động)"],
  ['g15','09:00','7H-9H',"Sắp xếp lại nguyên vật liệu và vệ sinh CCDC bán hàng"],
  ['g16','09:00','7H-9H',"Vệ sinh, sắp xếp ngăn nắp bàn ghế"],
  ['g17','09:00','7H-9H',"Kiểm kê NVL và chốt sổ ca 1"],
  ['g18','09:30','9H-9H30',"Xả nước trong thùng đá"],
  ['g19','09:30','9H-9H30',"Nhập hàng tùy khu vực"],
  ['g20','09:30','9H-9H30',"Giặt khăn giao ca"],
  ['g21','12:00','9H30-12H',"Vệ sinh bồn lọc dầu (nếu có)"],
  ['g22','12:00','9H30-12H',"Bỏ giấy vào bịch (doanh thu trên 250 triệu)"],
  ['g23','12:00','9H30-12H',"Gấp hộp (100 hộp) tùy màu"],
  ['g24','12:00','9H30-12H',"Fill và kiểm tra nguyên vật liệu chuẩn bị cho ca sau"],
  ['g25','12:00','9H30-12H',"Fill tương và bàn giao ca"],
  ['g26','15:00','12H-15H',"Nhập hàng"],
  ['g27','15:00','12H-15H',"Vớt cặn hoặc thay dầu"],
  ['g28','15:00','12H-15H',"Nhặt rau"],
  ['g29','15:00','12H-15H',"Cắt bánh"],
  ['g30','15:00','12H-15H',"Bỏ giấy vào bịch"],
  ['g31','16:30','15H-16H30',"Chuẩn bị nguyên liệu chiên đồ"],
  ['g32','16:30','15H-16H30',"Sắp xếp chuẩn bị CCDC, quét sân, vệ sinh xe bánh, tủ kính, stand"],
  ['g33','16:30','15H-16H30',"Chuẩn bị tác phong, thái độ chuẩn mực để bán hàng hiệu quả"],
  ['g34','17:30','16H-17H30',"Nhập hàng"],
  ['g35','17:30','16H-17H30',"Tập trung bán hàng, order ngoài (mang bộ đàm), chụp hình cửa hàng"],
  ['g36','17:30','16H-17H30',"Kiểm tra mở đèn pha và đèn bảng hiệu lúc 17H00"],
  ['g37','21:00','17H30-21H',"Kiểm tra nguyên vật liệu"],
  ['g38','21:00','17H30-21H',"Chiên đồ đủ để bán trong ca tối (nếu hết)"],
  ['g39','21:00','17H30-21H',"Cắt bánh mì"],
  ['g40','21:00','17H30-21H',"Bỏ giấy vào bịch"],
  ['g41','21:00','17H30-21H',"Kiểm tra máy app (complain sao), dưới 4 sao báo cáo quản lý"],
  ['g42','21:00','17H30-21H',"Xả nước trong thùng đá + vệ sinh thùng đá"],
  ['g43','21:00','17H30-21H',"Giặt khăn giao ca"],
  ['g44','22:00','21H15-22H',"Vệ sinh khu vực làm bánh"],
  ['g45','22:00','21H15-22H',"Vệ sinh khu vực chiên đồ"],
  ['g46','22:00','21H15-22H',"Vệ sinh quầy order"],
  ['g47','22:00','21H15-22H',"Vệ sinh kỹ tủ giữ nhiệt bằng xà bông và tủ trưng bày (nếu có)"],
  ['g48','22:00','21H15-22H',"Quét nhà, lau nhà, vệ sinh mặt tiền"],
  ['g49','22:00','21H15-22H',"Rửa chén"],
  ['g50','22:00','21H15-22H',"Kiểm kê nguyên liệu, chốt ca 2"],
  ['g51','22:00','21H15-22H',"Fill đồ khô, cất nguyên liệu chín vào tủ mát"],
  ['g52','22:00','21H15-22H',"Kiểm kê, xả đông đồ qua tủ mát để chuẩn bị bán ca sáng"],
  ['g53','22:00','21H15-22H',"Tắt đèn pha, đèn bảng hiệu trước khi đóng cửa"],
  ['g54','22:00','21H15-22H',"Dọn dẹp, đóng cửa cửa hàng"],
  ['g55','22:00','21H15-22H',"Vệ sinh thùng rác (tối T4 đến CN)"]
];
var K={ck:[],idx:{},di:[],cfg:null,ready:false,err:null,name:''};
try{K.name=localStorage.getItem('bgv_ckname')||''}catch(e){}

function parts(d){var o={};new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).forEach(function(p){o[p.type]=p.value});return o}
function vnDate(d){var p=parts(d||new Date());return p.year+'-'+p.month+'-'+p.day}
function vnHM(d){var p=parts(d);return p.hour+':'+p.minute}
function addD(s,n){var x=new Date(s+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function fd(s){var p=String(s||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s}
function id8(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function ago(iso){var m=Math.max(0,Math.round((Date.now()-new Date(iso).getTime())/60000));if(m<60)return m+' phút';var h=Math.round(m/60);if(h<48)return h+' giờ';return Math.round(h/24)+' ngày'}

function tasks(){
  var c=K.cfg&&K.cfg.tasks;
  if(c&&c.length&&!c.every(function(x){return x.grp}))c=null;
  var l=(c&&c.length?c:DEF.map(function(x){return {id:x[0],due:x[1],grp:x[2],label:x[3],since:'2026-12-08'}}));
  return l.map(function(x,i){return {t:x,i:i}}).sort(function(a,b){return a.t.due<b.t.due?-1:a.t.due>b.t.due?1:a.i-b.i}).map(function(o){return o.t});
}
function done(store,day,tid){return K.idx[store+'|'+day+'|'+tid]}
function overdue(day,t){var now=vnDate();return day<now||(day===now&&vnHM(new Date())>t.due)}
function hangs(store){
  var out=[],today=vnDate();
  for(var i=WIN;i>=0;i--){
    var day=addD(today,-i);
    tasks().forEach(function(t){if((t.since||'2026-12-08')<=day&&!done(store,day,t.id)&&overdue(day,t))out.push({day:day,t:t})});
  }
  return out;
}
function isLate(doc){
  if(!doc||!doc.serverAt)return false;var t=new Date(doc.serverAt);if(isNaN(t))return false;
  var d=vnDate(t);return d>doc.date||(d===doc.date&&vnHM(t)>doc.due);
}
function myIv(){var ids=myStoreIds();return K.di.filter(function(i){return ids.indexOf(i.storeId)>=0})}
function openIv(){return myIv().filter(function(i){return i.status!=='done'})}

/* ---- đồng bộ ---- */
var syncing=false,started=false,timer=null;
async function sync(){
  if(syncing||typeof sb==='undefined'||!sb)return;syncing=true;
  try{
    await sb.auth.getSession();
    var cut=addD(vnDate(),-WIN);
    var mm=me(),a={data:null,error:null};
    try{
      var out=[],from=0;
      for(;;){
        var q=sb.from('docs').select('id,data').eq('coll','ck').gte('data->>date',cut);
        if(mm&&mm.role==='CH'&&mm.storeId)q=q.eq('data->>storeId',mm.storeId);
        var pg=await q.order('id').range(from,from+999);
        if(pg.error){a.error=pg.error;break}
        out=out.concat(pg.data||[]);
        if((pg.data||[]).length<1000||from>60000)break;
        from+=1000;
      }
      a.data=out;
    }catch(e){a.error=e}
    var b=await sb.from('docs').select('id,data').eq('coll','di').order('updated_at',{ascending:false}).limit(1500);
    var c=await sb.from('docs').select('data').eq('coll','config').eq('id','ckl').maybeSingle();
    if(a.error||b.error)throw (a.error||b.error);
    K.ck=(a.data||[]).map(function(r){var x=r.data;x.id=r.id;return x});
    K.idx={};K.ck.forEach(function(x){K.idx[x.storeId+'|'+x.date+'|'+x.taskId]=x});
    K.di=(b.data||[]).map(function(r){var x=r.data;x.id=r.id;return x});
    K.cfg=c.data&&c.data.data?c.data.data:null;K.ready=true;K.err=null;
  }catch(e){K.err=(e&&e.message)||String(e)}
  syncing=false;render();
}
function schedule(){clearTimeout(timer);timer=setTimeout(sync,300)}
setInterval(function(){
  if(started)return;
  if(typeof sb!=='undefined'&&sb&&typeof S!=='undefined'&&S.email&&me()){
    started=true;sync();setInterval(sync,30000);setInterval(render,60000);
    sb.channel('store-live').on('postgres_changes',{event:'*',schema:'public',table:'docs'},function(p){var r=(p.new&&p.new.coll)?p.new:p.old;if(r&&(r.coll==='ck'||r.coll==='di'||r.coll==='config'))schedule()}).subscribe();
  }
},1500);
document.addEventListener('input',function(e){
  var t=e.target;if(t&&t.id==='ckname'){K.name=t.value;try{localStorage.setItem('bgv_ckname',t.value)}catch(x){}}
  if(t&&t.id==='ivby'&&S.form){S.form.by=t.value;K.name=t.value;try{localStorage.setItem('bgv_ckname',t.value)}catch(x){}}
});

/* ---- checklist cửa hàng ---- */
function ckBody(store){
  var today=vnDate(),ts=tasks(),h='';
  var nd=ts.filter(function(t){return done(store,today,t.id)}).length;
  h+='<h2>Checklist hôm nay · '+esc(fd(today))+'</h2>';
  if(K.err)h+='<div class="card" style="border-color:var(--bad)">'+esc(K.err)+'</div>';
  if(!K.ready)return h+'<div class="empty">Đang tải…</div>';
  h+='<div class="card"><label class="f" for="ckname" style="margin-top:0">Tên người đang làm <i>*</i></label><input id="ckname" type="text" placeholder="Nhân viên hoặc GSC đang tick checklist" value="'+esc(K.name)+'"><div class="muted small" style="margin-top:6px">Tên này được ghi vào từng việc bạn tick.</div></div>';
  var old=hangs(store).filter(function(x){return x.day<today});
  if(old.length){
    h+='<div class="card" style="margin-top:12px;border-color:var(--bad)"><b style="color:var(--bad)">Việc treo từ hôm trước ('+old.length+')</b><div class="muted small">Làm xong bấm tick. Quản lý vẫn thấy cảnh báo cho đến khi xong.</div>'+old.map(function(x){return row(store,x.day,x.t,true)}).join('')+'</div>';
  }
  h+='<div class="card" style="margin-top:12px"><div class="row between small"><b>Tiến độ</b><span>'+nd+'/'+ts.length+'</span></div><div class="bar" style="margin:8px 0 4px"><i style="width:'+(ts.length?nd/ts.length*100:0)+'%"></i></div>'+groups(ts).map(function(g){
    var n=g.l.filter(function(t){return done(store,today,t.id)}).length,od=overdue(today,g.l[0]),ok=n===g.l.length;
    return '<div style="margin-top:14px"><div class="row between" style="align-items:center"><b>'+esc(g.name)+'</b>'+pill(ok?'Xong '+n+'/'+g.l.length:(od?'Quá hạn '+n+'/'+g.l.length:'Hạn '+g.l[0].due+' · '+n+'/'+g.l.length),ok?'ok':(od?'bad':''))+'</div>'+g.l.map(function(t){return row(store,today,t,false)}).join('')+'</div>';
  }).join('')+'</div>';
  return h;
}
function groups(ts){var o=[],m={};ts.forEach(function(t){var k=t.grp||t.due;if(!m[k]){m[k]={name:k,l:[]};o.push(m[k])}m[k].l.push(t)});return o}
function row(store,day,t,showDay){
  var d=done(store,day,t.id),od=overdue(day,t),late=d&&isLate(d);
  var st=d?(late?pill('Xong trễ '+vnHM(new Date(d.serverAt||d.at)),'warn'):pill('Xong '+vnHM(new Date(d.serverAt||d.at)),'ok')):(od?pill('Quá hạn, đang treo','bad'):pill('Hạn '+t.due,''));
  var btn=d?(day===vnDate()?'<button class="btn sm" data-act="ckundo" data-store="'+esc(store)+'" data-day="'+day+'" data-t="'+esc(t.id)+'">Hoàn tác</button>':''):'<button class="btn sm primary" data-act="cktick" data-store="'+esc(store)+'" data-day="'+day+'" data-t="'+esc(t.id)+'">Đã làm xong</button>';
  return '<div class="row between" style="align-items:center;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div style="min-width:0"><div'+(d?' style="text-decoration:line-through;opacity:.7"':'')+'>'+esc(t.label)+'</div><div class="small">'+st+(showDay?' <span class="muted">'+esc(fd(day))+', hạn '+esc(t.due)+'</span>':'')+(d&&d.by?' <span class="muted">· '+esc(d.by)+'</span>':'')+'</div></div><div>'+btn+'</div></div>';
}

/* ---- cảnh báo cho quản lý ---- */
function alertsHtml(){
  var ids=myStoreIds(),h='<h2>Cảnh báo cần xử lý</h2>';
  if(!K.ready)return h+'<div class="empty">Đang tải…</div>';
  var rows=ids.map(function(sid){return {sid:sid,l:hangs(sid)}}).filter(function(x){return x.l.length});
  h+=matrixHtml(ids);
  h+='<div class="card'+(rows.length?'" style="border-color:var(--bad)':'')+'"><div class="row between"><b>Checklist cửa hàng đang treo</b>'+pill(rows.length?rows.length+' cửa hàng':'Không có',rows.length?'bad':'ok')+'</div>';
  if(rows.length)h+=rows.map(function(x){
    return '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div class="row between"><b>'+esc(storeName(x.sid))+'</b><span class="small" style="color:var(--bad)">'+x.l.length+' việc chưa làm</span></div>'+x.l.slice(0,4).map(function(y){return '<div class="small" style="margin-top:4px">• '+esc(y.t.label)+' <span class="muted">('+esc(y.t.grp||'')+', hạn '+esc(y.t.due)+' '+esc(fd(y.day).slice(0,5))+')</span></div>'}).join('')+(x.l.length>4?'<div class="muted small">…và '+(x.l.length-4)+' việc khác</div>':'')+'</div>';
  }).join('');
  else h+='<div class="small" style="margin-top:6px;color:var(--ok)">Các cửa hàng đã làm đủ checklist đến hạn.</div>';
  h+='</div>';
  var oi=openIv().sort(function(a,b){return (a.createdAt||'')<(b.createdAt||'')?-1:1});
  h+='<div class="card" style="margin-top:12px'+(oi.length?';border-color:var(--warn)':'')+'"><div class="row between"><b>Việc tồn chưa đóng</b>'+pill(oi.length?oi.length+' việc':'Không có',oi.length?'warn':'ok')+'</div>'+
    oi.slice(0,6).map(function(i){return ivMini(i)}).join('')+(oi.length>6?'<div class="muted small" style="margin-top:8px">…và '+(oi.length-6)+' việc khác</div>':'')+
    '<div style="margin-top:10px"><button class="btn sm" data-act="tab" data-tab="iv">Mở bảng việc tồn</button></div></div>';
  return h;
}
/* bảng theo khung giờ: hàng = cửa hàng, cột = giờ hạn của từng việc (hôm nay) */
function matrixHtml(ids){
  var today=vnDate(),ts=tasks(),gs=groups(ts),m=me(),scope=m.role==='AM'?'cửa hàng bạn quản lý':'toàn hệ thống';
  function isDue(g){return (g.l[0].since||'2026-12-08')<=today&&overdue(today,g.l[0])}
  function cnt(s,g){return g.l.filter(function(t){return done(s,today,t.id)}).length}
  var h='<div class="card" style="margin-bottom:12px"><div class="row between"><b>Checklist CH theo khung giờ</b><span class="small muted">'+esc(scope)+' · '+ids.length+' CH</span></div>';
  if(!ids.length)return h+'<div class="empty">Chưa có cửa hàng nào được gán.</div></div>';
  var dueG=gs.filter(function(g){return isDue(g)}),last=dueG.length?dueG[dueG.length-1]:null;
  if(last){
    var miss=ids.filter(function(s){return cnt(s,last)<last.l.length});
    h+='<div style="margin-top:8px"><span class="small muted">Khung '+esc(last.name)+' (hạn '+esc(last.l[0].due)+'): </span>'+(miss.length?pill(miss.length+' CH chưa xong','bad')+'<div class="small" style="margin-top:4px">'+miss.map(function(s){return esc(storeName(s))+' ('+cnt(s,last)+'/'+last.l.length+')'}).join(', ')+'</div>':pill('Tất cả đã xong','ok'))+'</div>';
  }else h+='<div class="small muted" style="margin-top:8px">Chưa đến hạn khung giờ nào hôm nay.</div>';
  h+='<div style="overflow-x:auto;margin-top:10px"><table class="dtb"><thead><tr><th>Cửa hàng</th>'+gs.map(function(g){return '<th style="text-align:center;white-space:nowrap" title="Hạn '+esc(g.l[0].due)+'">'+esc(g.name)+'</th>'}).join('')+'<th style="text-align:center">Tổng</th></tr></thead><tbody>';
  ids.map(function(s){
    var n=ts.filter(function(t){return done(s,today,t.id)}).length;
    var bad=gs.filter(function(g){return isDue(g)&&cnt(s,g)<g.l.length}).length;
    return {s:s,n:n,bad:bad};
  }).sort(function(a,b){return b.bad-a.bad||a.n-b.n}).forEach(function(x){
    h+='<tr><td style="white-space:nowrap">'+esc(storeName(x.s))+'</td>'+gs.map(function(g){
      var n=cnt(x.s,g),all=g.l.length;
      if(n===all)return '<td style="text-align:center;color:var(--ok);font-weight:700">✓</td>';
      if(isDue(g))return '<td style="text-align:center;color:var(--bad);font-weight:700" title="Quá hạn, thiếu '+(all-n)+' việc">✗ '+n+'/'+all+'</td>';
      return '<td style="text-align:center" class="muted">'+(n?n+'/'+all:'·')+'</td>';
    }).join('')+'<td style="text-align:center'+(x.bad?';color:var(--bad);font-weight:700':'')+'">'+x.n+'/'+ts.length+'</td></tr>';
  });
  h+='</tbody></table></div><div class="muted small" style="margin-top:6px">✓ xong cả khung · ✗ quá hạn còn thiếu (số việc đã làm/tổng) · · chưa đến hạn. Cửa hàng trễ nhiều nhất xếp trên.</div></div>';
  return h;
}
function ivMini(i){
  return '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div class="row between"><b>'+esc(storeName(i.storeId))+'</b>'+pill(i.status==='wait'?'Chờ xác nhận':'Chờ cửa hàng xử lý',i.status==='wait'?'warn':'bad')+'</div><div class="small" style="margin-top:4px">'+esc(i.text)+'</div><div class="muted small">Treo '+esc(ago(i.createdAt||Date.now()))+'</div></div>';
}

/* ---- bảng việc tồn ---- */
function canReport(i){var m=me();return m.role==='CH'?m.storeId===i.storeId:m.role==='CEO'}
function canConfirm(i){var m=me();return m.role==='CEO'||i.staffId===m.id}
function viewIV(){
  var m=me(),h='<div class="row between" style="align-items:center"><h2 style="margin:0">Việc quan trọng tồn đọng</h2><button class="btn sm primary" data-act="ivnew">+ Thêm việc</button></div>';
  if(K.err)h+='<div class="card" style="border-color:var(--bad);margin-top:10px">'+esc(K.err)+'</div>';
  if(!K.ready)return h+'<div class="empty">Đang tải…</div>';
  var all=myIv(),op=all.filter(function(i){return i.status!=='done'}).sort(function(a,b){return (a.createdAt||'')<(b.createdAt||'')?-1:1}),dn=all.filter(function(i){return i.status==='done'}).sort(function(a,b){return (a.doneAt||'')<(b.doneAt||'')?1:-1}).slice(0,10);
  h+='<p class="muted small">Việc chỉ hết treo khi người tạo việc xác nhận hoàn thành.</p>';
  h+=op.length?op.map(ivCard).join(''):'<div class="empty">Không có việc tồn nào.</div>';
  if(dn.length)h+='<h2>Đã hoàn thành gần đây</h2>'+dn.map(ivCard).join('');
  return h;
}
function ivCard(i){
  var m=me(),st=i.status==='done'?pill('Hoàn thành','ok'):i.status==='wait'?pill('Chờ '+(i.staffName||'người tạo')+' xác nhận','warn'):pill('Chờ cửa hàng xử lý','bad');
  var h='<div class="card" style="margin-top:12px"><div class="row between"><b>'+esc(storeName(i.storeId))+'</b>'+st+'</div><div style="margin-top:8px">'+esc(i.text)+'</div><div class="muted small" style="margin-top:6px">Tạo bởi '+esc(i.by||i.staffName||'')+(i.by&&i.staffName&&i.by!==i.staffName?' ('+esc(i.staffName)+')':'')+' · '+esc(fd(i.date))+(i.due?' · hạn '+esc(fd(i.due)):'')+(i.status!=='done'?' · treo '+esc(ago(i.createdAt||Date.now())):'')+'</div>';
  (i.log||[]).forEach(function(l){h+='<div class="small" style="margin-top:6px;padding-left:8px;border-left:3px solid var(--line)"><b>'+(l.t==='report'?'Đã xử lý':l.t==='reopen'?'Mở lại':'Xác nhận')+'</b> · '+esc(l.by||'')+' · '+esc(fd(vnDate(new Date(l.at))))+(l.note?'<div>'+esc(l.note)+'</div>':'')+'</div>'});
  var b='';
  if(i.status==='open'&&canReport(i))b+='<button class="btn sm primary" data-act="ivact" data-id="'+esc(i.id)+'" data-mode="report">Báo đã xử lý</button> ';
  if(i.status==='wait'&&canConfirm(i))b+='<button class="btn sm ok" data-act="ivconfirm" data-id="'+esc(i.id)+'">Xác nhận hoàn thành</button> <button class="btn sm" data-act="ivact" data-id="'+esc(i.id)+'" data-mode="reopen">Chưa đạt, mở lại</button>';
  if(i.status==='open'&&canConfirm(i)&&m.role!=='CH'&&!canReport(i))b+='<button class="btn sm ok" data-act="ivconfirm" data-id="'+esc(i.id)+'">Đóng việc (xong)</button>';
  return h+(b?'<div style="margin-top:10px">'+b+'</div>':'')+'</div>';
}
function ivForm(){
  var f=S.form,m=me(),isCH=m.role==='CH';
  if(f.kind==='ivnew'){
    var h=formHead('Thêm việc tồn đọng','Cửa hàng, quản lý và OM, CEO đều thấy việc này cho đến khi người tạo xác nhận xong.');
    if(isCH)h+='<div class="card"><b>'+esc(storeName(m.storeId))+'</b></div>';
    else h+='<label class="f" for="ivstore">Cửa hàng <i>*</i></label><select id="ivstore" data-k="form.storeId"><option value="">Chọn cửa hàng</option>'+myStoreIds().map(function(id){return '<option value="'+esc(id)+'"'+(f.storeId===id?' selected':'')+'>'+esc(storeName(id))+'</option>'}).join('')+'</select>';
    h+='<label class="f" for="ivtext">Nội dung việc cần xử lý <i>*</i></label><textarea id="ivtext" data-k="form.text">'+esc(f.text||'')+'</textarea><label class="f" for="ivdue">Hạn xử lý (không bắt buộc)</label><input id="ivdue" type="date" data-k="form.due" value="'+esc(f.due||'')+'">';
    if(isCH)h+='<label class="f" for="ivby">Tên người báo cáo <i>*</i></label><input id="ivby" type="text" value="'+esc(f.by||'')+'">';
    return h+formFoot('ivsave','Lưu việc');
  }
  var i=K.di.find(function(x){return x.id===f.id}),rep=f.mode==='report';
  var h2=formHead(rep?'Báo đã xử lý':'Mở lại việc',i?storeName(i.storeId):'')+(i?'<div class="card">'+esc(i.text)+'</div>':'')+'<label class="f" for="ivnote">'+(rep?'Đã xử lý thế nào <i>*</i>':'Lý do chưa đạt <i>*</i>')+'</label><textarea id="ivnote" data-k="form.note">'+esc(f.note||'')+'</textarea>';
  if(isCH)h2+='<label class="f" for="ivby">Tên người báo cáo <i>*</i></label><input id="ivby" type="text" value="'+esc(f.by||'')+'">';
  return h2+formFoot('ivdo',rep?'Gửi báo đã xử lý':'Mở lại việc');
}

/* ---- Quản trị: sửa checklist ---- */
function adminCard(){
  if(!S.ckDraft)S.ckDraft=tasks().map(function(t){return {id:t.id,label:t.label,due:t.due,grp:t.grp||t.due,since:t.since||'2026-12-08'}});
  var h='<h2>Checklist cửa hàng</h2><div class="card"><p class="muted small" style="margin-top:0">Mỗi việc thuộc một khung giờ (ví dụ 5H-6H) và có giờ hạn là giờ kết thúc khung. Các việc cùng tên khung được gom chung. Quá giờ hạn mà cửa hàng chưa tick, việc treo và báo AM, OM, CEO cho đến khi cửa hàng làm xong. Áp dụng cho tất cả cửa hàng. Việc mới thêm chỉ tính treo từ ngày thêm.</p>';
  h+=S.ckDraft.map(function(x,i){return '<div class="row" style="gap:6px;margin-top:8px;align-items:center"><input style="width:84px" data-k="ckDraft.'+i+'.grp" value="'+esc(x.grp||'')+'" aria-label="Khung giờ" placeholder="5H-6H"><input type="time" style="width:110px" data-k="ckDraft.'+i+'.due" value="'+esc(x.due)+'" aria-label="Giờ hạn"><input style="flex:1;min-width:0" data-k="ckDraft.'+i+'.label" value="'+esc(x.label)+'" aria-label="Việc '+(i+1)+'"><button class="btn sm" data-act="ckcfgup" data-i="'+i+'" aria-label="Đưa lên">↑</button><button class="btn sm danger" data-act="ckcfgdel" data-i="'+i+'" aria-label="Xóa">×</button></div>'}).join('');
  return h+'<button class="btn sm" style="margin-top:10px" data-act="ckcfgadd">+ Thêm việc</button><div class="row" style="gap:8px;margin-top:14px"><button class="btn" data-act="ckcfgreset">Hoàn tác</button><button class="btn primary" data-act="ckcfgsave">Lưu checklist</button></div></div>';
}

/* ---- gắn vào app ---- */
var _tabsFor=tabsFor;
tabsFor=function(){
  var t=_tabsFor(),r=role(),n=K.ready?openIv().length:0;
  var lab='Việc tồn'+(n?' ('+n+')':'');
  if(r==='CH'){return [['home','Checklist'],['iv',lab],['fix','Lỗi']]}
  var at=t.findIndex(function(x){return x[0]==='fix'});
  t.splice(at<0?t.length:at,0,['iv',lab]);
  return t;
};
var _viewHome=viewHome;
viewHome=function(){
  if(S.tab==='iv')return viewIV();
  var r=role();
  if(S.tab==='home'&&r==='CH'&&me().storeId)return ckBody(me().storeId)+_viewHome();
  if(S.tab==='home'&&(r==='CEO'||r==='OM'||r==='AM'))return alertsHtml()+_viewHome();
  return _viewHome();
};
var _viewForm=viewForm;
viewForm=function(){var k=S.form&&S.form.kind;if(k==='ivnew'||k==='ivact')return ivForm();return _viewForm()};
var _va=viewAdmin;
viewAdmin=function(){var h=_va(),k='<h2>Nhân sự</h2>',i=h.indexOf(k),c=adminCard();return i>=0?h.slice(0,i)+c+h.slice(i):h+c};

async function saveDi(i,patch){
  var data=Object.assign({},i,patch);delete data.id;
  var r=await sb.from('docs').upsert({coll:'di',id:i.id,data:data,updated_at:new Date().toISOString()},{onConflict:'coll,id'});
  if(r.error)throw r.error;
}
var _act=act;
act=async function(a,d){
  var m=me(),f=S.form;
  if(/^(cktick|ckundo|ivsave|ivdo|ivconfirm|ckcfgsave)$/.test(a)){try{await sb.auth.getSession()}catch(e){}}
  switch(a){
    case 'cktick':return guard(async function(){
      if(!String(K.name||'').trim()){toast('Nhập tên người đang làm trước khi tick');var el=document.getElementById('ckname');if(el)el.focus();return}
      var t=tasks().find(function(x){return x.id===d.t});if(!t)return;
      var r=await sb.from('docs').upsert({coll:'ck',id:d.store+'_'+d.day+'_'+t.id,data:{storeId:d.store,date:d.day,taskId:t.id,label:t.label,due:t.due,by:K.name.trim(),at:new Date().toISOString()},updated_at:new Date().toISOString()},{onConflict:'coll,id'});
      if(r.error)throw r.error;await sync();
    });
    case 'ckundo':return guard(async function(){
      var r=await sb.from('docs').delete().eq('coll','ck').eq('id',d.store+'_'+d.day+'_'+d.t);
      if(r.error)throw r.error;await sync();
    });
    case 'ivnew':S.form={kind:'ivnew',storeId:m.role==='CH'?m.storeId:'',text:'',due:'',by:K.name||''};window.scrollTo(0,0);return render();
    case 'ivact':S.form={kind:'ivact',id:d.id,mode:d.mode,note:'',by:K.name||''};window.scrollTo(0,0);return render();
    case 'ivsave':return guard(async function(){
      var sid=m.role==='CH'?m.storeId:f.storeId;
      if(!sid){toast('Chọn cửa hàng');return}
      if(!String(f.text||'').trim()){toast('Nhập nội dung việc');return}
      if(m.role==='CH'&&!String(f.by||'').trim()){toast('Nhập tên người báo cáo');return}
      var nowIso=new Date().toISOString();
      var r=await sb.from('docs').insert({coll:'di',id:id8()+Math.random().toString(36).slice(2,4),data:{storeId:sid,storeName:storeName(sid),date:vnDate(),text:f.text.trim(),solution:'',due:f.due||'',status:'open',staffId:m.id,staffName:m.name,by:m.role==='CH'?f.by.trim():m.name,log:[],createdAt:nowIso}});
      if(r.error)throw r.error;
      S.form=null;S.tab='iv';toast('Đã thêm việc tồn');await sync();
    });
    case 'ivdo':return guard(async function(){
      var i=K.di.find(function(x){return x.id===f.id});if(!i)return;
      if(!String(f.note||'').trim()){toast('Nhập nội dung');return}
      if(m.role==='CH'&&!String(f.by||'').trim()){toast('Nhập tên người báo cáo');return}
      var by=m.role==='CH'?f.by.trim():m.name,rep=f.mode==='report';
      var log=(i.log||[]).concat([{t:rep?'report':'reopen',by:by,note:f.note.trim(),at:new Date().toISOString()}]);
      await saveDi(i,{status:rep?'wait':'open',log:log});
      S.form=null;toast(rep?'Đã báo xử lý, chờ người tạo xác nhận':'Đã mở lại việc');await sync();
    });
    case 'ivconfirm':return guard(async function(){
      var i=K.di.find(function(x){return x.id===d.id});if(!i)return;
      var log=(i.log||[]).concat([{t:'confirm',by:m.name,at:new Date().toISOString()}]);
      await saveDi(i,{status:'done',doneAt:new Date().toISOString(),doneBy:m.name,log:log});
      toast('Đã xác nhận hoàn thành');await sync();
    });
    case 'ckcfgadd':if(S.ckDraft){S.ckDraft.push({id:'x'+id8(),label:'',due:'12:00',grp:'',since:vnDate()});return render()}break;
    case 'ckcfgdel':if(S.ckDraft){S.ckDraft.splice(Number(d.i),1);return render()}break;
    case 'ckcfgup':if(S.ckDraft){var ar=S.ckDraft,i2=Number(d.i);if(i2>0){var tmp=ar[i2];ar[i2]=ar[i2-1];ar[i2-1]=tmp}S.dirty=false;return draw()}break;
    case 'ckcfgreset':S.ckDraft=null;return render();
    case 'ckcfgsave':if(!S.isCEO)return;return guard(async function(){
      var list=(S.ckDraft||[]).map(function(x){return {id:x.id,label:String(x.label||'').trim(),due:x.due,grp:String(x.grp||'').trim()||x.due,since:x.since}}).filter(function(x){return x.label});
      if(!list.length){toast('Cần ít nhất 1 việc');return}
      if(list.some(function(x){return !/^\d\d:\d\d$/.test(x.due||'')})){toast('Mỗi việc cần một giờ hạn');return}
      var data={tasks:list,updatedAt:new Date().toISOString()};
      var r=await sb.from('docs').upsert({coll:'config',id:'ckl',data:data,updated_at:new Date().toISOString()},{onConflict:'coll,id'});
      if(r.error)throw r.error;
      K.cfg=data;S.ckDraft=null;toast('Đã lưu checklist');render();sync();
    });
  }
  return _act(a,d);
};

window.__exportHooks=window.__exportHooks||[];
window.__exportHooks.push(async function(X,wb){
  var all=[],from=0;
  for(;;){
    var r=await sb.from('docs').select('id,data').eq('coll','ck').order('id').range(from,from+999);
    if(r.error)throw r.error;all=all.concat(r.data||[]);if((r.data||[]).length<1000)break;from+=1000;
  }
  var rows=[['Ngày','Cửa hàng','Việc','Hạn','Giờ xong (máy chủ)','Trạng thái','Người làm']];
  all.map(function(x){return x.data}).sort(function(a,b){return (a.date+a.due)<(b.date+b.due)?-1:1}).forEach(function(d){rows.push([d.date,storeName(d.storeId),d.label,d.due,d.serverAt?vnDate(new Date(d.serverAt))+' '+vnHM(new Date(d.serverAt)):'',isLate(d)?'Xong trễ':'Đúng hạn',d.by||''])});
  X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(rows),'Checklist cửa hàng');
});
})();
