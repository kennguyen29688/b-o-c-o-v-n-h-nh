/* Báo cáo ngày theo cửa hàng: 3 lần nộp/ngày, chỉ tiêu tuần, ảnh minh chứng, việc tồn. */
(function(){
'use strict';
var TZ='Asia/Ho_Chi_Minh';
var st=document.createElement('style');st.textContent='.dtb{border-collapse:collapse;font-size:13px}.dtb th,.dtb td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:center;white-space:nowrap}.dtb th{color:var(--muted);font-weight:600}.dtb td:first-child,.dtb th:first-child{text-align:left;position:sticky;left:0;background:var(--surface)}';document.head.appendChild(st);
var SLOTS={
  am:{name:'Khung sáng',dl:'07:00',hint:'Nộp trước 7:00'},
  rev:{name:'Doanh thu hôm qua',dl:'12:00',hint:'Nộp trước 12:00'},
  pm:{name:'Khung chiều',dl:'17:30',hint:'Nộp trước 17:30'}
};
var DEFAULT_ITEMS={
  am:[['a1','Checklist 6h đã làm đủ, có hình'],['a2','Vệ sinh'],['a3','Tủ kính'],['a4','Đèn tủ kính'],['a5','Nhân sự đủ theo ca'],['a6','App bán hàng nhận đơn'],['a7','Món và nguyên liệu đủ (ghi món thiếu nếu không đạt)'],['a8','Bảo quản và hạn sử dụng']],
  pm:[['p1','Checklist 16h30 đã làm đủ, có hình'],['p2','Vệ sinh'],['p3','Nhân sự đủ theo ca'],['p4','App bán hàng nhận đơn'],['p5','Món và nguyên liệu đủ (ghi món thiếu nếu không đạt)'],['p6','Thái độ nhân viên (ghi phản ánh của khách nếu có)'],['p7','Chất lượng món'],['p8','Ra món nhanh, không ùn đơn']]
};
var DAYN=['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7','Chủ nhật'];
var ITEMS={};
var D={dr:[],di:[],tg:[],ready:false,day:null,cfg:null};
function items(slot){var c=D.cfg&&D.cfg[slot];return (c&&c.length?c:DEFAULT_ITEMS[slot]||[]).map(function(x){return Array.isArray(x)?x:[x.id,x.label]})}
var PH={};

/* ---- thời gian theo giờ Việt Nam ---- */
function parts(d){var o={};new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).forEach(function(p){o[p.type]=p.value});return o}
function vnDate(d){var p=parts(d||new Date());return p.year+'-'+p.month+'-'+p.day}
function vnHM(d){var p=parts(d);return p.hour+':'+p.minute}
function addD(s,n){var x=new Date(s+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function dow(s){return (new Date(s+'T00:00:00Z').getUTCDay()+6)%7}
function wkStart(s){return addD(s,-dow(s))}
function fd(s){var p=String(s||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s}
function num(v){return Number(String(v==null?'':v).replace(/[^\d.-]/g,''))||0}
function vnd(n){return Math.round(n).toLocaleString('vi-VN')}
function id8(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function day(){return D.day||vnDate()}

/* ---- trạng thái nộp ---- */
function late(doc){
  if(!doc||!doc.serverAt)return false;
  var t=new Date(doc.serverAt);if(isNaN(t))return false;
  var d=vnDate(t);
  return d>doc.date||(d===doc.date&&vnHM(t)>SLOTS[doc.slot].dl);
}
function getDr(store,date,slot){return D.dr.find(function(r){return r.storeId===store&&r.date===date&&r.slot===slot})}
function targetFor(store,date){
  var w=wkStart(date),t=D.tg.find(function(x){return x.storeId===store&&x.week===w});
  if(!t||!t.days)return 0;return num(t.days[dow(date)]);
}
function openIssues(store){return D.di.filter(function(i){return i.storeId===store&&i.status==='open'})}

/* ---- đồng bộ dữ liệu ---- */
var syncing=false,timer=null;
async function sync(){
  if(syncing||typeof sb==='undefined'||!sb)return;syncing=true;
  try{
    await sb.auth.getSession();
    var cut=addD(vnDate(),-45);
    var a=await sb.from('docs').select('id,data').eq('coll','dr').gte('data->>date',cut).limit(4000);
    var b=await sb.from('docs').select('id,data').eq('coll','di').order('updated_at',{ascending:false}).limit(1500);
    var c=await sb.from('docs').select('id,data').eq('coll','tg').gte('data->>week',addD(cut,-7)).limit(1500);
    var g=await sb.from('docs').select('data').eq('coll','config').eq('id','daily').maybeSingle();
    if(a.error||b.error||c.error)throw (a.error||b.error||c.error);
    D.cfg=g.data&&g.data.data?g.data.data:null;
    D.dr=(a.data||[]).map(function(r){var x=r.data;x.id=r.id;return x});
    D.di=(b.data||[]).map(function(r){var x=r.data;x.id=r.id;return x});
    D.tg=(c.data||[]).map(function(r){var x=r.data;x.id=r.id;return x});
    D.ready=true;D.err=null;
  }catch(e){D.err=(e&&e.message)||String(e)}
  syncing=false;render();
}
function schedule(){clearTimeout(timer);timer=setTimeout(sync,300)}
var started=false;
setInterval(function(){
  if(started)return;
  if(typeof sb!=='undefined'&&sb&&typeof S!=='undefined'&&S.email&&me()){
    started=true;sync();setInterval(sync,30000);
    sb.channel('daily-live').on('postgres_changes',{event:'*',schema:'public',table:'docs'},function(p){var r=(p.new&&p.new.coll)?p.new:p.old;if(r&&(r.coll==='dr'||r.coll==='di'||r.coll==='tg'))schedule()}).subscribe();
  }
},1500);

/* ---- ảnh ---- */
function compress(file){return new Promise(function(res,rej){
  var img=new Image(),u=URL.createObjectURL(file);
  img.onload=function(){var k=Math.min(1,1280/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?res(b):rej(new Error('Không xử lý được ảnh'))},'image/jpeg',0.72)};
  img.onerror=function(){rej(new Error('Không đọc được ảnh'))};img.src=u;
})}
async function signed(paths){
  var need=paths.filter(function(p){return !PH[p]});if(!need.length)return;
  var r=await sb.storage.from('photos').createSignedUrls(need,3600);
  if(r.data)r.data.forEach(function(x){if(x.signedUrl)PH[x.path]=x.signedUrl});
  render();
}
function photoGrid(paths,del){
  if(!paths||!paths.length)return '<div class="muted small">Chưa có ảnh</div>';
  signed(paths).catch(function(){});
  return '<div class="row" style="flex-wrap:wrap;gap:8px">'+paths.map(function(p,i){
    var u=PH[p];
    return '<div style="position:relative">'+(u?'<a href="'+esc(u)+'" target="_blank" rel="noopener"><img src="'+esc(u)+'" alt="Ảnh minh chứng" style="width:92px;height:92px;object-fit:cover;border-radius:8px;border:1px solid var(--line)"></a>':'<div style="width:92px;height:92px;border-radius:8px;border:1px solid var(--line)" class="muted small">Đang tải…</div>')+(del?'<button class="btn sm danger" style="position:absolute;right:2px;top:2px;min-height:26px;padding:0 8px" data-act="dphotodel" data-i="'+i+'">×</button>':'')+'</div>';
  }).join('')+'</div>';
}
document.addEventListener('change',function(e){
  var t=e.target;
  if(t&&t.id==='dphoto'&&S.form&&S.form.kind==='dr'){
    var files=Array.from(t.files||[]);t.value='';
    if(!files.length)return;
    var f=S.form;toast('Đang tải '+files.length+' ảnh…');
    (async function(){
      try{
        await sb.auth.getSession();
        for(var i=0;i<files.length;i++){
          var b=await compress(files[i]);
          var path='dr/'+f.storeId+'/'+f.date+'/'+f.slot+'_'+id8()+'.jpg';
          var r=await sb.storage.from('photos').upload(path,b,{contentType:'image/jpeg'});
          if(r.error)throw r.error;
          f.photos.push(path);
        }
        toast('Đã tải ảnh lên');
      }catch(err){toast('Tải ảnh lỗi: '+((err&&err.message)||err))}
      S.dirty=false;draw();
    })();
  }
  if(t&&(t.id==='dday'||t.id==='hday')){D.day=t.value||vnDate();S.dirty=false;draw()}
});
document.addEventListener('input',function(e){
  var t=e.target;if(!t||!t.id)return;
  if(t.id==='rv_counter'||t.id==='rv_app'){
    var f=S.form;if(!f||f.kind!=='dr')return;
    var tot=num(f.rev.counter)+num(f.rev.app),el=document.getElementById('rv_tot');
    if(el)el.innerHTML=revSummary(f.rev,tot);
  }
});

/* ---- giao diện ---- */
function revSummary(rev,tot){
  var tg=num(rev.target);
  var h='Tổng: <b>'+vnd(tot)+' đ</b>';
  if(tg>0){var p=tot/tg*100;h+=' · Chỉ tiêu: '+vnd(tg)+' đ · '+(tot>=tg?'Vượt ':'Thiếu ')+vnd(Math.abs(tot-tg))+' đ ('+Math.round(p)+'%)'}
  else h+=' · <span class="warn">Chưa có chỉ tiêu cho ngày này</span>';
  return h;
}
function pillFor(store,date,slot){
  var r=getDr(store,date,slot),now=vnDate(),ex='';
  if(r){var lt=late(r);return pill((lt?'Nộp trễ ':'Đúng giờ ')+vnHM(new Date(r.serverAt||Date.now())),lt?'warn':'ok')}
  if(date<now||(date===now&&vnHM(new Date())>SLOTS[slot].dl))return pill('Chưa nộp, quá hạn','bad');
  return pill('Chưa nộp '+SLOTS[slot].hint.toLowerCase(),'');
}
function viewDaily(){
  var m=me(),dt=day(),isToday=dt===vnDate(),ids=myStoreIds(),mine=m.role==='AM'||m.role==='CEO';
  var h='<h2>Báo cáo ngày</h2><div class="row between" style="align-items:center;gap:8px"><label class="small muted" for="dday">Ngày</label><input id="dday" type="date" value="'+esc(dt)+'" max="'+esc(vnDate())+'" style="max-width:170px"></div>';
  if(D.err)h+='<div class="card" style="border-color:var(--bad)">'+esc(D.err)+'</div>';
  if(!D.ready)return h+'<div class="empty">Đang tải…</div>';
  if(!ids.length)return h+'<div class="card"><p>Chưa có cửa hàng nào được gán cho bạn.</p><p class="muted small">CEO gán Quản lý khu vực cho từng cửa hàng trong Quản trị.</p></div>';
  var cnt={am:[0,0,0],rev:[0,0,0],pm:[0,0,0]};
  ids.forEach(function(sid){['am','rev','pm'].forEach(function(s){var r=getDr(sid,dt,s);if(r){cnt[s][late(r)?1:0]++}else cnt[s][2]++})});
  if(m.role==='CEO'||ids.length>1){
    h+='<div class="tiles">'+['am','rev','pm'].map(function(s){return '<div class="tile"><b>'+cnt[s][0]+'/'+ids.length+'</b><span>'+SLOTS[s].name+(cnt[s][1]?' · '+cnt[s][1]+' trễ':'')+'</span></div>'}).join('')+'</div>';
  }
  ids.forEach(function(sid){
    var oi=openIssues(sid),rv=getDr(sid,dt,'rev');
    h+='<div class="card" style="margin-top:12px"><div class="row between" style="align-items:center"><b>'+esc(storeName(sid))+'</b><button class="btn sm" data-act="tgopen" data-store="'+esc(sid)+'">Chỉ tiêu tuần</button></div>';
    ['am','rev','pm'].forEach(function(s){
      var r=getDr(sid,dt,s),canEdit=isToday&&mine;
      var extra='';
      if(s==='rev'&&r&&r.rev){extra='<div class="muted small">'+vnd(num(r.rev.total))+' đ'+(num(r.rev.target)>0?' · '+Math.round(num(r.rev.total)/num(r.rev.target)*100)+'% chỉ tiêu':'')+'</div>'}
      if(r&&r.photos&&r.photos.length)extra+='<div class="muted small">'+r.photos.length+' ảnh</div>';
      var btns='';
      if(r)btns+='<button class="btn sm" data-act="dview" data-store="'+esc(sid)+'" data-slot="'+s+'" data-date="'+esc(dt)+'">Xem</button> ';
      if(canEdit)btns+='<button class="btn sm primary" data-act="dopen" data-store="'+esc(sid)+'" data-slot="'+s+'">'+(r?'Sửa':'Nộp')+'</button>';
      h+='<div class="row between" style="align-items:center;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div style="min-width:0"><div>'+SLOTS[s].name+'</div>'+pillFor(sid,dt,s)+extra+'</div><div>'+btns+'</div></div>';
    });
    if(oi.length){
      h+='<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div class="small"><b>Việc tồn ('+oi.length+')</b></div>'+oi.slice(0,5).map(function(i){return '<div class="small" style="margin-top:4px">• '+esc(i.text)+(i.due?' <span class="muted">(hạn '+esc(fd(i.due))+')</span>':'')+'</div>'}).join('')+(oi.length>5?'<div class="muted small">…và '+(oi.length-5)+' việc khác</div>':'')+'</div>';
    }
    h+='</div>';
  });
  return h;
}

function yn(f,id,ro){
  var it=f.items[id]||{v:null,note:''};
  var lab=((f.itemList||items(f.slot)).find(function(x){return x[0]===id})||[])[1];
  var btn=function(v,t,c){return '<button class="'+c+' '+(it.v===v?'on':'')+'" '+(ro?'disabled':'data-act="dyn" data-id="'+id+'" data-v="'+v+'"')+'>'+t+'</button>'};
  var h='<div class="card" style="margin-top:10px"><b>'+esc(lab)+'</b><div class="yn" style="margin-top:8px">'+btn('ok','Đạt','y')+btn('bad','Không đạt','n')+btn('na','Không áp dụng','')+'</div>';
  if(it.v==='bad'){
    if(ro)h+='<div class="small" style="margin-top:6px">'+esc(it.note||'')+'</div>';
    else h+='<label class="f" for="dn_'+id+'">Mô tả vấn đề <i>*</i></label><textarea id="dn_'+id+'" data-k="form.items.'+id+'.note">'+esc(it.note||'')+'</textarea>';
  }
  return h+'</div>';
}
function drForm(){
  var f=S.form,ro=!!f.ro,sl=SLOTS[f.slot];
  var h=formHead(storeName(f.storeId)+' · '+sl.name,fd(f.date)+' · '+sl.hint+(ro?'':' · nộp trễ vẫn nhận, chỉ bị đánh dấu'));
  if(ro&&f.serverAt)h+='<p class="small">'+(late(f)?pill('Nộp trễ','warn'):pill('Đúng giờ','ok'))+' <span class="muted">Giờ máy chủ ghi nhận: '+esc(fd(vnDate(new Date(f.serverAt)))+' '+vnHM(new Date(f.serverAt)))+' · '+esc(f.staffName||'')+'</span></p>';
  if(f.slot==='rev'){
    var tot=num(f.rev.counter)+num(f.rev.app);
    h+='<div class="card"><div class="muted small">Doanh thu ngày '+esc(fd(f.revDate))+'</div>'+
      '<label class="f" for="rv_counter">Doanh thu tại quầy (đ) <i>*</i></label>'+(ro?'<div>'+vnd(num(f.rev.counter))+'</div>':'<input id="rv_counter" type="text" inputmode="numeric" data-k="form.rev.counter" value="'+esc(f.rev.counter)+'">')+
      '<label class="f" for="rv_app">Doanh thu kênh app (đ) <i>*</i></label>'+(ro?'<div>'+vnd(num(f.rev.app))+'</div>':'<input id="rv_app" type="text" inputmode="numeric" data-k="form.rev.app" value="'+esc(f.rev.app)+'">')+
      '<div id="rv_tot" style="margin-top:10px">'+revSummary(f.rev,tot)+'</div>';
    var tg=num(f.rev.target),under=tg>0&&tot<tg;
    if(ro){if(f.rev.reason)h+='<label class="f">Nguyên nhân</label><div>'+esc(f.rev.reason)+'</div>'}
    else h+='<label class="f" for="rv_reason">Nguyên nhân nếu dưới chỉ tiêu</label><textarea id="rv_reason" data-k="form.rev.reason">'+esc(f.rev.reason||'')+'</textarea>';
    h+='</div>';
  }else{
    h+=(f.itemList||items(f.slot)).map(function(x){return yn(f,x[0],ro)}).join('');
    if(f.slot==='pm'){
      var tx=function(k,l,id){return '<label class="f" for="'+id+'">'+l+'</label>'+(ro?'<div>'+esc(f.extra[k]||'—')+'</div>':'<textarea id="'+id+'" data-k="form.extra.'+k+'">'+esc(f.extra[k]||'')+'</textarea>')};
      h+='<div class="card" style="margin-top:10px">'+tx('soldout','Món hết (món và giờ hết)','dx1')+tx('waste','Hàng hủy (món, số lượng, lý do)','dx2')+'</div>';
    }
  }
  h+='<div class="card" style="margin-top:10px"><b>Ảnh minh chứng'+(f.slot==='rev'?' (không bắt buộc)':' <i>*</i>')+'</b><div style="margin-top:8px">'+photoGrid(f.photos,!ro)+'</div>'+(ro?'':'<label class="btn" style="margin-top:10px;display:inline-block;cursor:pointer">Chụp / chọn ảnh<input id="dphoto" type="file" accept="image/*" multiple style="display:none"></label>')+'</div>';
  var oi=openIssues(f.storeId);
  if(oi.length||!ro){
    h+='<div class="card" style="margin-top:10px"><b>Việc tồn của cửa hàng</b>';
    if(!oi.length)h+='<div class="muted small" style="margin-top:6px">Không có việc tồn</div>';
    h+=oi.map(function(i){return '<div class="row between" style="align-items:center;gap:8px;margin-top:8px"><div class="small" style="min-width:0">'+esc(i.text)+(i.solution?'<div class="muted">Giải pháp: '+esc(i.solution)+'</div>':'')+(i.due?'<div class="muted">Hạn '+esc(fd(i.due))+'</div>':'')+'</div>'+(ro||!(i.staffId===me().id||role()==='CEO')?'':'<button class="btn sm ok" data-act="dissuedone" data-id="'+esc(i.id)+'">Đã xong</button>')+'</div>'}).join('');
    h+='</div>';
  }
  if(!ro){
    h+='<div class="card" style="margin-top:10px"><b>Lỗi mới và giải pháp</b>'+f.newIssues.map(function(x,i){
      return '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><label class="f" for="ni'+i+'t">Lỗi / vấn đề</label><textarea id="ni'+i+'t" data-k="form.newIssues.'+i+'.text">'+esc(x.text)+'</textarea><label class="f" for="ni'+i+'s">Giải pháp</label><textarea id="ni'+i+'s" data-k="form.newIssues.'+i+'.solution">'+esc(x.solution)+'</textarea><label class="f" for="ni'+i+'d">Hạn xử lý</label><input id="ni'+i+'d" type="date" data-k="form.newIssues.'+i+'.due" value="'+esc(x.due)+'"><button class="btn sm danger" style="margin-top:8px" data-act="dissuedel" data-i="'+i+'">Bỏ dòng này</button></div>';
    }).join('')+'<div style="margin-top:10px"><button class="btn sm" data-act="dissueadd">+ Thêm lỗi</button></div></div>';
    h+='<label class="f" for="dnote">Ghi chú chung</label><textarea id="dnote" data-k="form.note">'+esc(f.note||'')+'</textarea>';
  }else if(f.note)h+='<div class="card" style="margin-top:10px"><b>Ghi chú</b><div class="small">'+esc(f.note)+'</div></div>';
  h+=ro?'<div class="sticky-save"><button class="btn primary" data-act="cancel">Đóng</button></div>':formFoot('dsubmit','Gửi báo cáo');
  return h;
}
function tgForm(){
  var f=S.form,ws=f.week;
  var h=formHead('Chỉ tiêu doanh thu · '+storeName(f.storeId),'Tuần '+fd(ws)+' đến '+fd(addD(ws,6)));
  h+='<div class="row" style="gap:8px;margin-bottom:8px"><button class="btn sm '+(f.which==='this'?'primary':'')+'" data-act="tgweek" data-w="this">Tuần này</button><button class="btn sm '+(f.which==='next'?'primary':'')+'" data-act="tgweek" data-w="next">Tuần sau</button></div>';
  h+='<div class="card">'+DAYN.map(function(n,i){return '<label class="f" for="tg'+i+'">'+n+' · '+fd(addD(ws,i))+' (đ)</label><input id="tg'+i+'" type="text" inputmode="numeric" data-k="form.days.'+i+'" value="'+esc(f.days[i])+'">'}).join('')+
    '<label class="f" for="tgall">Hoặc nhập tổng cả tuần rồi chia đều (đ)</label><div class="row" style="gap:8px"><input id="tgall" type="text" inputmode="numeric" data-k="form.all" value="'+esc(f.all||'')+'"><button class="btn" data-act="tgsplit">Chia đều</button></div></div>';
  return h+formFoot('tgsave','Lưu chỉ tiêu');
}
function loadTg(f){
  var t=D.tg.find(function(x){return x.storeId===f.storeId&&x.week===f.week});
  f.days=DAYN.map(function(_,i){return t&&t.days&&t.days[i]?String(t.days[i]):''});
}

/* ---- gắn vào app ---- */
var _tabsFor=tabsFor;
tabsFor=function(){
  var t=_tabsFor(),r=role();
  if(r==='CEO'||r==='AM')t.splice(1,0,['daily','Hôm nay']);
  return t;
};
var _viewHome=viewHome;
viewHome=function(){
  if(S.tab==='daily')return viewDaily();
  var h=_viewHome();
  if(role()==='OM')return h+omAmSection();
  if(role()!=='CEO')return h;
  var k='<h2>Lỗi cần chú ý</h2>',i=h.indexOf(k),c=homeStats();
  return i>=0?h.slice(0,i)+c+h.slice(i):h+c;
};
var _viewForm=viewForm;
viewForm=function(){
  var k=S.form&&S.form.kind;
  if(k==='dr')return drForm();
  if(k==='tg')return tgForm();
  return _viewForm();
};
var _act=act;
act=async function(a,d){
  var f=S.form,m=me();
  if(/^(dsubmit|tgsave|dissuedone|dcfgsave)$/.test(a)){try{await sb.auth.getSession()}catch(e){}}
  switch(a){
    case 'dopen':{
      var sid=d.store,slot=d.slot,dt=vnDate(),ex=getDr(sid,dt,slot),nf;
      if(ex){nf=clone(ex);nf.kind='dr';nf.ro=false;nf.newIssues=[];nf.photos=nf.photos||[];nf.extra=nf.extra||{};nf.rev=nf.rev||{};
        var il=items(slot).slice(),itm={};il.forEach(function(x){itm[x[0]]={v:null,note:''}});(ex.items||[]).forEach(function(i){if(!itm[i.id])il.push([i.id,i.l]);itm[i.id]={v:i.v,note:i.note||''}});nf.items=itm;nf.itemList=il}
      else{
        var items2={};items(slot).forEach(function(x){items2[x[0]]={v:null,note:''}});
        var rd=addD(dt,-1);
        nf={kind:'dr',itemList:items(slot),storeId:sid,slot:slot,date:dt,items:items2,extra:{},photos:[],note:'',newIssues:[],rev:{counter:'',app:'',reason:''},revDate:rd};
      }
      nf.revDate=addD(dt,-1);
      if(slot==='rev')nf.rev.target=targetFor(sid,nf.revDate);
      S.form=nf;S.tab='daily';window.scrollTo(0,0);return render();
    }
    case 'dview':{
      var r=getDr(d.store,d.date,d.slot);if(!r)return;
      var v=clone(r);v.kind='dr';v.ro=true;v.photos=v.photos||[];v.extra=v.extra||{};v.rev=v.rev||{};v.revDate=addD(v.date,-1);
      var it={};(v.items||[]).forEach(function(i){it[i.id]={v:i.v,note:i.note}});v.itemList=(v.items||[]).map(function(i){return [i.id,i.l]});v.items=it;
      S.form=v;window.scrollTo(0,0);return render();
    }
    case 'dyn':if(f&&f.kind==='dr'){f.items[d.id].v=d.v;return render()}break;
    case 'dphotodel':if(f&&f.kind==='dr'){f.photos.splice(Number(d.i),1);return render()}break;
    case 'dissueadd':if(f&&f.kind==='dr'){f.newIssues.push({text:'',solution:'',due:''});return render()}break;
    case 'dissuedel':if(f&&f.kind==='dr'){f.newIssues.splice(Number(d.i),1);return render()}break;
    case 'dissuedone':return guard(async function(){
      var i=D.di.find(function(x){return x.id===d.id});if(!i)return;
      var r=await sb.from('docs').update({data:Object.assign({},i,{id:undefined,status:'done',doneAt:new Date().toISOString(),doneBy:m.name}),updated_at:new Date().toISOString()}).eq('coll','di').eq('id',d.id);
      if(r.error)throw r.error;i.status='done';toast('Đã đóng việc tồn');render();schedule();
    });
    case 'dsubmit':return guard(async function(){
      var miss=null,tot=0;
      if(f.slot==='rev'){
        if(!String(f.rev.counter).trim()||!String(f.rev.app).trim())miss='Nhập doanh thu tại quầy và kênh app (nhập 0 nếu không có)';
        tot=num(f.rev.counter)+num(f.rev.app);
        if(!miss&&num(f.rev.target)>0&&tot<num(f.rev.target)&&!String(f.rev.reason||'').trim())miss='Dưới chỉ tiêu, hãy ghi nguyên nhân';
      }else{
        var its=f.itemList||items(f.slot);
        for(var i=0;i<its.length;i++){var x=f.items[its[i][0]];
          if(!x||!x.v){miss='Chưa chọn: '+its[i][1];break}
          if(x.v==='bad'&&!String(x.note||'').trim()){miss='Ghi mô tả vấn đề: '+its[i][1];break}}
        if(!miss&&!f.photos.length)miss='Cần ít nhất 1 ảnh minh chứng';
      }
      if(!miss){for(var j=0;j<f.newIssues.length;j++){var n=f.newIssues[j];if((n.solution||n.due)&&!String(n.text||'').trim()){miss='Dòng lỗi mới thiếu nội dung lỗi';break}}}
      if(miss){toast(miss);return}
      var doc={storeId:f.storeId,storeName:storeName(f.storeId),date:f.date,slot:f.slot,staffId:m.id,staffName:m.name,photos:f.photos,note:f.note||'',extra:f.extra||{}};
      if(f.slot==='rev'){doc.revDate=f.revDate;doc.rev={counter:num(f.rev.counter),app:num(f.rev.app),total:tot,target:num(f.rev.target),pct:num(f.rev.target)>0?Math.round(tot/num(f.rev.target)*1000)/10:null,reason:f.rev.reason||''}}
      else doc.items=(f.itemList||items(f.slot)).map(function(x){var v=f.items[x[0]];return {id:x[0],l:x[1],v:v.v,note:v.v==='bad'?v.note:''}});
      var id=f.storeId+'_'+f.date+'_'+f.slot;
      var r=await sb.from('docs').upsert({coll:'dr',id:id,data:doc,updated_at:new Date().toISOString()},{onConflict:'coll,id'});
      if(r.error)throw r.error;
      var news=f.newIssues.filter(function(n){return String(n.text||'').trim()});
      if(news.length){
        var rows=news.map(function(n){return {coll:'di',id:id8()+Math.random().toString(36).slice(2,4),data:{storeId:f.storeId,storeName:storeName(f.storeId),date:f.date,slot:f.slot,text:n.text.trim(),solution:n.solution||'',due:n.due||'',status:'open',staffId:m.id,staffName:m.name,createdAt:new Date().toISOString()}}});
        var r2=await sb.from('docs').insert(rows);if(r2.error)throw r2.error;
      }
      S.form=null;S.tab='daily';toast('Đã gửi '+SLOTS[f.slot].name.toLowerCase());await sync();
    });
    case 'dcfgadd':if(S.dailyDraft){S.dailyDraft[d.slot].push({id:'x'+id8(),label:''});return render()}break;
    case 'dcfgdel':if(S.dailyDraft){S.dailyDraft[d.slot].splice(Number(d.i),1);return render()}break;
    case 'dcfgup':if(S.dailyDraft){var ar=S.dailyDraft[d.slot],i2=Number(d.i);if(i2>0){var tmp=ar[i2];ar[i2]=ar[i2-1];ar[i2-1]=tmp}S.dirty=false;return draw()}break;
    case 'dcfgreset':S.dailyDraft=null;return render();
    case 'dcfgsave':if(!S.isCEO)return;return guard(async function(){
      var dd=S.dailyDraft;if(!dd)return;var out={};
      for(var sl of ['am','pm']){
        var list=dd[sl].map(function(x){return {id:x.id,label:String(x.label||'').trim()}}).filter(function(x){return x.label});
        if(!list.length){toast('Mỗi khung cần ít nhất 1 hạng mục');return}
        out[sl]=list;
      }
      out.updatedAt=new Date().toISOString();
      var r=await sb.from('docs').upsert({coll:'config',id:'daily',data:out,updated_at:new Date().toISOString()},{onConflict:'coll,id'});
      if(r.error)throw r.error;
      D.cfg=out;S.dailyDraft=null;toast('Đã lưu hạng mục báo cáo ngày');render();sync();
    });
    case 'tgopen':{
      var w=wkStart(vnDate());
      S.form={kind:'tg',storeId:d.store,week:w,which:'this',days:[],all:''};loadTg(S.form);window.scrollTo(0,0);return render();
    }
    case 'tgweek':if(f&&f.kind==='tg'){f.which=d.w;f.week=d.w==='next'?addD(wkStart(vnDate()),7):wkStart(vnDate());loadTg(f);return render()}break;
    case 'tgsplit':if(f&&f.kind==='tg'){var a1=num(f.all);if(!a1){toast('Nhập tổng cả tuần trước');return}f.days=DAYN.map(function(){return String(Math.round(a1/7))});S.dirty=false;return draw()}break;
    case 'tgsave':if(f&&f.kind==='tg')return guard(async function(){
      var days=f.days.map(num);
      if(!days.some(function(x){return x>0})){toast('Nhập ít nhất một ngày');return}
      var r=await sb.from('docs').upsert({coll:'tg',id:f.storeId+'_'+f.week,data:{storeId:f.storeId,week:f.week,days:days,staffId:m.id,staffName:m.name,updatedAt:new Date().toISOString()},updated_at:new Date().toISOString()},{onConflict:'coll,id'});
      if(r.error)throw r.error;
      S.form=null;S.tab='daily';toast('Đã lưu chỉ tiêu tuần');await sync();
    });
  }
  return _act(a,d);
};

/* ---- Tổng quan (CEO): thống kê báo cáo ngày ---- */
function homeStats(){
  var dt=day(),stores=S.cfg.stores,N=stores.length,now=vnDate();
  var h='<div class="card"><div class="row between" style="align-items:center;gap:8px"><b>Báo cáo ngày cửa hàng</b><input id="hday" type="date" value="'+esc(dt)+'" min="'+esc(addD(now,-44))+'" max="'+esc(now)+'" style="max-width:160px" aria-label="Chọn ngày"></div>';
  if(!D.ready)return h+'<div class="muted small" style="margin-top:8px">Đang tải…</div></div>';
  if(!N)return h+'<div class="muted small" style="margin-top:8px">Chưa có cửa hàng.</div></div>';
  ['am','rev','pm'].forEach(function(s){
    var done=stores.filter(function(st){return getDr(st.id,dt,s)}),lt=done.filter(function(st){return late(getDr(st.id,dt,s))}),miss=stores.filter(function(st){return !getDr(st.id,dt,s)});
    h+='<div style="margin-top:12px"><div class="row between small"><span><b>'+SLOTS[s].name+'</b> <span class="muted">('+SLOTS[s].hint.toLowerCase()+')</span></span><span>Đã nộp '+done.length+'/'+N+(lt.length?' · <span style="color:var(--warn)">trễ '+lt.length+'</span>':'')+'</span></div><div class="bar" style="margin-top:6px"><i style="width:'+(done.length/N*100)+'%"></i></div>'+
      (miss.length?'<div class="chips" style="margin-top:8px">'+miss.map(function(st){return '<span class="chip err">'+esc(st.name)+'</span>'}).join('')+'</div>':'<div class="small" style="margin-top:6px;color:var(--ok)">Đủ '+N+' cửa hàng.</div>')+'</div>';
  });
  h+='</div>';
  /* bảng theo cửa hàng trong ngày */
  var cell=function(st,s){
    var r=getDr(st.id,dt,s);if(!r)return '<span class="muted">—</span>';
    var t=r.serverAt?vnHM(new Date(r.serverAt)):'';
    return '<button class="btn sm" style="min-height:28px;padding:2px 8px" data-act="dview" data-store="'+esc(st.id)+'" data-slot="'+s+'" data-date="'+esc(dt)+'">'+pill((late(r)?'Trễ ':'')+t,late(r)?'warn':'ok')+'</button>';
  };
  var rows=stores.map(function(st){
    var rv=getDr(st.id,dt,'rev'),tot=rv&&rv.rev?num(rv.rev.total):null,tg=rv&&rv.rev?num(rv.rev.target):0;
    var rcell=rv?'<b>'+vnd(tot)+'</b>'+(tg>0?' <span class="'+(tot>=tg?'':'warn')+' small">'+Math.round(tot/tg*100)+'%</span>':''):'<span class="muted">—</span>';
    var oi=openIssues(st.id).length;
    return '<tr><td>'+esc(st.name)+'</td><td>'+cell(st,'am')+'</td><td>'+rcell+'</td><td>'+cell(st,'pm')+'</td><td>'+(oi?'<span class="pill warn">'+oi+'</span>':'<span class="muted">0</span>')+'</td></tr>';
  }).join('');
  h+='<div class="card" style="margin-top:12px"><b>Chi tiết theo cửa hàng · '+esc(fd(dt))+'</b><div style="overflow-x:auto;margin-top:8px"><table class="dtb" style="width:100%;min-width:480px"><thead><tr><th style="text-align:left">Cửa hàng</th><th>Sáng</th><th>Doanh thu (đ)</th><th>Chiều</th><th>Việc tồn</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="muted small" style="margin-top:6px">Bấm vào giờ nộp để xem nội dung và ảnh. Doanh thu là của ngày hôm trước ngày nộp.</div></div>';
  /* doanh thu 7 ngày (theo ngày nộp) */
  var days=[];for(var i=6;i>=0;i--)days.push(addD(dt,-i));
  var colTot=days.map(function(){return 0}),colTg=days.map(function(){return 0}),gT=0,gG=0;
  var r7=stores.map(function(st){
    var sum=0,sg=0;
    var tds=days.map(function(d,j){var r=getDr(st.id,d,'rev');if(!r||!r.rev)return '<td class="muted">—</td>';var t=num(r.rev.total),g=num(r.rev.target);sum+=t;sg+=g;colTot[j]+=t;colTg[j]+=g;return '<td>'+(Math.round(t/1e5)/10).toLocaleString('vi-VN')+'</td>'});
    gT+=sum;gG+=sg;
    return '<tr><td>'+esc(st.name)+'</td>'+tds.join('')+'<td><b>'+(Math.round(sum/1e5)/10).toLocaleString('vi-VN')+'</b></td><td>'+(sg>0?Math.round(sum/sg*100)+'%':'—')+'</td></tr>';
  }).join('');
  h+='<div class="card" style="margin-top:12px"><b>Doanh thu 7 ngày đến '+esc(fd(dt))+' (triệu đồng)</b><div style="overflow-x:auto;margin-top:8px"><table class="dtb" style="width:100%;min-width:620px"><thead><tr><th style="text-align:left">Cửa hàng</th>'+days.map(function(d){return '<th>'+esc(d.slice(8)+'/'+d.slice(5,7))+'</th>'}).join('')+'<th>Tổng</th><th>% CT</th></tr></thead><tbody>'+r7+'<tr><td><b>Toàn hệ thống</b></td>'+colTot.map(function(t){return '<td><b>'+(Math.round(t/1e5)/10).toLocaleString('vi-VN')+'</b></td>'}).join('')+'<td><b>'+(Math.round(gT/1e5)/10).toLocaleString('vi-VN')+'</b></td><td>'+(gG>0?Math.round(gT/gG*100)+'%':'—')+'</td></tr></tbody></table></div><div class="muted small" style="margin-top:6px">Cột ngày là ngày nộp báo cáo. % CT so với chỉ tiêu của các ngày đã có báo cáo.</div></div>';
  return h;
}

/* ---- Tổng quan (OM): báo cáo ngày, tuần, tháng của các AM ---- */
function omAmSection(){
  var ams=S.staff.filter(function(x){return x.role==='AM'});
  var h='<h2>Báo cáo của các AM</h2>';
  if(!ams.length)return h+'<div class="empty">Chưa có AM nào.</div>';
  h+=homeStats();
  ['weekly','monthly'].forEach(function(t){
    var req=(S.cfg.perms.AM||[]).indexOf(t)>=0,per=periodOf(t);
    if(!req){h+='<div class="card" style="margin-top:12px"><b>'+TYPE_LABEL[t]+'</b><div class="small muted" style="margin-top:6px">AM chưa được giao loại báo cáo này. CEO bật trong Quản trị, mục "Ai phải nộp loại báo cáo nào".</div></div>';return}
    var done=ams.filter(function(a){return hasReport(t,a.id)}),miss=ams.filter(function(a){return !hasReport(t,a.id)});
    h+='<div class="card" style="margin-top:12px"><div class="row between"><b>'+TYPE_LABEL[t]+' của AM</b><span class="small muted">'+esc(periodLabel(t,per))+'</span></div><div class="row between small" style="margin:8px 0 6px"><span>Đã nộp '+done.length+'/'+ams.length+'</span></div><div class="bar"><i style="width:'+(done.length/ams.length*100)+'%"></i></div>'+
      (miss.length?'<div class="chips" style="margin-top:10px">'+miss.map(function(a){return '<span class="chip err">'+esc(a.name)+'</span>'}).join('')+'</div>':'<div class="small" style="margin-top:8px;color:var(--ok)">Đủ báo cáo.</div>')+'</div>';
    var list=S.reports.filter(function(x){return x.type===t&&x.period===per&&ams.some(function(a){return a.id===x.staffId})});
    h+=list.map(function(x){return reportCard(x,true)}).join('');
  });
  return h;
}

/* ---- Quản trị: sửa hạng mục báo cáo ngày ---- */
function adminCard(){
  if(!S.dailyDraft){S.dailyDraft={};['am','pm'].forEach(function(sl){S.dailyDraft[sl]=items(sl).map(function(x){return {id:x[0],label:x[1]}})})}
  var h='<h2>Hạng mục báo cáo ngày</h2><div class="card"><p class="muted small">Sửa nội dung, thêm, xóa hoặc đổi thứ tự. Áp dụng cho báo cáo nộp từ lần sau. Báo cáo đã nộp giữ nguyên nội dung cũ.</p>';
  [['am','Khung sáng (trước 7:00)'],['pm','Khung chiều (trước 17:30)']].forEach(function(p){
    var sl=p[0];
    h+='<div style="margin-top:12px"><b>'+p[1]+'</b>'+S.dailyDraft[sl].map(function(x,i){
      return '<div class="row" style="gap:6px;margin-top:8px;align-items:center"><input style="flex:1;min-width:0" data-k="dailyDraft.'+sl+'.'+i+'.label" value="'+esc(x.label)+'" aria-label="Hạng mục '+(i+1)+'"><button class="btn sm" data-act="dcfgup" data-slot="'+sl+'" data-i="'+i+'" aria-label="Đưa lên">↑</button><button class="btn sm danger" data-act="dcfgdel" data-slot="'+sl+'" data-i="'+i+'" aria-label="Xóa">×</button></div>';
    }).join('')+'<button class="btn sm" style="margin-top:8px" data-act="dcfgadd" data-slot="'+sl+'">+ Thêm hạng mục</button></div>';
  });
  h+='<div class="row" style="gap:8px;margin-top:14px"><button class="btn" data-act="dcfgreset">Hoàn tác</button><button class="btn primary" data-act="dcfgsave">Lưu hạng mục</button></div><p class="muted small" style="margin-top:8px">Khung doanh thu có cấu trúc riêng (quầy, app, chỉ tiêu) nên không sửa ở đây.</p></div>';
  return h;
}
var _va2=viewAdmin;
viewAdmin=function(){
  var h=_va2(),k='<h2>Nhân sự</h2>',i=h.indexOf(k);
  var c=adminCard();
  return i>=0?h.slice(0,i)+c+h.slice(i):h+c;
};

/* ---- xuất Excel: thêm sheet ---- */
window.__exportHooks=window.__exportHooks||[];
window.__exportHooks.push(async function(X,wb){
  var all=[],from=0,k;
  for(;;){
    var r=await sb.from('docs').select('id,data').eq('coll','dr').order('id').range(from,from+999);
    if(r.error)throw r.error;all=all.concat(r.data||[]);if((r.data||[]).length<1000)break;from+=1000;
  }
  var rows=[['Ngày','Cửa hàng','Khung','Người nộp','Giờ máy chủ (VN)','Trạng thái','Doanh thu quầy','Doanh thu app','Tổng doanh thu','Chỉ tiêu','% chỉ tiêu','Nguyên nhân','Mục không đạt','Số ảnh','Ghi chú']];
  all.map(function(x){return x.data}).sort(function(a,b){return (a.date+a.slot)<(b.date+b.slot)?-1:1}).forEach(function(d){
    var rv=d.rev||{},bad=(d.items||[]).filter(function(i){return i.v==='bad'}).map(function(i){return i.l+': '+i.note}).join('; ');
    rows.push([d.date,d.storeName||'',SLOTS[d.slot]?SLOTS[d.slot].name:d.slot,d.staffName||'',d.serverAt?vnDate(new Date(d.serverAt))+' '+vnHM(new Date(d.serverAt)):'',late(d)?'Nộp trễ':'Đúng giờ',rv.counter==null?'':rv.counter,rv.app==null?'':rv.app,rv.total==null?'':rv.total,rv.target==null?'':rv.target,rv.pct==null?'':rv.pct,rv.reason||'',bad,(d.photos||[]).length,d.note||'']);
  });
  X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(rows),'Báo cáo ngày CH');
  var di=await sb.from('docs').select('id,data').eq('coll','di').limit(5000);
  if(di.error)throw di.error;
  var r2=[['Ngày tạo','Cửa hàng','Lỗi','Giải pháp','Hạn','Trạng thái','Người tạo']];
  (di.data||[]).map(function(x){return x.data}).sort(function(a,b){return a.date<b.date?-1:1}).forEach(function(d){r2.push([d.date,d.storeName||'',d.text,d.solution||'',d.due||'',d.status==='open'?'Đang mở':'Đã xong',d.staffName||''])});
  X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(r2),'Việc tồn');
});
})();
