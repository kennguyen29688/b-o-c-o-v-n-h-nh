'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const addDays=(s,n)=>{const [y,m,d]=s.split('-').map(Number);const x=new Date(y,m-1,d+n);return ymd(x)};
const weekStart=()=>{const x=new Date();x.setDate(x.getDate()-((x.getDay()+6)%7));return ymd(x)};
const monthKey=()=>today().slice(0,7);
const fmtDate=s=>{const p=String(s||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s};
const fmtTime=iso=>{try{return new Date(iso).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'})}catch(e){return ''}};
const clone=o=>JSON.parse(JSON.stringify(o));
const uid8=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const F=(id,label,type,required)=>({id,label,type:type||'text',required:!!required});

const TYPES=['daily','weekly','monthly'];
const TYPE_LABEL={daily:'Báo cáo ngày',weekly:'Báo cáo tuần',monthly:'Báo cáo tháng'};
const ROLE_LABEL={CEO:'CEO',AM:'Quản lý khu vực (AM)',OM:'Quản lý vận hành (OM)',CH:'Cửa hàng'};
const ST_LABEL={ok:'Đạt',mo:'Chờ cửa hàng phản hồi',da_phan_hoi:'Chờ duyệt đóng',da_dong:'Đã đóng'};

const DEF={
  maxStores:6,
  stores:[],
  criteria:[
    {id:'c1',label:'Vệ sinh khu bếp và khu bán hàng'},
    {id:'c2',label:'Đồng phục, thái độ nhân viên'},
    {id:'c3',label:'Nhân viên ra vỉa hè đón khách, order'},
    {id:'c4',label:'Chất lượng món theo chuẩn công thức'},
    {id:'c5',label:'Bảo quản nguyên liệu, bán thành phẩm (FIFO, nhãn ngày)'},
    {id:'c6',label:'Checklist ca được làm đầy đủ'},
    {id:'c7',label:'Quy trình POS, hóa đơn, đối soát tiền'},
    {id:'c8',label:'Biển hiệu, mặt tiền, trưng bày'}
  ],
  forms:{
    daily:[F('d1','Việc đã hoàn thành hôm nay','textarea',true),F('d2','Doanh thu các cửa hàng phụ trách (VNĐ)','number'),F('d3','Vấn đề phát sinh','textarea'),F('d4','Tiến độ việc OM giao','textarea'),F('d5','Kế hoạch ngày mai','textarea',true)],
    weekly:[F('w1','Kết quả tuần so với mục tiêu','textarea',true),F('w2','Doanh thu tuần (VNĐ)','number'),F('w3','Điểm nổi bật','textarea'),F('w4','Vấn đề còn tồn đọng','textarea'),F('w5','Nhân sự: tuyển mới, nghỉ việc, thiếu người','textarea'),F('w6','Đề xuất','textarea'),F('w7','Kế hoạch tuần sau','textarea',true)],
    monthly:[F('m1','Tổng kết tháng so với mục tiêu','textarea',true),F('m2','Doanh thu toàn bộ khu vực (VNĐ)','number'),F('m3','Số cửa hàng đã audit, điểm QC trung bình','textarea'),F('m4','Lỗi đã đóng, lỗi còn mở','textarea'),F('m5','Nhân sự và đào tạo','textarea'),F('m6','Chi phí, hao hụt','textarea'),F('m7','Đề xuất lên CEO','textarea'),F('m8','Kế hoạch tháng sau','textarea',true)]
  },
  perms:{AM:['daily','weekly'],OM:['weekly','monthly'],CH:[]}
};

const S={uid:null,email:'',ceoDoc(){return S.staff.find(s=>s.role==='CEO'&&s.email&&String(s.email).toLowerCase()===S.email)},get isCEO(){return !!S.ceoDoc()},cfg:clone(DEF),staff:[],links:{},reports:[],qc:[],tab:'home',form:null,draftCfg:null,rtype:null,rscope:'mine',adminForm:'daily',dirty:false,err:'',got:{}};
let DBH=null;

function mergeCfg(d){
  const c=clone(DEF);
  if(!d)return c;
  if(typeof d.maxStores==='number')c.maxStores=d.maxStores;
  if(Array.isArray(d.stores))c.stores=d.stores;
  if(Array.isArray(d.criteria))c.criteria=d.criteria;
  if(d.forms)TYPES.forEach(t=>{if(Array.isArray(d.forms[t]))c.forms[t]=d.forms[t]});
  if(d.perms)['AM','OM','CH'].forEach(r=>{if(Array.isArray(d.perms[r]))c.perms[r]=d.perms[r]});
  return c;
}
const staffById=id=>S.staff.find(s=>s.id===id);
const storeById=id=>S.cfg.stores.find(s=>s.id===id);
const storeName=id=>(storeById(id)||{}).name||'Cửa hàng đã xóa';
function me(){
  const c=S.ceoDoc();if(c)return {id:'ceo',name:c.name||'CEO',role:'CEO'};
  return S.staff.find(s=>s.role!=='CEO'&&s.email&&String(s.email).toLowerCase()===S.email)||null;
}
const role=()=>{const m=me();return m?m.role:null};
function myStoreIds(){
  const m=me();if(!m)return [];
  if(m.role==='CEO'||m.role==='OM')return S.cfg.stores.map(s=>s.id);
  if(m.role==='AM')return S.cfg.stores.filter(s=>s.amId===m.id).map(s=>s.id);
  if(m.role==='CH')return m.storeId?[m.storeId]:[];
  return [];
}
const visibleQC=()=>{const ids=myStoreIds();return S.qc.filter(q=>ids.includes(q.storeId))};
function myTypes(){const r=role();if(r==='CEO')return TYPES.slice();return (S.cfg.perms[r]||[]).slice()}
const periodOf=t=>t==='daily'?today():t==='weekly'?weekStart():monthKey();
const keyOf=(t,sid,p)=>t+'_'+sid+'_'+p;
function periodLabel(t,p){
  if(t==='daily')return fmtDate(p);
  if(t==='weekly')return 'Tuần '+fmtDate(p)+' đến '+fmtDate(addDays(p,6));
  return 'Tháng '+p.slice(5)+'/'+p.slice(0,4);
}
const hasReport=(t,sid)=>S.reports.some(r=>r.key===keyOf(t,sid,periodOf(t)));
const reportFor=(t,sid)=>S.reports.find(r=>r.key===keyOf(t,sid,periodOf(t)));

function toast(msg){const t=$('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>{t.style.display='none'},3200)}

/* ---------- dữ liệu (Supabase) ---------- */
let sb=null;

/* Lớp tương thích: dùng bảng docs(coll,id,data) và phát lại thay đổi cho giao diện */
function makeDB(sb){
  const T='docs';
  const subs=[];
  const split=p=>{const i=p.indexOf('/');return [p.slice(0,i),p.slice(i+1)]};
  const wrap=r=>({id:r.id,exists:true,data:()=>r.data});
  const none=id=>({id,exists:false,data:()=>undefined});
  async function fetchColl(coll){const {data,error}=await sb.from(T).select('id,data').eq('coll',coll).order('updated_at',{ascending:false}).limit(2000);if(error)throw error;return data||[]}
  async function fetchOne(coll,id){const {data,error}=await sb.from(T).select('id,data').eq('coll',coll).eq('id',id).maybeSingle();if(error)throw error;return data}
  async function run(o){try{await o.fn()}catch(e){if(o.err)o.err(e)}}
  function sub(coll,fn,err){const o={coll,fn,err};subs.push(o);run(o);return()=>{const i=subs.indexOf(o);if(i>=0)subs.splice(i,1)}}
  const pend=new Set();let tm=null;
  function touch(coll){
    if(coll)pend.add(coll);else pend.add('*');
    clearTimeout(tm);
    tm=setTimeout(()=>{const c=Array.from(pend);pend.clear();subs.filter(s=>c.indexOf('*')>=0||c.indexOf(s.coll)>=0).forEach(run)},150);
  }
  sb.channel('docs-live').on('postgres_changes',{event:'*',schema:'public',table:T},p=>{const r=(p.new&&p.new.coll)?p.new:p.old;touch(r&&r.coll)}).subscribe();
  setInterval(()=>{subs.forEach(run)},30000);
  const stamp=()=>new Date().toISOString();
  function doc(path){
    const parts=split(path),coll=parts[0],id=parts[1];
    return {
      id,path,
      async get(){const r=await fetchOne(coll,id);return r?wrap(r):none(id)},
      async set(data){const {error}=await sb.from(T).upsert({coll,id,data,updated_at:stamp()});if(error)throw error;touch(coll)},
      async update(data){const r=await fetchOne(coll,id);if(!r)throw new Error('Không tìm thấy bản ghi');const {error}=await sb.from(T).upsert({coll,id,data:Object.assign({},r.data,data),updated_at:stamp()});if(error)throw error;touch(coll)},
      async delete(){const {error}=await sb.from(T).delete().eq('coll',coll).eq('id',id);if(error)throw error;touch(coll)},
      onSnapshot(next,err){return sub(coll,async()=>{const r=await fetchOne(coll,id);next(r?wrap(r):none(id))},err)}
    };
  }
  function collection(coll,q){
    q=q||{};
    const mk=o=>collection(coll,Object.assign({},q,o));
    const load=async()=>{
      let rows=await fetchColl(coll);
      if(q.ord){const f=q.ord.f,d=q.ord.d==='desc'?-1:1;rows.sort((a,b)=>{const x=a.data&&a.data[f],y=b.data&&b.data[f];return (x>y?1:x<y?-1:0)*d})}
      if(q.lim)rows=rows.slice(0,q.lim);
      return {docs:rows.map(wrap),size:rows.length};
    };
    return {
      orderBy:(f,d)=>mk({ord:{f,d}}),
      limit:n=>mk({lim:n}),
      get:load,
      onSnapshot:(next,err)=>sub(coll,async()=>next(await load()),err),
      doc:id=>doc(coll+'/'+(id||uid8())),
      async add(data){const r=doc(coll+'/'+uid8());await r.set(data);return r}
    };
  }
  return {doc,collection};
}

function showLogin(msg){
  $('#who').textContent='Đăng nhập';
  $('#navin').innerHTML='';
  $('#app').innerHTML='<h2>Đăng nhập</h2><div class="card"><label class="f" for="lg_email" style="margin-top:0">Email</label><input id="lg_email" type="text" autocomplete="username" inputmode="email"><label class="f" for="lg_pw">Mật khẩu</label><input id="lg_pw" type="password" autocomplete="current-password">'+
    (msg?'<p style="color:var(--bad);font-weight:600">'+esc(msg)+'</p>':'')+'<div style="margin-top:14px"><button class="btn primary" data-act="login">Đăng nhập</button></div></div><p class="muted small">Tài khoản do CEO cấp. Quên mật khẩu thì liên hệ CEO.</p>';
}
async function doLogin(){
  const e=$('#lg_email').value.trim(),p=$('#lg_pw').value;
  if(!e||!p){showLogin('Nhập email và mật khẩu.');return}
  const r=await sb.auth.signInWithPassword({email:e,password:p});
  if(r.error){showLogin('Sai email hoặc mật khẩu.');return}
  location.reload();
}

async function boot(){
  const CFG=window.APP_CONFIG||{};
  if(!CFG.SUPABASE_URL||/YOUR/.test(CFG.SUPABASE_URL)||!window.supabase){$('#app').innerHTML='<div class="empty">Chưa cấu hình Supabase. Mở file config.js và điền SUPABASE_URL và SUPABASE_ANON_KEY.</div>';return}
  sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY);
  const sess=await sb.auth.getSession();
  const session=sess&&sess.data&&sess.data.session;
  if(!session){showLogin();return}
  S.uid=session.user.id;
  S.email=String(session.user.email||'').toLowerCase();
  $('#outBtn').hidden=false;
  DBH=makeDB(sb);
  const err=e=>{S.err=(e&&e.message)||'Lỗi kết nối';render()};
  const timer=setTimeout(()=>{if(!S.got.staff){S.err='Chưa kết nối được dữ liệu. Kiểm tra mạng rồi tải lại.';render()}},10000);
  DBH.doc('config/app').onSnapshot(s=>{S.got.cfg=1;S.cfg=mergeCfg(s.exists?s.data():null);render()},err);
  DBH.collection('staff').onSnapshot(s=>{clearTimeout(timer);S.got.staff=1;S.staff=s.docs.map(d=>Object.assign({id:d.id},d.data()));S.staff.sort((a,b)=>String(a.name).localeCompare(String(b.name),'vi'));render()},err);
  DBH.collection('reports').orderBy('createdAt','desc').limit(400).onSnapshot(s=>{S.got.rep=1;S.reports=s.docs.map(d=>Object.assign({id:d.id},d.data()));render()},err);
  DBH.collection('qc').orderBy('createdAt','desc').limit(400).onSnapshot(s=>{S.got.qc=1;S.qc=s.docs.map(d=>Object.assign({id:d.id},d.data()));render()},err);
}

/* ---------- khung chung ---------- */
let rq=0;
function render(){
  const a=document.activeElement;
  if(a&&a.closest&&a.closest('#app')&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){S.dirty=true;return}
  S.dirty=false;
  cancelAnimationFrame(rq);
  rq=requestAnimationFrame(draw);
}
function draw(){
  const y=window.scrollY;
  const m=me();
  $('#adminBtn').hidden=!S.isCEO;
  $('#who').textContent=m?(m.name+' · '+(ROLE_LABEL[m.role]||'')):(S.email||'');
  let html='';
  if(S.err)html+='<div class="card" style="border-color:var(--bad)">'+esc(S.err)+'</div>';
  if(!m){html+=viewPick();$('#navin').innerHTML='';}
  else if(S.form){html+=viewForm();$('#navin').innerHTML=navHtml(true)}
  else if(S.tab==='admin'&&S.isCEO){html+=viewAdmin();$('#navin').innerHTML=navHtml(true)}
  else{
    html+=({home:viewHome,feed:viewFeed,report:viewReport,qc:viewQC,fix:viewFix}[S.tab]||viewHome)();
    $('#navin').innerHTML=navHtml(false);
  }
  $('#app').innerHTML=html;
  window.scrollTo(0,y);
}
function tabsFor(){
  const r=role();const t=[['home','Tổng quan'],['feed','Bảng tin']];
  if(myTypes().length)t.push(['report','Báo cáo']);
  if(r!=='CH')t.push(['qc','QC']);
  t.push(['fix','Lỗi']);
  return t;
}
function fixCount(){
  const r=role();const v=visibleQC();
  if(r==='CH'||r==='CEO')return v.filter(q=>q.status==='mo').length+(r==='CEO'?v.filter(q=>q.status==='da_phan_hoi').length:0);
  return v.filter(q=>q.status==='da_phan_hoi').length+ (r==='OM'||r==='AM'?v.filter(q=>q.status==='mo').length:0);
}
function navHtml(){
  return tabsFor().map(([k,l])=>{
    const b=k==='fix'&&fixCount()?'<span class="badge">'+fixCount()+'</span>':'';
    return '<button data-act="tab" data-tab="'+k+'" class="'+((S.tab===k&&!S.form&&S.tab!=='admin')?'on':'')+'">'+l+b+'</button>';
  }).join('');
}
function pill(txt,cls){return '<span class="pill '+cls+'">'+esc(txt)+'</span>'}
function tiles(a){return '<div class="tiles">'+a.map(x=>'<div class="tile"><b>'+esc(x[0])+'</b><span>'+esc(x[1])+'</span></div>').join('')+'</div>'}
function setPath(o,path,v){
  const p=path.split('.');let c=o;
  for(let i=0;i<p.length-1;i++){if(c[p[i]]==null)c[p[i]]={};c=c[p[i]]}
  c[p[p.length-1]]=v;
}

/* ---------- chọn tên lần đầu ---------- */
function viewPick(){
  if(!S.got.staff)return '<div class="empty">Đang tải…</div>';
  return '<h2>Chưa có quyền truy cập</h2><div class="card"><p>Tài khoản <b>'+esc(S.email)+'</b> chưa được CEO thêm vào danh sách nhân sự.</p><p class="muted">Nhờ CEO thêm đúng email này trong mục Quản trị, sau đó tải lại trang.</p></div>';
}

/* ---------- tổng quan ---------- */
function dueRows(m){
  return myTypes().map(t=>{
    const r=reportFor(t,m.id);
    return '<div class="card row between"><div><b>'+TYPE_LABEL[t]+'</b><div class="small muted">'+esc(periodLabel(t,periodOf(t)))+'</div></div><div class="row">'+(r?pill('Đã nộp','ok'):pill('Chưa nộp','warn'))+'<button class="btn sm '+(r?'':'primary')+'" data-act="rform" data-type="'+t+'">'+(r?'Sửa':'Viết báo cáo')+'</button></div></div>';
  }).join('');
}
function viewHome(){
  const r=role(),m=me(),td=today();let h='';
  const vis=visibleQC();
  const open=vis.filter(q=>q.status==='mo'),wait=vis.filter(q=>q.status==='da_phan_hoi');
  if(r==='CEO'){
    const qt=S.qc.filter(q=>q.date===td);
    h+=tiles([[qt.length,'QC hôm nay ('+qt.filter(q=>q.status!=='ok').length+' có lỗi)'],[open.length,'Lỗi chờ cửa hàng phản hồi'],[wait.length,'Lỗi chờ CEO/AM duyệt đóng']]);
    const oms=S.staff.filter(s=>s.role==='OM'),mx=S.cfg.maxStores;
    h+='<h2>QC hôm nay theo OM</h2>'+(oms.length?oms.map(o=>{const mq=S.qc.filter(q=>q.date===td&&q.omId===o.id),n=new Set(mq.map(q=>q.storeId)).size;return '<div class="card"><div class="row between"><b>'+esc(o.name)+'</b>'+pill(n+'/'+mx,n>=mx?'ok':n?'warn':'mute')+'</div><div class="bar" style="margin:8px 0"><i style="width:'+Math.min(100,n/mx*100)+'%"></i></div>'+(mq.length?'<div class="chips">'+mq.map(q=>'<span class="chip '+(q.status==='ok'?'done':'err')+'">'+esc(storeName(q.storeId))+'</span>').join('')+'</div>':'<div class="small muted">Chưa QC cửa hàng nào.</div>')+'</div>'}).join(''):'<div class="empty">Chưa có OM. Thêm OM trong Quản trị, OM chọn tên mình khi mở app lần đầu thì tiến độ x/'+mx+' sẽ hiện ở đây.</div>');
    const notYet=S.cfg.stores.filter(s=>!qt.some(q=>q.storeId===s.id));
    if(S.cfg.stores.length)h+='<div class="card"><b>Chưa QC hôm nay ('+notYet.length+'/'+S.cfg.stores.length+' cửa hàng)</b><div class="chips" style="margin-top:8px">'+(notYet.length?notYet.map(s=>'<span class="chip">'+esc(s.name)+'</span>').join(''):'<span class="small" style="color:var(--ok)">Đã QC đủ.</span>')+'</div></div>';
    h+='<h2>Tiến độ báo cáo</h2>';
    let any=false;
    TYPES.forEach(t=>{
      const who=S.staff.filter(s=>(S.cfg.perms[s.role]||[]).includes(t));
      if(!who.length)return;any=true;
      const done=who.filter(s=>hasReport(t,s.id)),miss=who.filter(s=>!hasReport(t,s.id));
      h+='<div class="card"><div class="row between"><b>'+TYPE_LABEL[t]+'</b><span class="small muted">'+esc(periodLabel(t,periodOf(t)))+'</span></div>'+
        '<div class="row between small" style="margin:8px 0 6px"><span>Đã nộp '+done.length+'/'+who.length+'</span></div><div class="bar"><i style="width:'+(done.length/who.length*100)+'%"></i></div>'+
        (miss.length?'<div class="chips" style="margin-top:10px">'+miss.map(s=>'<span class="chip err">'+esc(s.name)+'</span>').join('')+'</div>':'<div class="small" style="margin-top:8px;color:var(--ok)">Đủ báo cáo.</div>')+'</div>';
    });
    if(!any)h+='<div class="empty">Chưa có AM hoặc OM nào. Thêm trong Quản trị.</div>';
    if(open.length||wait.length){h+='<h2>Lỗi cần chú ý</h2>'+open.concat(wait).slice(0,5).map(q=>qcCard(q)).join('')}
  }else if(r==='OM'){
    const mine=S.qc.filter(q=>q.date===td&&q.omId===m.id);
    const done=new Set(mine.map(q=>q.storeId)),max=S.cfg.maxStores;
    h+='<h2>QC hôm nay</h2><div class="card"><div class="row between"><b style="font-size:22px">'+done.size+'/'+max+' cửa hàng</b>'+pill(done.size>=max?'Đủ chỉ tiêu':'Còn '+(max-done.size),done.size>=max?'ok':'mute')+'</div><div class="bar" style="margin:10px 0"><i style="width:'+Math.min(100,done.size/max*100)+'%"></i></div>'+
      (mine.length?'<div class="chips">'+mine.map(q=>'<span class="chip '+(q.status==='ok'?'done':'err')+'">'+esc(storeName(q.storeId))+'</span>').join('')+'</div>':'<div class="small muted">Chưa QC cửa hàng nào hôm nay.</div>')+'</div>';
    const doneAll=new Set(S.qc.filter(q=>q.date===td).map(q=>q.storeId));
    const left=S.cfg.stores.filter(s=>!doneAll.has(s.id));
    h+='<div class="card"><label class="f" for="qpick" style="margin-top:0">Bạn đang ở cửa hàng nào?</label>'+
      (S.cfg.stores.length?'<select id="qpick" data-k="qpick"><option value="">Chọn cửa hàng</option>'+left.map(s=>'<option value="'+esc(s.id)+'"'+(S.qpick===s.id?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select><div style="margin-top:12px"><button class="btn primary" data-act="qstart"'+(done.size>=max?' disabled':'')+'>Bắt đầu QC cửa hàng này</button></div>':'<div class="small muted">Chưa có cửa hàng. CEO thêm trong Quản trị.</div>')+'</div>';
    h+='<h2>Báo cáo của tôi</h2>'+dueRows(m);
    h+=tiles([[open.length,'Lỗi chờ cửa hàng'],[wait.length,'Lỗi chờ tôi duyệt']]);
  }else if(r==='AM'){
    h+='<h2>Báo cáo của tôi</h2>'+dueRows(m);
    const ids=myStoreIds();
    h+='<h2>Cửa hàng tôi phụ trách</h2>'+(ids.length?'<div class="chips">'+ids.map(i=>'<span class="chip">'+esc(storeName(i))+'</span>').join('')+'</div>':'<div class="empty">CEO chưa gán cửa hàng cho bạn.</div>');
    h+=tiles([[open.length,'Lỗi chờ cửa hàng phản hồi'],[wait.length,'Lỗi chờ tôi duyệt đóng']]);
    if(open.length||wait.length)h+='<h2>Lỗi cần xử lý</h2>'+open.concat(wait).slice(0,5).map(q=>qcCard(q)).join('');
  }else{
    h+='<h2>Cửa hàng '+esc(m.storeId?storeName(m.storeId):'')+'</h2>';
    h+=open.length?'<p class="muted">Có '+open.length+' lỗi cần cửa hàng viết lại nguyên nhân và cách khắc phục.</p>'+open.map(q=>qcCard(q)).join(''):'<div class="empty">Không có lỗi nào đang chờ phản hồi.</div>';
  }
  return h;
}

/* ---------- thẻ QC và báo cáo ---------- */
function canClose(q){const r=role();if(r==='CEO'||r==='OM')return true;if(r==='AM'){const s=storeById(q.storeId);return s&&s.amId===me().id}return false}
function qcCard(q,full){
  const bad=(q.items||[]).filter(i=>!i.ok);
  const cls=q.status==='ok'?'qc-ok':q.status==='da_dong'?'qc-ok':q.status==='mo'?'qc-bad':'qc-wait';
  const pc=q.status==='ok'||q.status==='da_dong'?'ok':q.status==='mo'?'bad':'warn';
  const om=staffById(q.omId);
  let h='<div class="card '+cls+'"><div class="row between"><b>'+esc(storeName(q.storeId))+'</b>'+pill(q.status==='ok'?'Đạt 100 điểm':ST_LABEL[q.status]||q.status,pc)+'</div>'+
    '<div class="small muted">'+esc(fmtDate(q.date))+' · QC bởi '+esc(om?om.name:q.omName||'OM')+(q.status!=='ok'?' · '+q.score+' điểm':'')+'</div>';
  if(q.note)h+='<div style="margin-top:8px">'+esc(q.note)+'</div>';
  if(bad.length){
    h+='<dl class="kv">'+bad.map(i=>'<dt>'+esc(i.label)+'</dt><dd>'+esc(i.note||'Không đạt')+'</dd>').join('')+'</dl>';
  }
  if(q.response){
    h+='<dl class="kv"><dt>Cửa hàng phản hồi ('+esc(q.response.by||'')+', '+esc(fmtTime(q.response.at))+')</dt><dd>Nguyên nhân: '+esc(q.response.cause)+'\nKhắc phục: '+esc(q.response.fix)+(q.response.due?'\nHạn: '+esc(fmtDate(q.response.due)):'')+'</dd></dl>';
  }
  const acts=[];
  if(q.status==='mo'||(q.status==='da_phan_hoi'&&role()==='CH'))acts.push('<button class="btn sm primary" data-act="respform" data-id="'+q.id+'">'+(q.response?'Sửa phản hồi':'Viết phản hồi')+'</button>');
  if(q.status==='da_phan_hoi'&&canClose(q)){acts.push('<button class="btn sm ok" data-act="close" data-id="'+q.id+'">Đóng lỗi</button>');acts.push('<button class="btn sm" data-act="reopen" data-id="'+q.id+'">Yêu cầu làm lại</button>')}
  if(acts.length)h+='<div class="row" style="margin-top:12px">'+acts.join('')+'</div>';
  if(full&&(q.log||[]).length)h+='<details><summary>Lịch sử xử lý</summary><dl class="kv">'+q.log.map(l=>'<dt>'+esc(fmtTime(l.at))+' · '+esc(l.by)+'</dt><dd>'+esc(l.text)+'</dd>').join('')+'</dl></details>';
  return h+'</div>';
}
function reportCard(r,showWho){
  const who=staffById(r.staffId);
  return '<details class="card"><summary style="margin:0;color:var(--fg)">'+TYPE_LABEL[r.type]+' · '+esc(periodLabel(r.type,r.period))+(showWho?' · '+esc(who?who.name:r.staffName||''):'')+'</summary>'+
    '<div class="small muted" style="margin-top:4px">Gửi '+esc(fmtTime(r.updatedAt||r.createdAt))+'</div>'+
    '<dl class="kv">'+(r.answers||[]).map(a=>'<dt>'+esc(a.l)+'</dt><dd>'+esc(a.v||'—')+'</dd>').join('')+'</dl></details>';
}

/* ---------- bảng tin ---------- */
function viewFeed(){
  const r=role(),m=me();
  const items=visibleQC().map(q=>({t:q.createdAt,h:()=>qcCard(q)}));
  let reps=[];
  if(r==='CEO'||r==='OM')reps=S.reports;else if(r==='AM')reps=S.reports.filter(x=>x.staffId===m.id);
  reps.forEach(x=>items.push({t:x.updatedAt||x.createdAt,h:()=>reportCard(x,true)}));
  items.sort((a,b)=>String(b.t).localeCompare(String(a.t)));
  return '<h2>Bảng tin nhóm</h2><p class="muted small">QC đạt hiện ở đây. QC có lỗi hiện ở đây và được chuyển cho CEO, AM phụ trách và cửa hàng.</p>'+(items.length?items.slice(0,60).map(i=>i.h()).join(''):'<div class="empty">Chưa có hoạt động nào.</div>');
}

/* ---------- báo cáo ---------- */
function viewReport(){
  const r=role(),m=me(),types=myTypes();
  if(!types.length)return '<h2>Báo cáo</h2><div class="empty">Vai trò của bạn chưa phải nộp báo cáo.</div>';
  if(!types.includes(S.rtype))S.rtype=types[0];
  const t=S.rtype;
  let h='<h2>Báo cáo</h2><div class="seg">'+types.map(x=>'<button class="chip '+(x===t?'on':'')+'" data-act="rtype" data-type="'+x+'">'+TYPE_LABEL[x]+'</button>').join('')+'</div>';
  const canAll=r==='CEO'||r==='OM';
  if(r!=='CEO'&&canAll)h+='<div class="seg"><button class="chip '+(S.rscope==='mine'?'on':'')+'" data-act="rscope" data-s="mine">Của tôi</button><button class="chip '+(S.rscope==='all'?'on':'')+'" data-act="rscope" data-s="all">Của nhân sự</button></div>';
  const scopeAll=r==='CEO'||(canAll&&S.rscope==='all');
  if(!scopeAll){
    const cur=reportFor(t,m.id);
    h+='<div class="card row between"><div><b>'+esc(periodLabel(t,periodOf(t)))+'</b><div class="small muted">Kỳ hiện tại</div></div><div class="row">'+(cur?pill('Đã nộp','ok'):pill('Chưa nộp','warn'))+'<button class="btn sm primary" data-act="rform" data-type="'+t+'">'+(cur?'Sửa':'Viết báo cáo')+'</button></div></div>';
    const mine=S.reports.filter(x=>x.type===t&&x.staffId===m.id);
    h+=mine.length?mine.slice(0,30).map(x=>reportCard(x,false)).join(''):'<div class="empty">Chưa có báo cáo nào.</div>';
  }else{
    const list=S.reports.filter(x=>x.type===t&&(r==='CEO'||x.staffId!==m.id));
    h+=list.length?list.slice(0,60).map(x=>reportCard(x,true)).join(''):'<div class="empty">Chưa có báo cáo nào.</div>';
  }
  return h;
}

/* ---------- QC ---------- */
function viewQC(){
  const r=role(),m=me();
  let h='<h2>QC cửa hàng</h2>';
  if(r==='OM'){
    const n=new Set(S.qc.filter(q=>q.date===today()&&q.omId===m.id).map(q=>q.storeId)).size;
    h+='<div class="card row between"><div><b>Hôm nay '+n+'/'+S.cfg.maxStores+' cửa hàng</b><div class="small muted">Đạt hết thì gửi lên nhóm. Có lỗi thì chuyển CEO và AM.</div></div><button class="btn primary" data-act="qform">Bắt đầu QC</button></div>';
  }
  const v=visibleQC();
  h+=v.length?v.slice(0,60).map(q=>qcCard(q,true)).join(''):'<div class="empty">Chưa có kết quả QC.</div>';
  return h;
}

/* ---------- lỗi ---------- */
function viewFix(){
  const v=visibleQC().filter(q=>q.status!=='ok');
  const g=(st)=>v.filter(q=>q.status===st);
  const sec=(title,list,note)=>list.length?'<h2>'+title+' ('+list.length+')</h2>'+(note?'<p class="muted small">'+note+'</p>':'')+list.slice(0,40).map(q=>qcCard(q,true)).join(''):'';
  let h=sec('Chờ cửa hàng phản hồi',g('mo'),'Cửa hàng viết lại lỗi, nguyên nhân và cách khắc phục.')+sec('Chờ duyệt đóng',g('da_phan_hoi'),'AM, OM hoặc CEO xem phản hồi rồi đóng lỗi hoặc yêu cầu làm lại.')+sec('Đã đóng',g('da_dong').slice(0,10),'');
  return h||'<h2>Lỗi</h2><div class="empty">Không có lỗi nào. Cửa hàng đang đạt.</div>';
}

/* ---------- biểu mẫu ---------- */
function formHead(title,sub){return '<h2>'+esc(title)+'</h2>'+(sub?'<p class="muted small" style="margin-top:-6px">'+esc(sub)+'</p>':'')}
function formFoot(act,label){return '<div class="sticky-save"><button class="btn" data-act="cancel">Hủy</button><button class="btn primary" data-act="'+act+'">'+label+'</button></div>'}
function viewForm(){
  const f=S.form;
  if(f.kind==='report'){
    const fields=S.cfg.forms[f.type]||[];
    return formHead(TYPE_LABEL[f.type],periodLabel(f.type,f.period))+fields.map(x=>{
      const v=(f.values&&f.values[x.id])||'';
      const lab='<label class="f" for="fld_'+x.id+'">'+esc(x.label)+(x.required?' <i>*</i>':'')+'</label>';
      if(x.type==='textarea')return lab+'<textarea id="fld_'+x.id+'" data-k="form.values.'+x.id+'">'+esc(v)+'</textarea>';
      return lab+'<input id="fld_'+x.id+'" type="'+(x.type==='number'?'number':'text')+'" '+(x.type==='number'?'inputmode="decimal" ':'')+'data-k="form.values.'+x.id+'" value="'+esc(v)+'">';
    }).join('')+formFoot('submitreport','Gửi báo cáo');
  }
  if(f.kind==='qc'){
    const td=today(),m=me();
    const doneToday=new Set(S.qc.filter(q=>q.date===td).map(q=>q.storeId));
    const opts='<option value="">Chọn cửa hàng</option>'+S.cfg.stores.map(s=>'<option value="'+esc(s.id)+'"'+(f.storeId===s.id?' selected':'')+'>'+esc(s.name)+(doneToday.has(s.id)?' (đã QC hôm nay)':'')+'</option>').join('');
    const n=new Set(S.qc.filter(q=>q.date===td&&q.omId===m.id).map(q=>q.storeId)).size;
    return formHead('QC cửa hàng','Hôm nay đã QC '+n+'/'+S.cfg.maxStores+' cửa hàng')+
      '<label class="f" for="qstore">Cửa hàng</label><select id="qstore" data-k="form.storeId">'+opts+'</select>'+
      S.cfg.criteria.map(c=>{
        const it=f.items[c.id]||{ok:null,note:''};
        return '<div class="card" style="margin-top:10px"><b>'+esc(c.label)+'</b><div class="yn" style="margin-top:8px"><button class="y '+(it.ok===true?'on':'')+'" data-act="qyn" data-id="'+c.id+'" data-v="1">Đạt</button><button class="n '+(it.ok===false?'on':'')+'" data-act="qyn" data-id="'+c.id+'" data-v="0">Không đạt</button></div>'+
          (it.ok===false?'<label class="f" for="qn_'+c.id+'">Mô tả lỗi <i>*</i></label><textarea id="qn_'+c.id+'" data-k="form.items.'+c.id+'.note">'+esc(it.note)+'</textarea>':'')+'</div>';
      }).join('')+
      '<label class="f" for="qnote">Ghi chú chung</label><textarea id="qnote" data-k="form.note">'+esc(f.note)+'</textarea>'+formFoot('submitqc','Gửi kết quả QC');
  }
  if(f.kind==='resp'){
    const q=S.qc.find(x=>x.id===f.id);
    return formHead('Phản hồi lỗi',q?storeName(q.storeId)+' · '+fmtDate(q.date):'')+
      (q?'<div class="card">'+(q.items||[]).filter(i=>!i.ok).map(i=>'<div style="margin-bottom:6px"><b>'+esc(i.label)+'</b><div class="muted small">'+esc(i.note||'Không đạt')+'</div></div>').join('')+'</div>':'')+
      '<label class="f" for="rc">Nguyên nhân <i>*</i></label><textarea id="rc" data-k="form.cause">'+esc(f.cause)+'</textarea>'+
      '<label class="f" for="rf">Cách khắc phục <i>*</i></label><textarea id="rf" data-k="form.fix">'+esc(f.fix)+'</textarea>'+
      '<label class="f" for="rd">Hạn hoàn thành</label><input id="rd" type="date" data-k="form.due" value="'+esc(f.due)+'">'+formFoot('submitresp','Gửi phản hồi');
  }
  if(f.kind==='reopen'){
    return formHead('Yêu cầu làm lại','Cửa hàng sẽ thấy lý do này và phải phản hồi lại.')+'<label class="f" for="ro">Lý do <i>*</i></label><textarea id="ro" data-k="form.note">'+esc(f.note)+'</textarea>'+formFoot('submitreopen','Gửi yêu cầu');
  }
  return '';
}

/* ---------- quản trị ---------- */
function opt(v,l,sel){return '<option value="'+esc(v)+'"'+(sel?' selected':'')+'>'+esc(l)+'</option>'}
function viewAdmin(){
  const d=S.draftCfg||(S.draftCfg=clone(S.cfg));
  const ams=S.staff.filter(s=>s.role==='AM');
  const linked=new Set(Object.values(S.links));
  S.add=S.add||{name:'',role:'AM',storeId:''};
  S.bulkStores=S.bulkStores||'';
  let h='<div class="row between"><h2 style="margin-bottom:0">Quản trị (CEO)</h2><button class="btn sm" data-act="tab" data-tab="home">Xong</button></div>';
  h+='<p class="muted small">Chỉ tài khoản CEO sửa được các mục này. Phần Nhân sự lưu ngay. Các phần còn lại lưu khi bấm "Lưu thay đổi".</p>';
  // nhân sự
  h+='<h2>Nhân sự</h2>';
  h+=S.staff.map(s=>'<div class="card"><div class="grid2"><input type="text" aria-label="Tên" data-sf="name" data-id="'+s.id+'" value="'+esc(s.name)+'"><select aria-label="Vai trò" data-sf="role" data-id="'+s.id+'">'+['AM','OM','CH','CEO'].map(r=>opt(r,ROLE_LABEL[r],s.role===r)).join('')+'</select></div>'+
    (s.role==='CH'?'<select aria-label="Cửa hàng" style="margin-top:8px" data-sf="storeId" data-id="'+s.id+'">'+opt('','Chọn cửa hàng',!s.storeId)+d.stores.map(x=>opt(x.id,x.name,s.storeId===x.id)).join('')+'</select>':'')+
    '<input type="text" style="margin-top:8px" aria-label="Email đăng nhập" placeholder="Email đăng nhập" data-sf="email" data-id="'+s.id+'" value="'+esc(s.email||'')+'"><div class="row between" style="margin-top:10px"><span class="small muted">'+(s.email?'':'Chưa có email, chưa đăng nhập được')+'</span><span></span>'+
    (S.confirmDel===s.id?'<button class="btn sm danger" data-act="staffdel" data-id="'+s.id+'">Bấm lần nữa để xóa</button>':'<button class="btn sm danger" data-act="staffdel" data-id="'+s.id+'">Xóa</button>')+'</div></div>').join('');
  h+='<div class="card"><b>Thêm nhân sự</b><label class="f" for="addn">Tên | email (mỗi dòng một người, ví dụ: Nguyễn Văn A | a@gmail.com)</label><textarea id="addn" data-k="add.name">'+esc(S.add.name)+'</textarea><div class="grid2"><div><label class="f" for="addr">Vai trò</label><select id="addr" data-k="add.role">'+['AM','OM','CH'].map(r=>opt(r,ROLE_LABEL[r],S.add.role===r)).join('')+'</select></div>'+
    (S.add.role==='CH'?'<div><label class="f" for="adds">Cửa hàng</label><select id="adds" data-k="add.storeId">'+opt('','Chọn cửa hàng',!S.add.storeId)+d.stores.map(x=>opt(x.id,x.name,S.add.storeId===x.id)).join('')+'</select></div>':'')+'</div><div style="margin-top:12px"><button class="btn primary" data-act="addstaff">Thêm</button></div></div>';
  // cửa hàng
  h+='<h2>Cửa hàng</h2>'+(d.stores.length?'':'<div class="empty" style="margin-bottom:10px">Chưa có cửa hàng. Thêm bên dưới.</div>');
  h+=d.stores.map((s,i)=>'<div class="card"><div class="grid2"><input type="text" aria-label="Tên cửa hàng" data-k="cfg.stores.'+i+'.name" value="'+esc(s.name)+'"><select aria-label="AM phụ trách" data-k="cfg.stores.'+i+'.amId">'+opt('','AM phụ trách: chưa gán',!s.amId)+ams.map(a=>opt(a.id,a.name,s.amId===a.id)).join('')+'</select></div><div style="margin-top:8px"><button class="btn sm danger" data-act="delstore" data-i="'+i+'">Bỏ cửa hàng</button></div></div>').join('');
  h+='<div class="card"><label class="f" for="bs" style="margin-top:0">Thêm cửa hàng (mỗi dòng một tên)</label><textarea id="bs" data-k="bulkStores">'+esc(S.bulkStores)+'</textarea><div style="margin-top:10px"><button class="btn" data-act="addstores">Thêm vào danh sách</button></div></div>';
  // tiêu chí
  h+='<h2>Tiêu chí QC cửa hàng</h2>'+d.criteria.map((c,i)=>'<div class="card row"><input class="grow" type="text" aria-label="Tiêu chí" data-k="cfg.criteria.'+i+'.label" value="'+esc(c.label)+'"><button class="btn sm danger" data-act="delcrit" data-i="'+i+'">Bỏ</button></div>').join('')+'<button class="btn" data-act="addcrit">Thêm tiêu chí</button>';
  // mẫu báo cáo
  const ft=S.adminForm;
  h+='<h2>Mẫu báo cáo</h2><div class="seg">'+TYPES.map(t=>'<button class="chip '+(t===ft?'on':'')+'" data-act="aform" data-type="'+t+'">'+TYPE_LABEL[t]+'</button>').join('')+'</div>';
  h+=d.forms[ft].map((f,i)=>'<div class="card"><input type="text" aria-label="Tên mục" data-k="cfg.forms.'+ft+'.'+i+'.label" value="'+esc(f.label)+'"><div class="row between" style="margin-top:8px"><select aria-label="Kiểu" data-k="cfg.forms.'+ft+'.'+i+'.type" style="width:auto">'+opt('text','Một dòng',f.type==='text')+opt('textarea','Nhiều dòng',f.type==='textarea')+opt('number','Số',f.type==='number')+'</select><label class="row small"><input type="checkbox" data-k="cfg.forms.'+ft+'.'+i+'.required"'+(f.required?' checked':'')+'> Bắt buộc</label><button class="btn sm danger" data-act="delfield" data-i="'+i+'">Bỏ</button></div></div>').join('')+'<button class="btn" data-act="addfield">Thêm mục</button>';
  // quy định
  h+='<h2>Quy định</h2><div class="card"><label class="f" for="mx" style="margin-top:0">Số cửa hàng OM đi mỗi ngày (tối đa)</label><input id="mx" type="number" data-k="cfg.maxStores" value="'+esc(d.maxStores)+'"></div>';
  h+='<div class="card"><b>Ai phải nộp loại báo cáo nào</b>'+['AM','OM','CH'].map(r=>'<div style="margin-top:10px"><div class="small muted">'+ROLE_LABEL[r]+'</div><div class="row">'+TYPES.map(t=>'<label class="row small"><input type="checkbox" data-perm="'+r+':'+t+'"'+((d.perms[r]||[]).includes(t)?' checked':'')+'> '+TYPE_LABEL[t].replace('Báo cáo ','')+'</label>').join('')+'</div></div>').join('')+'</div>';
  h+='<div class="sticky-save"><button class="btn primary" data-act="savecfg">Lưu thay đổi</button></div>';
  return h;
}

/* ---------- ghi dữ liệu ---------- */
async function guard(fn){try{await fn()}catch(e){toast('Không lưu được: '+((e&&e.message)||'lỗi không rõ'))}}
const nowIso=()=>new Date().toISOString();
const lines=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);

async function act(a,d){
  if(a==='login')return doLogin();
  if(a==='signout'){
    try{await Promise.race([sb.auth.signOut({scope:'local'}),new Promise(r=>setTimeout(r,2500))])}catch(e){}
    try{Object.keys(localStorage).filter(k=>/^sb-.*-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}
    try{Object.keys(sessionStorage).filter(k=>/^sb-/.test(k)).forEach(k=>sessionStorage.removeItem(k))}catch(e){}
    location.replace(location.pathname);return}
  const m=me();
  if(a==='tab'){S.tab=d.tab;S.form=null;if(d.tab!=='admin')S.draftCfg=null;return render()}
  if(a==='admin'){S.tab='admin';S.form=null;S.draftCfg=clone(S.cfg);return render()}
  if(a==='cancel'){S.form=null;return render()}
  if(a==='link')return guard(async()=>{if(!S.uid){toast('Không nhận diện được tài khoản.');return}await DBH.doc('links/'+S.uid).set({staffId:d.id});toast('Đã gắn tài khoản')});
  if(a==='rtype'){S.rtype=d.type;return render()}
  if(a==='rscope'){S.rscope=d.s;return render()}
  if(a==='rform'){const ex=reportFor(d.type,m.id);S.form={kind:'report',type:d.type,period:periodOf(d.type),values:ex?clone(ex.values||{}):{}};window.scrollTo(0,0);return render()}
  if(a==='submitreport')return guard(async()=>{
    const f=S.form,fields=S.cfg.forms[f.type]||[];
    const miss=fields.filter(x=>x.required&&!String(f.values[x.id]||'').trim());
    if(miss.length){toast('Còn thiếu: '+miss[0].label);return}
    const key=keyOf(f.type,m.id,f.period),ex=S.reports.find(r=>r.key===key);
    await DBH.doc('reports/'+key).set({key,type:f.type,period:f.period,staffId:m.id,staffName:m.name,date:today(),values:f.values,answers:fields.map(x=>({l:x.label,v:String(f.values[x.id]||'')})),createdAt:ex?ex.createdAt:nowIso(),updatedAt:nowIso()});
    S.form=null;S.tab=S.tab==='report'?'report':'home';toast('Đã gửi '+TYPE_LABEL[f.type].toLowerCase());render();
  });
  if(a==='qstart'){if(!S.qpick){toast('Chọn cửa hàng bạn đang đứng');return}const st=S.qpick;S.qpick='';return act('qform',{store:st})}
  if(a==='qform'){const items={};S.cfg.criteria.forEach(c=>{items[c.id]={ok:null,note:''}});S.form={kind:'qc',storeId:d.store||'',items,note:''};window.scrollTo(0,0);return render()}
  if(a==='qyn'){S.form.items[d.id].ok=d.v==='1';return render()}
  if(a==='submitqc')return guard(async()=>{
    const f=S.form,td=today();
    if(!f.storeId){toast('Chọn cửa hàng trước');return}
    if(S.qc.some(q=>q.date===td&&q.storeId===f.storeId)){toast('Cửa hàng này đã QC hôm nay');return}
    const mine=new Set(S.qc.filter(q=>q.date===td&&q.omId===m.id).map(q=>q.storeId));
    if(mine.size>=S.cfg.maxStores){toast('Hôm nay đã đủ '+S.cfg.maxStores+' cửa hàng');return}
    const un=S.cfg.criteria.filter(c=>f.items[c.id]&&f.items[c.id].ok===null);
    if(un.length){toast('Chưa chấm: '+un[0].label);return}
    const nonote=S.cfg.criteria.filter(c=>f.items[c.id].ok===false&&!String(f.items[c.id].note||'').trim());
    if(nonote.length){toast('Cần mô tả lỗi: '+nonote[0].label);return}
    const items=S.cfg.criteria.map(c=>({id:c.id,label:c.label,ok:f.items[c.id].ok===true,note:String(f.items[c.id].note||'').trim()}));
    const nBad=items.filter(i=>!i.ok).length,score=Math.round((items.length-nBad)/items.length*100),status=nBad?'mo':'ok';
    const st=storeById(f.storeId),am=st&&staffById(st.amId);
    const at=nowIso();
    await DBH.collection('qc').add({storeId:f.storeId,omId:m.id,omName:m.name,date:td,items,score,status,note:String(f.note||'').trim(),createdAt:at,response:null,log:[{at,by:m.name,text:status==='ok'?'Đạt 100 điểm. Đã gửi lên nhóm.':'Phát hiện '+nBad+' lỗi. Chuyển CEO'+(am?' và AM '+am.name:'')+' và yêu cầu cửa hàng phản hồi.'}]});
    S.form=null;S.tab='qc';toast(status==='ok'?'Đạt 100 điểm. Đã gửi lên nhóm.':'Đã chuyển '+nBad+' lỗi cho CEO'+(am?' và AM '+am.name:''));render();
  });
  if(a==='respform'){const q=S.qc.find(x=>x.id===d.id);const r=q&&q.response||{};S.form={kind:'resp',id:d.id,cause:r.cause||'',fix:r.fix||'',due:r.due||''};window.scrollTo(0,0);return render()}
  if(a==='submitresp')return guard(async()=>{
    const f=S.form,q=S.qc.find(x=>x.id===f.id);if(!q)return;
    if(!f.cause.trim()||!f.fix.trim()){toast('Cần điền nguyên nhân và cách khắc phục');return}
    const at=nowIso();
    await DBH.doc('qc/'+q.id).update({status:'da_phan_hoi',response:{by:m.name,at,cause:f.cause.trim(),fix:f.fix.trim(),due:f.due||''},log:(q.log||[]).concat([{at,by:m.name,text:'Phản hồi: '+f.cause.trim()+' / '+f.fix.trim()}])});
    S.form=null;toast('Đã gửi phản hồi cho AM, OM và CEO');render();
  });
  if(a==='close')return guard(async()=>{
    const q=S.qc.find(x=>x.id===d.id);if(!q)return;const at=nowIso();
    await DBH.doc('qc/'+q.id).update({status:'da_dong',closedBy:m.name,closedAt:at,log:(q.log||[]).concat([{at,by:m.name,text:'Đã đóng lỗi.'}])});
    toast('Đã đóng lỗi');
  });
  if(a==='reopen'){S.form={kind:'reopen',id:d.id,note:''};window.scrollTo(0,0);return render()}
  if(a==='submitreopen')return guard(async()=>{
    const f=S.form,q=S.qc.find(x=>x.id===f.id);if(!q)return;
    if(!f.note.trim()){toast('Cần nhập lý do');return}
    const at=nowIso();
    await DBH.doc('qc/'+q.id).update({status:'mo',log:(q.log||[]).concat([{at,by:m.name,text:'Yêu cầu làm lại: '+f.note.trim()}])});
    S.form=null;toast('Đã gửi yêu cầu làm lại');render();
  });
  /* quản trị */
  if(!S.isCEO)return;
  const dc=S.draftCfg;
  if(a==='addstaff')return guard(async()=>{
    const names=lines(S.add.name);if(!names.length){toast('Nhập ít nhất một tên');return}
    if(S.add.role==='CH'&&!S.add.storeId){toast('Chọn cửa hàng cho tài khoản cửa hàng');return}
    await Promise.all(names.map(n=>{const q=n.split('|');return DBH.collection('staff').add({name:q[0].trim(),email:(q[1]||'').trim().toLowerCase(),role:S.add.role,storeId:S.add.role==='CH'?S.add.storeId:''})}));
    S.add.name='';toast('Đã thêm '+names.length+' người');render();
  });
  if(a==='staffdel'){if(S.confirmDel!==d.id){S.confirmDel=d.id;return render()}S.confirmDel=null;return guard(async()=>{await DBH.doc('staff/'+d.id).delete();const uid=Object.keys(S.links).find(k=>S.links[k]===d.id);if(uid)await DBH.doc('links/'+uid).delete();toast('Đã xóa')})}
  if(a==='unlink')return guard(async()=>{const uid=Object.keys(S.links).find(k=>S.links[k]===d.id);if(uid){await DBH.doc('links/'+uid).delete();toast('Đã gỡ tài khoản')}});
  if(a==='delstore'){dc.stores.splice(+d.i,1);return render()}
  if(a==='addstores'){lines(S.bulkStores).forEach(n=>dc.stores.push({id:'s'+uid8(),name:n,amId:''}));S.bulkStores='';return render()}
  if(a==='addcrit'){dc.criteria.push({id:'c'+uid8(),label:'Tiêu chí mới'});return render()}
  if(a==='delcrit'){dc.criteria.splice(+d.i,1);return render()}
  if(a==='aform'){S.adminForm=d.type;return render()}
  if(a==='addfield'){dc.forms[S.adminForm].push(F('f'+uid8(),'Mục mới','textarea',false));return render()}
  if(a==='delfield'){dc.forms[S.adminForm].splice(+d.i,1);return render()}
  if(a==='savecfg')return guard(async()=>{
    const out=clone(dc);
    out.stores=out.stores.filter(s=>String(s.name).trim());
    out.criteria=out.criteria.filter(c=>String(c.label).trim());
    TYPES.forEach(t=>{out.forms[t]=out.forms[t].filter(f=>String(f.label).trim())});
    out.maxStores=Math.max(1,Math.round(Number(out.maxStores)||6));
    if(!out.criteria.length){toast('Cần ít nhất một tiêu chí QC');return}
    await DBH.doc('config/app').set(out);
    S.draftCfg=clone(out);toast('Đã lưu thay đổi');render();
  });
}

/* ---------- sự kiện ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  act(b.dataset.act,b.dataset);
});
document.addEventListener('input',e=>{
  const t=e.target,k=t.dataset&&t.dataset.k;if(!k)return;
  if(t.type==='checkbox')return;
  let v=t.value;
  if(k==='cfg.maxStores')v=v===''?'':Number(v);
  if(k.indexOf('cfg.')===0){if(S.draftCfg)setPath(S.draftCfg,k.slice(4),v)}else setPath(S,k,v);
});
document.addEventListener('change',e=>{
  const t=e.target,d=t.dataset||{};
  if(d.k&&t.type==='checkbox'&&d.k.indexOf('cfg.')===0&&S.draftCfg){setPath(S.draftCfg,d.k.slice(4),t.checked);return}
  if(d.perm&&S.draftCfg){
    const [r,ty]=d.perm.split(':');const a=S.draftCfg.perms[r]||(S.draftCfg.perms[r]=[]);
    const i=a.indexOf(ty);if(t.checked&&i<0)a.push(ty);if(!t.checked&&i>=0)a.splice(i,1);return;
  }
  if(d.sf&&S.isCEO){guard(async()=>{const up={};up[d.sf]=d.sf==='email'?t.value.trim().toLowerCase():t.value;if(d.sf==='role'&&t.value!=='CH')up.storeId='';await DBH.doc('staff/'+d.id).update(up)});return}
  if(d.k==='add.role'||d.k==='form.storeId'){S.dirty=false;draw()}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='lg_pw')act('login',{})});
document.addEventListener('focusout',()=>{if(S.dirty)setTimeout(render,250)});
boot().catch(e=>{$('#app').innerHTML='<div class="empty">Không khởi động được: '+esc((e&&e.message)||e)+'</div>'});
