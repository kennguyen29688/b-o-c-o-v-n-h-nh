'use strict';
/* Bổ sung: giờ đến, giờ rời cửa hàng khi QC; khóa QC sau 22:00 giờ Việt Nam. Nạp sau app.js. */
(function(){
const vnNow=()=>new Date(Date.now()+(420+new Date().getTimezoneOffset())*60000);
const hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const locked=()=>vnNow().getHours()>=22;
const LOCK_MSG='Đã quá 22:00, hệ thống đã khóa QC hôm nay. Không gửi được báo cáo QC của ngày này nữa.';
const st=document.createElement('style');
st.textContent='input[type=time],input[type=password]{width:100%;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:9px 11px;min-height:42px}';
document.head.appendChild(st);
const banner=()=>(locked()&&role()==='OM')?'<div class="card" style="border-color:var(--bad);color:var(--bad);font-weight:600">Đã quá 22:00, QC hôm nay đã khóa. OM không gửi thêm báo cáo QC của ngày hôm nay được nữa.</div>':'';

const _act=act;
act=async function(a,d){
  if((a==='qstart'||a==='qform')&&locked()&&role()==='OM'){toast(LOCK_MSG);return}
  if(a==='qform'){
    await _act(a,d);
    if(S.form&&S.form.kind==='qc'){S.form.tin=hm(vnNow());S.form.tout='';render()}
    return;
  }
  if(a==='submitqc'){
    const f=S.form;
    if(!f)return;
    if(locked()){toast(LOCK_MSG);return}
    if(!f.tin){toast('Nhập giờ đến cửa hàng');return}
    const tout=f.tout||hm(vnNow());
    if(tout<f.tin){toast('Giờ rời phải sau giờ đến');return}
    const orig=DBH.collection;
    DBH.collection=function(c){
      const col=orig.call(DBH,c);
      if(c==='qc'){const add=col.add;col.add=function(data){data.checkIn=f.tin;data.checkOut=tout;return add.call(col,data)}}
      return col;
    };
    try{await _act(a,d)}finally{DBH.collection=orig}
    return;
  }
  return _act(a,d);
};

const _vf=viewForm;
viewForm=function(){
  let h=_vf();
  const f=S.form;
  if(f&&f.kind==='qc'){
    const t='<div class="grid2"><div><label class="f" for="qtin">Giờ đến cửa hàng</label><input id="qtin" type="time" data-k="form.tin" value="'+esc(f.tin||'')+'"></div><div><label class="f" for="qtout">Giờ rời cửa hàng</label><input id="qtout" type="time" data-k="form.tout" value="'+esc(f.tout||'')+'"></div></div><p class="muted small" style="margin:6px 0 0">Giờ đến tự điền lúc bắt đầu QC. Để trống giờ rời thì app lấy giờ lúc bạn bấm gửi. QC khóa lúc 22:00.</p>';
    h=h.replace('<div class="card" style="margin-top:10px">',t+'<div class="card" style="margin-top:10px">');
  }
  return h;
};

const _qc=qcCard;
qcCard=function(q,full){
  let h=_qc(q,full);
  if(q.checkIn){
    const add=' · Đến '+esc(q.checkIn)+(q.checkOut?' · Rời '+esc(q.checkOut):'');
    h=h.replace(/(<div class="small muted">)([^]*?)(<\/div>)/,(m,a,b,c)=>a+b+add+c);
  }
  return h;
};

const _vh=viewHome;viewHome=function(){return banner()+_vh()};
const _vq=viewQC;viewQC=function(){return banner()+_vq()};
/* ---------- Sao lưu / xuất Excel (chỉ CEO) ---------- */
const XLSX_URL='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
let xlsxP=null,busyX=false;
const loadXlsx=()=>window.XLSX?Promise.resolve(window.XLSX):(xlsxP||(xlsxP=new Promise((ok,no)=>{const e=document.createElement('script');e.src=XLSX_URL;e.onload=()=>ok(window.XLSX);e.onerror=()=>{xlsxP=null;no(new Error('Không tải được bộ tạo Excel. Kiểm tra mạng rồi thử lại.'))};document.head.appendChild(e)})));
const vnDate=iso=>{const t=new Date(iso);return new Date(t.getTime()+(420+t.getTimezoneOffset())*60000)};
const fmtDT=iso=>{if(!iso)return '';const d=vnDate(iso);if(isNaN(d))return '';return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()+' '+hm(d)};
const fmtD=x=>{if(!x)return '';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(x));return m?m[3]+'/'+m[2]+'/'+m[1]:String(x)};
const ymd=()=>{const d=vnNow();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const ST={mo:'Đang mở',ok:'Đạt 100',da_phan_hoi:'Đã phản hồi',da_dong:'Đã đóng'};
async function fetchAllDocs(){
  const out=[];
  for(let from=0;;from+=1000){
    const r=await sb.from('docs').select('coll,id,data,updated_at').order('coll').order('id').range(from,from+999);
    if(r.error)throw r.error;
    out.push(...(r.data||[]));
    if(!r.data||r.data.length<1000)break;
  }
  return out;
}
function sheet(X,header,rows){
  const ws=X.utils.json_to_sheet(rows,{header});
  if(!rows.length)X.utils.sheet_add_aoa(ws,[header],{origin:'A1'});
  ws['!cols']=header.map(h=>({wch:Math.min(60,Math.max(14,String(h).length+4))}));
  return ws;
}
function buildBook(X,docs){
  const by=c=>docs.filter(r=>r.coll===c).map(r=>Object.assign({id:r.id},r.data));
  const staff=by('staff');
  const cd=docs.find(r=>r.coll==='config'&&r.id==='app');
  const stores=((cd&&cd.data&&cd.data.stores)||S.cfg.stores||[]);
  const sName=id=>(stores.find(s=>s.id===id)||{}).name||id||'';
  const stf=id=>(staff.find(s=>s.id===id)||{}).name||'';
  const wb=X.utils.book_new();
  const reports=by('reports').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  TYPES.forEach(t=>{
    const fixed=['Kỳ','Người báo cáo','Ngày gửi','Cập nhật'];
    const labels=[];
    const rows=reports.filter(r=>r.type===t).map(r=>{
      const o={'Kỳ':periodLabel(t,r.period),'Người báo cáo':r.staffName||stf(r.staffId),'Ngày gửi':fmtDT(r.createdAt),'Cập nhật':fmtDT(r.updatedAt)};
      (r.answers||[]).forEach(a=>{if(labels.indexOf(a.l)<0)labels.push(a.l);o[a.l]=a.v});
      return o;
    });
    X.utils.book_append_sheet(wb,sheet(X,fixed.concat(labels),rows),String((TYPE_LABEL&&TYPE_LABEL[t])||t).replace(/[:\\\/?*\[\]]/g,' ').slice(0,31));
  });
  const qcs=by('qc').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const qh=['Ngày','Cửa hàng','OM','Giờ đến','Giờ rời','Điểm','Trạng thái','Số lỗi','Các lỗi','Ghi chú OM','Nguyên nhân (cửa hàng)','Cách khắc phục','Hạn khắc phục','Người phản hồi','Giờ phản hồi','Người đóng lỗi','Giờ đóng','Nhật ký'];
  X.utils.book_append_sheet(wb,sheet(X,qh,qcs.map(q=>{
    const bad=(q.items||[]).filter(i=>!i.ok),r=q.response||{};
    return {'Ngày':fmtD(q.date),'Cửa hàng':sName(q.storeId),'OM':q.omName||stf(q.omId),'Giờ đến':q.checkIn||'','Giờ rời':q.checkOut||'','Điểm':q.score,'Trạng thái':ST[q.status]||q.status||'','Số lỗi':bad.length,'Các lỗi':bad.map(i=>i.label+(i.note?': '+i.note:'')).join('\n'),'Ghi chú OM':q.note||'','Nguyên nhân (cửa hàng)':r.cause||'','Cách khắc phục':r.fix||'','Hạn khắc phục':fmtD(r.due),'Người phản hồi':r.by||'','Giờ phản hồi':fmtDT(r.at),'Người đóng lỗi':q.closedBy||'','Giờ đóng':fmtDT(q.closedAt),'Nhật ký':(q.log||[]).map(l=>fmtDT(l.at)+' '+l.by+': '+l.text).join('\n')};
  })),'QC cửa hàng');
  const dh=['Ngày','Cửa hàng','OM','Tiêu chí','Kết quả','Mô tả lỗi'],dr=[];
  qcs.forEach(q=>(q.items||[]).forEach(i=>dr.push({'Ngày':fmtD(q.date),'Cửa hàng':sName(q.storeId),'OM':q.omName||stf(q.omId),'Tiêu chí':i.label,'Kết quả':i.ok?'Đạt':'Không đạt','Mô tả lỗi':i.note||''})));
  X.utils.book_append_sheet(wb,sheet(X,dh,dr),'QC chi tiết');
  X.utils.book_append_sheet(wb,sheet(X,['Tên','Vai trò','Email','Cửa hàng'],staff.map(s=>({'Tên':s.name||'','Vai trò':(ROLE_LABEL&&ROLE_LABEL[s.role])||s.role||'','Email':s.email||'','Cửa hàng':s.storeId?sName(s.storeId):''}))),'Nhân sự');
  X.utils.book_append_sheet(wb,sheet(X,['Cửa hàng','AM phụ trách'],stores.map(s=>({'Cửa hàng':s.name||'','AM phụ trách':stf(s.amId)}))),'Cửa hàng');
  return wb;
}
function saveBlob(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),30000);
}
const _act2=act;
act=async function(a,d){
  if(a==='exportxlsx'||a==='exportjson'){
    if(!S.isCEO||busyX)return;
    busyX=true;toast('Đang chuẩn bị file, chờ vài giây…');
    try{
      const docs=await fetchAllDocs(),stamp=ymd();
      if(a==='exportjson')saveBlob(new Blob([JSON.stringify({app:'bao-cao-van-hanh',exportedAt:new Date().toISOString(),docs},null,1)],{type:'application/json'}),'SaoLuu_BGV_'+stamp+'.json');
      else{const X=await loadXlsx();const wb=buildBook(X,docs);for(const h of (window.__exportHooks||[])){try{await h(X,wb,docs)}catch(e){console.warn('export hook',e)}}X.writeFile(wb,'BaoCao_BGV_'+stamp+'.xlsx')}
      try{localStorage.setItem('lastExport',new Date().toISOString())}catch(e){}
      toast('Đã tải file về máy');render();
    }catch(e){toast('Không xuất được: '+((e&&e.message)||'lỗi không rõ'))}
    finally{busyX=false}
    return;
  }
  return _act2(a,d);
};
const _va=viewAdmin;
viewAdmin=function(){
  const h=_va();
  let last='';try{const v=localStorage.getItem('lastExport');if(v)last=' Lần tải gần nhất trên máy này: '+fmtDT(v)+'.'}catch(e){}
  const card='<h2>Sao lưu dữ liệu</h2><div class="card"><p class="muted small" style="margin-top:0">Tải toàn bộ báo cáo, QC, nhân sự và cửa hàng về máy. Nên tải mỗi tháng một lần và cất file ở nơi an toàn.'+last+'</p><div class="row"><button class="btn primary" data-act="exportxlsx">Xuất Excel</button><button class="btn" data-act="exportjson">Sao lưu (JSON)</button></div><p class="muted small" style="margin-bottom:0">Excel để xem và làm báo cáo. File JSON để khôi phục dữ liệu khi cần.</p></div>';
  return h.replace('<h2>Nhân sự</h2>',()=>card+'<h2>Nhân sự</h2>');
};
setInterval(render,60000);
render();
})();
