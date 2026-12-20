/* SCHOOL AREA SYSTEM - ADMIN FRONTEND - API 6.0 */
const API_URL = "https://script.google.com/macros/s/AKfycbxwj1thWYn9DgKGWNtYEiempizdzz35QQFOqGk1dmtNTH0t5AE61Z8ZAeiEj2yZMPI8KQ/exec";
const TOKEN_KEY = "school_admin_token";
const ADMIN_KEY = "school_admin_info";
let areas = [];
let toastTimer;

function token(){ return sessionStorage.getItem(TOKEN_KEY) || ""; }
function showToast(message,type="info"){
  const el=document.getElementById("toast"); if(!el)return;
  el.textContent=message; el.className="toast show "+type;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.className="toast",3200);
}
async function getAPI(action,params={}){
  const url=new URL(API_URL); url.searchParams.set("action",action);
  Object.entries(params).forEach(([k,v])=>{if(v!==""&&v!==null&&v!==undefined)url.searchParams.set(k,v)});
  const res=await fetch(url.toString(),{cache:"no-store"});
  if(!res.ok)throw new Error("เรียกข้อมูลจาก API ไม่สำเร็จ");
  return res.json();
}
async function postAPI(payload){
  const res=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload)});
  if(!res.ok)throw new Error("ส่งข้อมูลไปยัง API ไม่สำเร็จ");
  return res.json();
}
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function fileToBase64(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>{
      const value=String(reader.result||"");
      const comma=value.indexOf(",");
      if(comma<0)return reject(new Error("อ่านไฟล์รูปภาพไม่สำเร็จ"));
      resolve(value.slice(comma+1));
    };
    reader.onerror=()=>reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.readAsDataURL(file);
  });
}
async function uploadImageFile(file){
  if(!file)return "";
  if(!ALLOWED_IMAGE_TYPES.includes(file.type))throw new Error("รองรับเฉพาะไฟล์ JPG, PNG, WEBP และ GIF");
  if(file.size<=0||file.size>MAX_IMAGE_SIZE)throw new Error("รูปภาพต้องมีขนาดไม่เกิน 5 MB");
  const base64=await fileToBase64(file);
  const result=await postAPI({action:"uploadImage",token:token(),file_name:file.name,mime_type:file.type,base64});
  if(!result.success||!result.data||!result.data.url)throw new Error(result.message||"อัปโหลดรูปภาพไม่สำเร็จ");
  return result.data.url;
}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function statusText(status){if(status==="completed")return "เรียบร้อย";if(status==="pending")return "ต้องปรับปรุง";return "ยังไม่ตรวจ";}
function statusBadge(status){return `<span class="status-pill ${status==='completed'?'completed':status==='pending'?'pending':''}">${statusText(status)}</span>`;}
function formatDate(value){if(!value)return "-";const d=new Date(String(value).replace(" ","T"));return Number.isNaN(d.getTime())?String(value):d.toLocaleString("th-TH",{dateStyle:"medium",timeStyle:"short"});}

async function verifyAdmin(){
  if(!token()){location.replace("admin.html");return false;}
  try{
    const result=await postAPI({action:"verify",token:token()});
    if(!result.success||!result.admin)throw new Error("เซสชันหมดอายุ");
    sessionStorage.setItem(ADMIN_KEY,JSON.stringify(result.admin));
    const name=result.admin.fullname||result.admin.username||"ผู้ดูแลระบบ";
    document.getElementById("adminName").textContent=name;
    document.getElementById("welcomeName").textContent=name;
    return true;
  }catch(e){sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(ADMIN_KEY);alert(e.message||"กรุณาเข้าสู่ระบบใหม่");location.replace("admin.html");return false;}
}
function showPage(page){
  const allowed=["dashboard","add-area","check-area","history"];
  if(!allowed.includes(page))page="dashboard";
  document.querySelectorAll(".page-section").forEach(s=>s.classList.toggle("active",s.id===`page-${page}`));
  document.querySelectorAll(".menu-item[data-page]").forEach(a=>a.classList.toggle("active",a.dataset.page===page));
  const titles={dashboard:["ภาพรวมระบบ","จัดการและตรวจสอบเขตพื้นที่ภายในโรงเรียน"],"add-area":["เพิ่มพื้นที่","เพิ่ม แก้ไข และจัดการพื้นที่ในระบบ"],"check-area":["เช็คเขตพื้นที่","บันทึกผลการตรวจสอบประจำวัน"],history:["ประวัติการตรวจสอบ","ตรวจสอบรายการย้อนหลัง"]};
  document.getElementById("pageHeading").textContent=titles[page][0];
  document.getElementById("pageSubheading").textContent=titles[page][1];
  document.getElementById("sidebar").classList.remove("open");document.getElementById("sidebarOverlay").classList.remove("show");
  if(location.hash!==`#${page}`)history.replaceState(null,"",`#${page}`);
  if(page==="history")loadHistory();
}
async function loadToday(){
  const result=await getAPI("today"); if(!result.success)throw new Error(result.message||"โหลดสรุปวันนี้ไม่สำเร็จ");
  const rows=Array.isArray(result.data)?result.data:[];
  document.getElementById("totalAreas").textContent=result.total_areas??rows.length;
  document.getElementById("completedAreas").textContent=result.completed_areas??0;
  document.getElementById("pendingAreas").textContent=result.pending_areas??0;
  document.getElementById("uncheckedAreas").textContent=result.not_checked_areas??0;
  document.getElementById("dashboardDate").textContent=result.date?`วันที่ ${result.date}`:"";
  const body=document.getElementById("todayTable");body.replaceChildren();
  if(!rows.length){body.innerHTML='<tr><td colspan="5" class="empty-cell">ยังไม่มีข้อมูลพื้นที่ กรุณาเพิ่มพื้นที่ก่อน</td></tr>';return;}
  rows.forEach((a,i)=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${i+1}</td><td>${escapeHTML(a.area_name)}</td><td>${escapeHTML(a.responsible_room||"-")}</td><td>${statusBadge(a.today_status)}</td><td>${escapeHTML(formatDate(a.today_checked_at))}</td>`;body.appendChild(tr);});
}
async function loadAreas(){
  const result=await getAPI("areas");if(!result.success)throw new Error(result.message||"โหลดพื้นที่ไม่สำเร็จ");
  areas=Array.isArray(result.data)?result.data:[];
  const selects=[document.getElementById("checkAreaId"),document.getElementById("historyArea")];
  selects.forEach((select,index)=>{const old=select.value;select.innerHTML=index===0?'<option value="">เลือกพื้นที่</option>':'<option value="">ทุกพื้นที่</option>';areas.forEach(a=>{const o=document.createElement("option");o.value=a.area_id;o.textContent=a.area_name;select.appendChild(o)});if(old)select.value=old;});
  renderManageAreas();renderCheckAreas();
}
function renderManageAreas(){
  const body=document.getElementById("manageAreaTable");body.replaceChildren();
  if(!areas.length){body.innerHTML='<tr><td colspan="4" class="empty-cell">ยังไม่มีพื้นที่ในระบบ</td></tr>';return;}
  areas.forEach(a=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${escapeHTML(a.area_name)}</td><td>${escapeHTML(a.responsible_room||"-")}</td><td><span class="status-pill completed">ใช้งาน</span></td><td><button class="btn btn-light btn-small" data-edit="${escapeHTML(a.area_id)}">แก้ไข</button><button class="btn btn-danger btn-small" data-disable="${escapeHTML(a.area_id)}">ปิดใช้งาน</button></td>`;body.appendChild(tr);});
}
async function renderCheckAreas(){
  const body=document.getElementById("checkAreaTable");body.innerHTML='<tr><td colspan="4" class="empty-cell">กำลังโหลดสถานะ...</td></tr>';
  try{const result=await getAPI("today");const rows=Array.isArray(result.data)?result.data:[];body.replaceChildren();if(!rows.length){body.innerHTML='<tr><td colspan="4" class="empty-cell">ยังไม่มีพื้นที่</td></tr>';return;}rows.forEach(a=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${escapeHTML(a.area_name)}</td><td>${escapeHTML(a.responsible_room||"-")}</td><td>${statusBadge(a.today_status)}</td><td><button class="btn btn-primary btn-small" data-check="${escapeHTML(a.area_id)}">ตรวจพื้นที่นี้</button></td>`;body.appendChild(tr);});}catch(e){body.innerHTML=`<tr><td colspan="4" class="empty-cell">${escapeHTML(e.message)}</td></tr>`;}
}
function resetAreaForm(){document.getElementById("areaForm").reset();document.getElementById("editingAreaId").value="";document.getElementById("areaSubmitButton").textContent="บันทึกพื้นที่";document.getElementById("cancelEditButton").hidden=true;}
function setMessage(id,message,type=""){const el=document.getElementById(id);el.textContent=message;el.className="form-message "+type;}
async function submitArea(event){
  event.preventDefault();const id=document.getElementById("editingAreaId").value;
  const button=document.getElementById("areaSubmitButton");button.disabled=true;
  try{
    const selectedFile=document.getElementById("areaImageFile").files[0];
    let imageUrl=document.getElementById("areaImageUrl").value.trim();
    if(selectedFile){setMessage("areaFormMessage","กำลังอัปโหลดรูปภาพไปยัง Google Drive...");imageUrl=await uploadImageFile(selectedFile);}
    const data={area_id:id,area_name:document.getElementById("areaName").value.trim(),responsible_room:document.getElementById("responsibleRoom").value.trim(),description:document.getElementById("areaDescription").value.trim(),image_url:imageUrl};
    const result=await postAPI({action:id?"updateArea":"createArea",token:token(),data});if(!result.success)throw new Error(result.message||"บันทึกพื้นที่ไม่สำเร็จ");setMessage("areaFormMessage",result.message||"บันทึกสำเร็จ","success");resetAreaForm();await loadAreas();await loadToday();showToast(result.message||"บันทึกสำเร็จ","success");}catch(e){setMessage("areaFormMessage",e.message,"error");}finally{button.disabled=false;}
}
function editArea(id){const a=areas.find(x=>String(x.area_id)===String(id));if(!a)return;document.getElementById("areaImageFile").value="";document.getElementById("editingAreaId").value=a.area_id;document.getElementById("areaName").value=a.area_name||"";document.getElementById("responsibleRoom").value=a.responsible_room||"";document.getElementById("areaDescription").value=a.description||"";document.getElementById("areaImageUrl").value=a.image_url||"";document.getElementById("areaSubmitButton").textContent="บันทึกการแก้ไข";document.getElementById("cancelEditButton").hidden=false;showPage("add-area");window.scrollTo({top:0,behavior:"smooth"});}
async function disableArea(id){const a=areas.find(x=>String(x.area_id)===String(id));if(!a||!confirm(`ต้องการปิดใช้งานพื้นที่ “${a.area_name}” หรือไม่? ประวัติเดิมจะยังคงอยู่`))return;try{const result=await postAPI({action:"deleteArea",token:token(),area_id:id});if(!result.success)throw new Error(result.message||"ปิดใช้งานไม่สำเร็จ");showToast(result.message,"success");await loadAreas();await loadToday();}catch(e){showToast(e.message,"error");}}
async function submitCheck(event){
  event.preventDefault();
  const button=document.getElementById("saveCheckButton");button.disabled=true;
  try{
    let imageUrl=document.getElementById("checkImageUrl").value.trim();
    const selectedFile=document.getElementById("checkImageFile").files[0];
    if(selectedFile){setMessage("checkFormMessage","กำลังอัปโหลดรูปหลักฐานไปยัง Google Drive...");imageUrl=await uploadImageFile(selectedFile);}
    const data={area_id:document.getElementById("checkAreaId").value,check_status:document.getElementById("checkStatus").value,note:document.getElementById("checkNote").value.trim(),image_url:imageUrl};
    const result=await postAPI({action:"saveCheck",token:token(),data});if(!result.success)throw new Error(result.message||"บันทึกผลตรวจไม่สำเร็จ");document.getElementById("checkForm").reset();setMessage("checkFormMessage",result.message||"บันทึกผลตรวจสำเร็จ","success");showToast(result.message||"บันทึกสำเร็จ","success");await loadToday();await renderCheckAreas();}catch(e){setMessage("checkFormMessage",e.message,"error");}finally{button.disabled=false;}
}
async function loadHistory(){
  const body=document.getElementById("historyTable");body.innerHTML='<tr><td colspan="6" class="empty-cell">กำลังโหลดประวัติ...</td></tr>';
  try{const filters={area_id:document.getElementById("historyArea").value,from_date:document.getElementById("historyFrom").value,to_date:document.getElementById("historyTo").value,limit:500};const result=await getAPI("history",filters);if(!result.success)throw new Error(result.message||"โหลดประวัติไม่สำเร็จ");const rows=Array.isArray(result.data)?result.data:[];body.replaceChildren();if(!rows.length){body.innerHTML='<tr><td colspan="6" class="empty-cell">ไม่พบประวัติการตรวจสอบ</td></tr>';return;}rows.forEach(a=>{const tr=document.createElement("tr");const image=a.image_url?`<a href="${escapeHTML(a.image_url)}" target="_blank" rel="noopener">เปิดรูป</a>`:"-";tr.innerHTML=`<td>${escapeHTML(formatDate(a.checked_at))}</td><td>${escapeHTML(a.area_name)}</td><td>${escapeHTML(a.admin_name||"-")}</td><td>${statusBadge(a.check_status)}</td><td>${escapeHTML(a.note||"-")}</td><td>${image}</td>`;body.appendChild(tr);});}catch(e){body.innerHTML=`<tr><td colspan="6" class="empty-cell">${escapeHTML(e.message)}</td></tr>`;}
}
async function logout(){if(!confirm("ต้องการออกจากระบบหรือไม่?"))return;try{await postAPI({action:"logout",token:token()});}catch(e){console.warn(e);}sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(ADMIN_KEY);location.replace("admin.html");}
function setupEvents(){
  document.querySelectorAll(".menu-item[data-page]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();showPage(a.dataset.page);}));
  document.getElementById("menuToggle").addEventListener("click",()=>{document.getElementById("sidebar").classList.toggle("open");document.getElementById("sidebarOverlay").classList.toggle("show");});
  document.getElementById("sidebarOverlay").addEventListener("click",()=>{document.getElementById("sidebar").classList.remove("open");document.getElementById("sidebarOverlay").classList.remove("show");});
  document.getElementById("logoutButton").addEventListener("click",logout);
  document.getElementById("refreshDashboard").addEventListener("click",()=>loadToday().catch(e=>showToast(e.message,"error")));
  document.getElementById("areaForm").addEventListener("submit",submitArea);
  document.getElementById("cancelEditButton").addEventListener("click",resetAreaForm);
  document.getElementById("manageAreaTable").addEventListener("click",e=>{const edit=e.target.closest("[data-edit]");const disable=e.target.closest("[data-disable]");if(edit)editArea(edit.dataset.edit);if(disable)disableArea(disable.dataset.disable);});
  document.getElementById("checkAreaTable").addEventListener("click",e=>{const b=e.target.closest("[data-check]");if(b){document.getElementById("checkAreaId").value=b.dataset.check;showPage("check-area");document.getElementById("checkAreaId").focus();}});
  document.getElementById("checkForm").addEventListener("submit",submitCheck);
  document.getElementById("refreshCheckAreas").addEventListener("click",renderCheckAreas);
  document.getElementById("historyFilter").addEventListener("submit",e=>{e.preventDefault();loadHistory();});
  document.getElementById("clearHistoryFilter").addEventListener("click",()=>{document.getElementById("historyFilter").reset();loadHistory();});
  window.addEventListener("hashchange",()=>showPage(location.hash.replace("#","")||"dashboard"));
}
async function start(){setupEvents();if(!await verifyAdmin())return;try{await loadAreas();await loadToday();showPage(location.hash.replace("#","")||"dashboard");}catch(e){showToast(e.message,"error");console.error(e);}}
document.addEventListener("DOMContentLoaded",start);
