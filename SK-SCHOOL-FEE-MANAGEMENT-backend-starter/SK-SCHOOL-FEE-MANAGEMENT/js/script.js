// School logo (moved out of the code into assets/images/logo.png).
// Resolved to a full URL so it also works inside the printable receipt window.
const LOGO=new URL('assets/images/logo.png',document.baseURI).href;
document.getElementById('loginLogo').src=LOGO;document.getElementById('sideLogo').src=LOGO;
let currentRole='';let page='Dashboard';let selectedId='';let indQuery='';let feeTouched=false;let pendingStudent=null;let pendingPayment=null;
const FEE_HEADS=['Books','Uniform','Term Fees','Extra Curriculum','Others'];
const CLASSES=['Play','Pre KG','LKG','UKG',...Array.from({length:10},(_,i)=>String(i+1))];
const SECTIONS=['A','B','C'];
const MODES=['Cash','GPay','Bank Transfer','Cheque'];
let students=[
{id:'SK001',name:'Aarav Kumar',dob:'2012-05-14',year:'2026-27',cls:'8',section:'A',address:'Pappampatti',fees:{Books:2500,Uniform:3000,'Term Fees':18000,'Extra Curriculum':1500,Others:500},payments:[{receipt:'R0001',date:'2026-06-10',mode:'Cash',ref:'',by:'Master Admin',remarks:'',amount:10000,split:{Books:2500,Uniform:3000,'Term Fees':4500}},{receipt:'R0002',date:'2026-08-15',mode:'GPay',ref:'',by:'Master Admin',remarks:'',amount:5000,split:{'Term Fees':5000}}]},
{id:'SK002',name:'Diya Sharma',dob:'2014-02-20',year:'2026-27',cls:'6',section:'B',address:'Coimbatore',fees:{Books:2000,Uniform:2500,'Term Fees':15000,'Extra Curriculum':1000,Others:0},payments:[{receipt:'R0003',date:'2026-06-12',mode:'GPay',ref:'',by:'Master Admin',remarks:'',amount:12000,split:{Books:2000,Uniform:2500,'Term Fees':7500}}]},
{id:'SK003',name:'Rohan S',dob:'2010-11-02',year:'2026-27',cls:'10',section:'C',address:'Pappampatti',fees:{Books:3000,Uniform:3000,'Term Fees':22000,'Extra Curriculum':2000,Others:1000},payments:[]}
];
let receiptSeq=3;
const nextReceipt=()=>'R'+String(++receiptSeq).padStart(4,'0');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹ '+Number(n||0).toLocaleString('en-IN');
const sum=(a,f)=>a.reduce((x,s)=>x+f(s),0);
const total=s=>FEE_HEADS.reduce((a,h)=>a+Number(s.fees[h]||0),0);
const paid=s=>s.payments.reduce((a,p)=>a+Number(p.amount),0);
const balance=s=>Math.max(0,total(s)-paid(s));
const headPaid=(s,h)=>s.payments.reduce((a,p)=>a+Number((p.split||{})[h]||0),0);
const headBal=(s,h)=>Math.max(0,Number(s.fees[h]||0)-headPaid(s,h));
const status=s=>balance(s)===0?'Paid':paid(s)>0?'Partial':'Not Paid';
const STATUS_LABEL={Paid:'Fully paid',Partial:'Partially paid','Not Paid':'Not paid',Pending:'Pending (partial + not paid)'};
const pill=s=>{let st=status(s);return `<span class="pill ${st==='Paid'?'paid':st==='Partial'?'partial':'due'}">${STATUS_LABEL[st]}</span>`};
const classRank=c=>{let i=CLASSES.indexOf(c);return i<0?99:i};
const classLabel=c=>/^\d+$/.test(String(c))?'Std '+c:esc(c);
const fmtDate=d=>d?String(d).split('-').reverse().join('-'):'';
const todayStr=()=>{let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const opts=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}"${v===sel?' selected':''}>${l}</option>`).join('');
const SORT_LABEL={id:'Admission No.',name:'Student Name',cls:'Class',total:'Total Fees',paid:'Paid Amount',balance:'Balance'};
const freshView=()=>({q:'',cls:'',sec:'',status:'',sort:'id',dir:'asc'});
let views={sd:freshView(),pr:freshView()};
const navItems=['Dashboard','Student Details','New Student','Individual Fee Entry','Class Settings','Print Reports'];
const TEACHER_PAGES=['Student Details','Individual Fee Entry'];
/* Class teacher logins: each teacher can only VIEW the students of her own class & section */
let teachers=[
{name:'Std 8-A Class Teacher',cls:'8',section:'A',pass:'teacher8a'},
{name:'Std 6-B Class Teacher',cls:'6',section:'B',pass:'teacher6b'},
{name:'Std 10-C Class Teacher',cls:'10',section:'C',pass:'teacher10c'}
];
let currentTeacher=null;
const isMaster=()=>currentRole==='master';
const myStudents=()=>isMaster()?students:students.filter(s=>currentTeacher&&s.cls===currentTeacher.cls&&s.section===currentTeacher.section);
const myClassLabel=()=>currentTeacher?classLabel(currentTeacher.cls)+' - '+esc(currentTeacher.section):'';
const pageLabel=p=>!isMaster()&&p==='Individual Fee Entry'?'Individual Fee Details':p;
const teacherKey=t=>t.cls+'|'+t.section;

function roleChanged(){let t=document.getElementById('role').value==='teacher',w=document.getElementById('teacherField');w.classList.toggle('hidden',!t);if(t)document.getElementById('teacherAcc').innerHTML=teachers.length?sortTeachers().map(x=>`<option value="${esc(teacherKey(x))}">${classLabel(x.cls)} - ${esc(x.section)} · ${esc(x.name)}</option>`).join(''):'<option value="">No teacher logins set up yet</option>'}
const sortTeachers=()=>[...teachers].sort((a,b)=>classRank(a.cls)-classRank(b.cls)||a.section.localeCompare(b.section));
function login(){let r=document.getElementById('role').value,p=document.getElementById('password').value,err=document.getElementById('loginError');currentTeacher=null;
if(r==='master'){if(p!=='master123'){err.textContent='Incorrect password.';return}}
else{let t=teachers.find(x=>teacherKey(x)===document.getElementById('teacherAcc').value);if(!t){err.textContent='Select your class.';return}if(p!==t.pass){err.textContent='Incorrect password for this class.';return}currentTeacher=t}
err.textContent='';currentRole=r;views={sd:freshView(),pr:freshView()};selectedId='';indQuery='';document.getElementById('login').classList.add('hidden');document.getElementById('app').classList.remove('hidden');document.getElementById('roleLabel').innerHTML=r==='master'?'Master Admin':'Teacher · '+myClassLabel()+' (view only)';go(r==='master'?'Dashboard':'Student Details')}
function logout(){currentRole='';currentTeacher=null;closeModal();document.getElementById('toast').className='toast hidden';document.getElementById('app').classList.add('hidden');document.getElementById('login').classList.remove('hidden');document.getElementById('password').value=''}
function renderNav(){let items=isMaster()?navItems:TEACHER_PAGES;document.getElementById('nav').innerHTML=items.map(x=>`<button class="${x===page?'active':''}" onclick="go('${x}')">▸ ${pageLabel(x)}</button>`).join('')}
function go(p,id){if(!isMaster()&&!TEACHER_PAGES.includes(p))p='Student Details';page=p;if(id!==undefined)selectedId=id;document.getElementById('pageTitle').textContent=pageLabel(p);renderNav();render();window.scrollTo(0,0)}

function printHead(sub,descId){return `<div class="print-head"><img src="${LOGO}"><h2>SK INTERNATIONAL SCHOOL</h2><p>Pappampatti · ${sub}</p>${descId?`<p id="${descId}" style="font-size:11px"></p>`:''}</div>`}

function render(){let c=document.getElementById('content'),m=currentRole==='master';
if(page==='Dashboard'&&m){let t=sum(students,total),pa=sum(students,paid);c.innerHTML=`<div class="welcome"><h2>Welcome, Master Admin</h2><p>School fee overview · Academic Year 2026–27</p></div><div class="cards"><div class="card"><span>Total Students</span><strong>${students.length}</strong></div><div class="card"><span>Total Fees</span><strong>${money(t)}</strong></div><div class="card"><span>Collected Amount</span><strong>${money(pa)}</strong></div><div class="card"><span>Balance Amount</span><strong>${money(t-pa)}</strong></div></div><div class="panel"><div class="panel-head"><h3>Class-wise Fee Summary</h3><button class="secondary no-print" onclick="go('Print Reports')">Open Print Reports</button></div>${classSummary()}</div>`}
else if(page==='Student Details'){let title=m?'Student Details':'My Class Students · '+myClassLabel();c.innerHTML=`<div class="notice no-print">${m?'Master Admin: all student records are visible. Use the search, filters and sort options below, then Print to print exactly what is shown.':`Teacher view (view only): you can see only the students of <b>${myClassLabel()}</b>. Adding students and entering fees is done by the Master Admin.`}</div><div class="panel">${printHead(title,'desc_sd')}<div class="panel-head no-print"><h3>${title}</h3><button class="secondary" onclick="window.print()">🖨 Print</button></div>${controls('sd')}<div id="out_sd"></div></div>`;renderList('sd')}
else if(page==='New Student'){c.innerHTML=`<div class="panel"><div class="panel-head"><h3>Add New Student</h3></div><form id="newForm" onsubmit="reviewStudent(event)" autocomplete="off"><div class="formgrid">${input('Student Name','name',true)}${input('Admission Number','id',true)}${input('Date of Birth','dob',true,'date')}${input('Academic Year','year',true,'text','2026-27')}<div class="field"><label>Present Class</label><select name="cls" onchange="prefillFees()">${opts(CLASSES.map(x=>[x,classLabel(x)]),'Play')}</select></div><div class="field"><label>Section</label><select name="section">${opts(SECTIONS.map(x=>[x,x]),'A')}</select></div><div class="field wide"><label>Address</label><textarea name="address" rows="2"></textarea></div></div><h4>Fee Details</h4><div class="hint-line" id="feeHint"></div><div class="fee-grid">${FEE_HEADS.map(h=>`<div class="field"><label>${h}</label><div class="money-in"><span>₹</span><input name="fee_${h}" type="number" min="0" step="1" inputmode="numeric" placeholder="0" onfocus="this.select()" oninput="feeTouched=true;updateFeeTotal()"></div></div>`).join('')}</div><div class="total-bar"><span>Total Fees</span><strong id="feeTotal">₹ 0</strong></div><div class="actions"><button type="submit">Review &amp; Save Student</button><button type="reset" class="secondary" onclick="setTimeout(()=>{feeTouched=false;prefillFees()})">Clear form</button></div></form></div>`;feeTouched=false;prefillFees()}
else if(page==='Individual Fee Entry'){c.innerHTML=`<div class="panel no-print"><div class="panel-head"><h3>Find Student</h3></div><form class="searchbar" onsubmit="event.preventDefault();searchStudent()"><input id="indSearch" type="search" placeholder="Type student name or admission number" value="${esc(indQuery)}"><button type="submit">🔍 Search</button></form><div id="indResults" class="results"></div></div><div id="indDetail"></div>`;renderIndividual()}
else if(page==='Class Settings'&&m){c.innerHTML=`<div class="panel"><h3>Class & Section Details</h3><p>Play / Pre KG</p><p>LKG, UKG and Std 1 to Std 10 · Sections A, B and C</p><p class="notice">Class setup shown in this prototype. Editing class structures can be connected to the database in the production version.</p></div>
<div class="panel"><div class="panel-head"><h3>Class Teacher Logins</h3></div><p class="count" style="margin-bottom:12px">Each class teacher logs in with her own class and password. She can only <b>view</b> the students and fee details of that one class — she cannot add students or enter fees.</p>
<div class="table-wrap"><table><thead><tr><th>Class</th><th>Teacher Name</th><th>Password</th><th>Students</th><th></th></tr></thead><tbody>${sortTeachers().map(t=>`<tr><td>${classLabel(t.cls)} - ${esc(t.section)}</td><td>${esc(t.name)}</td><td>${esc(t.pass)}</td><td>${students.filter(s=>s.cls===t.cls&&s.section===t.section).length}</td><td><button class="danger small" data-k="${esc(teacherKey(t))}" onclick="removeTeacher(this.dataset.k)">Remove</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">No teacher logins yet.</td></tr>'}</tbody></table></div>
<h4>Add / update a class teacher</h4><form id="teacherForm" onsubmit="saveTeacher(event)" autocomplete="off"><div class="formgrid"><div class="field"><label>Class</label><select name="cls">${opts(CLASSES.map(x=>[x,classLabel(x)]),'Play')}</select></div><div class="field"><label>Section</label><select name="section">${opts(SECTIONS.map(x=>[x,x]),'A')}</select></div>${input('Teacher Name','name',true)}${input('Password','pass',true)}</div><div class="actions"><button type="submit">Save Teacher Login</button></div><p class="count">If the class already has a teacher login, it will be replaced.</p></form></div>`}
else if(page==='Print Reports'&&m){c.innerHTML=`<div class="panel">${printHead('Fee Report · Academic Year 2026–27','desc_pr')}<div class="panel-head no-print"><h3>Master Admin Reports</h3><button onclick="window.print()">🖨 Print / Save as PDF</button></div>${controls('pr')}<div id="out_pr"></div></div>`;renderList('pr')}
}
function input(label,name,req=false,type='text',value=''){return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${esc(value)}" ${req?'required':''}></div>`}

/* ---------- Search, filter and sort (Student Details + Print Reports) ---------- */
function controls(v){let st=views[v],m=isMaster();let sorts=(m?['id','name','cls']:['id','name']).concat(['total','paid','balance']).map(k=>[k,SORT_LABEL[k]]);
return `<div class="filters no-print"><input class="grow" type="search" placeholder="Search name / admission no" value="${esc(st.q)}" oninput="setF('${v}','q',this.value)">
${m?`<select onchange="setF('${v}','cls',this.value)">${opts([['','All classes'],...CLASSES.map(x=>[x,classLabel(x)])],st.cls)}</select>
<select onchange="setF('${v}','sec',this.value)">${opts([['','All sections'],...SECTIONS.map(x=>[x,'Section '+x])],st.sec)}</select>`:''}
<select onchange="setF('${v}','status',this.value)">${opts([['','All fee status'],...['Paid','Partial','Not Paid','Pending'].map(k=>[k,STATUS_LABEL[k]])],st.status)}</select>
<span class="lbl">Sort by</span><select onchange="setF('${v}','sort',this.value)">${opts(sorts,st.sort)}</select>
<button type="button" class="secondary" onclick="setF('${v}','dir',views['${v}'].dir==='asc'?'desc':'asc');this.textContent=dirLabel(views['${v}'].dir)">${dirLabel(st.dir)}</button>
<button type="button" class="secondary" onclick="views['${v}']=freshView();render()">Clear filters</button></div>`}
const dirLabel=d=>d==='asc'?'↑ Ascending':'↓ Descending';
function setF(v,k,val){views[v][k]=val;renderList(v)}
function filterList(st){let q=st.q.trim().toLowerCase();return myStudents().filter(s=>(!st.cls||s.cls===st.cls)&&(!st.sec||s.section===st.sec)&&(!st.status||(st.status==='Pending'?balance(s)>0:status(s)===st.status))&&(!q||s.name.toLowerCase().includes(q)||s.id.toLowerCase().includes(q)))}
function sortList(a,key,dir){let m=dir==='desc'?-1:1,get={id:s=>s.id,name:s=>s.name.toLowerCase(),cls:s=>classRank(s.cls)*10+SECTIONS.indexOf(s.section),total,paid,balance}[key]||(s=>s.id);return [...a].sort((x,y)=>{let p=get(x),q=get(y),r=typeof p==='number'&&typeof q==='number'?p-q:String(p).localeCompare(String(q),undefined,{numeric:true});if(r===0)r=x.id.localeCompare(y.id,undefined,{numeric:true});return r*m})}
function describe(st){let p=[];if(st.cls)p.push('Class: '+(/^\d+$/.test(st.cls)?'Std '+st.cls:st.cls));if(st.sec)p.push('Section: '+st.sec);if(st.status)p.push('Status: '+STATUS_LABEL[st.status]);if(st.q)p.push('Search: "'+st.q+'"');p.push('Sorted by '+SORT_LABEL[st.sort]+(st.dir==='asc'?' (ascending)':' (descending)'));return p.join(' · ')}
function renderList(v){let out=document.getElementById('out_'+v);if(!out)return;let st=views[v],base=myStudents().length,list=sortList(filterList(st),st.sort,st.dir);
let d=document.getElementById('desc_'+v);if(d)d.textContent=describe(st)+' · '+list.length+' student(s) · Printed '+fmtDate(todayStr());
let count=`<p class="count no-print">Showing ${list.length} of ${base} students</p>`;
if(v==='sd')out.innerHTML=count+studentTable(list,true,{action:true,totals:true});
else out.innerHTML=`<div class="cards three"><div class="card"><span>Total Fees</span><strong>${money(sum(list,total))}</strong></div><div class="card"><span>Collected</span><strong>${money(sum(list,paid))}</strong></div><div class="card"><span>Balance</span><strong>${money(sum(list,balance))}</strong></div></div>${count}${studentTable(list,true,{totals:true})}`}
function studentTable(list,showAmounts,o={}){if(!list.length)return '<div class="empty">No students match the search / filters.</div>';
let head=`<th>Admission No.</th><th>Student Name</th><th>Class</th><th>Academic Year</th>${showAmounts?'<th>Total Fees</th><th>Paid</th><th>Balance</th>':''}<th>Fee Status</th>${o.action?'<th class="no-print"></th>':''}`;
let rows=list.map(s=>`<tr><td>${esc(s.id)}</td><td>${esc(s.name)}</td><td>${classLabel(s.cls)} - ${esc(s.section)}</td><td>${esc(s.year)}</td>${showAmounts?`<td>${money(total(s))}</td><td>${money(paid(s))}</td><td>${money(balance(s))}</td>`:''}<td>${pill(s)}</td>${o.action?`<td class="no-print"><button class="secondary small" data-id="${esc(s.id)}" onclick="go('Individual Fee Entry',this.dataset.id)">${isMaster()?'Fee entry':'View fees'}</button></td>`:''}</tr>`).join('');
let foot=o.totals&&showAmounts?`<tfoot><tr><td colspan="4">Total (${list.length} students)</td><td>${money(sum(list,total))}</td><td>${money(sum(list,paid))}</td><td>${money(sum(list,balance))}</td><td></td>${o.action?'<td class="no-print"></td>':''}</tr></tfoot>`:'';
return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody>${foot}</table></div>`}
function classSummary(){let classes=[...new Set(students.map(s=>s.cls))].sort((a,b)=>classRank(a)-classRank(b));return `<div class="table-wrap"><table><thead><tr><th>Class</th><th>Students</th><th>Total Fees</th><th>Collected</th><th>Balance</th></tr></thead><tbody>${classes.map(cl=>{let a=students.filter(s=>s.cls===cl);return `<tr><td>${classLabel(cl)}</td><td>${a.length}</td><td>${money(sum(a,total))}</td><td>${money(sum(a,paid))}</td><td>${money(sum(a,balance))}</td></tr>`}).join('')}</tbody><tfoot><tr><td>All classes</td><td>${students.length}</td><td>${money(sum(students,total))}</td><td>${money(sum(students,paid))}</td><td>${money(sum(students,balance))}</td></tr></tfoot></table></div>`}

/* ---------- New Student ---------- */
function prefillFees(force){let f=document.getElementById('newForm');if(!f)return;let cls=f.elements.cls.value,src=[...students].reverse().find(s=>s.cls===cls),h=document.getElementById('feeHint'),cl=classLabel(cls);
if(force||!feeTouched){FEE_HEADS.forEach(k=>f.elements['fee_'+k].value=src&&src.fees[k]?src.fees[k]:'');feeTouched=false}
h.innerHTML=!src?`No saved ${cl} student yet, so enter each fee amount below.`:!feeTouched?`✔ Fee amounts filled in from the last saved ${cl} student (${esc(src.id)}). Change any amount if this student's fees are different.`:`<span>You have typed your own fee amounts.</span><button type="button" class="secondary small" onclick="prefillFees(true)">Use ${cl} fees instead</button>`;
updateFeeTotal()}
function updateFeeTotal(){let f=document.getElementById('newForm');if(!f)return;document.getElementById('feeTotal').textContent=money(FEE_HEADS.reduce((a,k)=>a+Math.max(0,Number(f.elements['fee_'+k].value||0)),0))}
function reviewStudent(e){e.preventDefault();if(!isMaster())return;let f=new FormData(e.target),fees={};FEE_HEADS.forEach(h=>fees[h]=Math.max(0,Number(f.get('fee_'+h)||0)));
let s={id:String(f.get('id')||'').trim(),name:String(f.get('name')||'').trim(),dob:f.get('dob'),year:String(f.get('year')||'').trim(),cls:f.get('cls'),section:f.get('section'),address:String(f.get('address')||'').trim(),fees,payments:[]};
if(!s.id||!s.name){toast('Enter the student name and admission number.','err');return}
if(students.some(x=>x.id.toLowerCase()===s.id.toLowerCase())){toast('Admission number '+s.id+' already exists.','err');return}
pendingStudent=s;
openModal(`<h3>Confirm New Student</h3><table><tbody><tr><td>Student Name</td><td><b>${esc(s.name)}</b></td></tr><tr><td>Admission Number</td><td><b>${esc(s.id)}</b></td></tr><tr><td>Date of Birth</td><td>${fmtDate(s.dob)}</td></tr><tr><td>Academic Year</td><td>${esc(s.year)}</td></tr><tr><td>Class &amp; Section</td><td>${classLabel(s.cls)} - ${esc(s.section)}</td></tr><tr><td>Address</td><td>${esc(s.address)||'—'}</td></tr></tbody></table>
<h4>Fee Details</h4><table><tbody>${FEE_HEADS.map(h=>`<tr><td>${h}</td><td>${money(fees[h])}</td></tr>`).join('')}<tr class="tot"><td>Total Fees</td><td>${money(total(s))}</td></tr></tbody></table>
${total(s)===0?'<p class="notice" style="margin:12px 0 0">Note: all fee amounts are ₹ 0.</p>':''}
<div class="disclaimer"><b>⚠ Disclaimer:</b> Please check every detail above before saving. The admission number cannot be changed after saving, and the fee amounts entered here will be used for all balance calculations and fee receipts for this student.</div>
${confirmBlock('saveStudent()','Confirm &amp; Save Student')}`)}
function saveTeacher(e){e.preventDefault();if(!isMaster())return;let f=new FormData(e.target),t={cls:f.get('cls'),section:f.get('section'),name:String(f.get('name')||'').trim(),pass:String(f.get('pass')||'').trim()};if(!t.name||!t.pass){toast('Enter the teacher name and a password.','err');return}let i=teachers.findIndex(x=>teacherKey(x)===teacherKey(t));if(i>=0)teachers[i]=t;else teachers.push(t);toast('Teacher login saved for '+(/^\d+$/.test(t.cls)?'Std '+t.cls:t.cls)+' - '+t.section);render()}
function removeTeacher(k){let t=teachers.find(x=>teacherKey(x)===k);if(!t||!confirm('Remove the teacher login for '+t.name+'?'))return;teachers=teachers.filter(x=>x!==t);render()}
function saveStudent(){if(!pendingStudent||!isMaster())return;let s=pendingStudent;pendingStudent=null;students.push(s);closeModal();indQuery='';toast('Student saved: '+s.name+' ('+s.id+')');go('Individual Fee Entry',s.id)}

/* ---------- Individual Fee Entry ---------- */
function searchStudent(){indQuery=document.getElementById('indSearch').value.trim();let q=indQuery.toLowerCase(),box=document.getElementById('indResults');
let exact=q&&myStudents().find(s=>s.id.toLowerCase()===q);let r=exact?[exact]:sortList(myStudents().filter(s=>!q||s.name.toLowerCase().includes(q)||s.id.toLowerCase().includes(q)),'id','asc');
if(r.length===1){box.innerHTML='';pickStudent(r[0].id);return}
box.innerHTML=r.length?`<p class="count">${r.length} students found — choose one:</p>`+r.map(s=>`<button type="button" class="result" data-id="${esc(s.id)}" onclick="pickStudent(this.dataset.id)"><span><b>${esc(s.name)}</b> · ${esc(s.id)} · ${classLabel(s.cls)} - ${esc(s.section)}</span><span>${balance(s)?money(balance(s))+' due':'Fully paid'}</span></button>`).join(''):'<div class="empty">No student found. Check the name or admission number.</div>'}
function pickStudent(id){selectedId=id;document.getElementById('indResults').innerHTML='';renderIndividual();document.getElementById('indDetail').scrollIntoView({behavior:'smooth',block:'start'})}
function renderIndividual(){let d=document.getElementById('indDetail');if(!d)return;let s=myStudents().find(x=>x.id===selectedId);
if(!s){d.innerHTML=`<div class="panel"><div class="empty">Search for a student above (name or admission number) to see their fee details${isMaster()?' and enter a payment':''}.</div></div>`;return}
let bal=balance(s),open=bal>0&&isMaster();
d.innerHTML=`<div class="panel">${printHead('Student Fee Statement · Printed '+fmtDate(todayStr()))}<div class="panel-head"><h3>${esc(s.name)}</h3><button class="secondary no-print" onclick="window.print()">🖨 Print Student Statement</button></div>
<div class="student-head"><span>Admission No: <b>${esc(s.id)}</b></span><span>Class: <b>${classLabel(s.cls)} - ${esc(s.section)}</b></span><span>Academic Year: <b>${esc(s.year)}</b></span>${s.dob?`<span>DOB: <b>${fmtDate(s.dob)}</b></span>`:''}<span>${pill(s)}</span></div>
<div class="cards three"><div class="card"><span>Total Fees</span><strong>${money(total(s))}</strong></div><div class="card"><span>Paid Amount</span><strong>${money(paid(s))}</strong></div><div class="card"><span>Balance</span><strong>${money(bal)}</strong></div></div>
<form id="payForm" onsubmit="reviewPayment(event)" autocomplete="off"><h4>Fee Head Details${open?' &amp; Payment Entry':''}</h4>
<div class="table-wrap"><table><thead><tr><th>Fee Head</th><th>Fee Amount</th><th>Paid</th><th>Balance</th>${open?'<th class="no-print">Paying Now (₹)</th>':''}</tr></thead><tbody>
${FEE_HEADS.map(h=>{let hb=headBal(s,h);return `<tr><td>${h}</td><td>${money(s.fees[h])}</td><td>${money(headPaid(s,h))}</td><td>${money(hb)}</td>${open?`<td class="no-print"><input class="pay" type="number" min="0" max="${hb}" step="1" inputmode="numeric" name="pay_${h}" data-head="${h}" placeholder="${hb?'0':'Paid'}" ${hb?'':'disabled'} onfocus="this.select()" oninput="updatePayTotal()"></td>`:''}</tr>`}).join('')}
</tbody><tfoot><tr><td>Total</td><td>${money(total(s))}</td><td>${money(paid(s))}</td><td>${money(bal)}</td>${open?'<td class="no-print" id="payTotal">₹ 0</td>':''}</tr></tfoot></table></div>
${open?`<div class="quick no-print"><span>Quick fill:</span><div class="money-in" style="width:180px"><span>₹</span><input id="quickAmt" type="number" min="0" step="1" inputmode="numeric" placeholder="Amount received"></div><button type="button" class="secondary small" onclick="autoSplit()">Split across fee heads</button><button type="button" class="secondary small" onclick="payFull()">Pay full balance</button><button type="button" class="secondary small" onclick="clearPay()">Clear</button></div>
<div class="formgrid no-print">${input('Payment Date','date',true,'date',todayStr())}<div class="field"><label>Payment Mode</label><select name="mode">${opts(MODES.map(x=>[x,x]),'Cash')}</select></div>${input('Reference / Transaction / Cheque No.','ref')}${input('Received By','by',true,'text',currentRole==='master'?'Master Admin':'Teacher')}<div class="field" style="grid-column:span 2"><label>Remarks</label><input name="remarks" placeholder="Optional"></div></div>
<div class="actions no-print"><button type="submit">Review &amp; Save Payment</button></div>`:`<div class="notice no-print" style="margin-top:12px">${bal===0?'All fees are fully paid for this student.':'View only: fee payments are entered by the Master Admin.'}</div>`}</form></div>
<div class="panel"><div class="panel-head"><h3>Payment History</h3></div>${s.payments.length?`<div class="table-wrap"><table><thead><tr><th>Receipt No.</th><th>Date</th><th>Mode</th><th>Reference</th><th>Paid Towards</th><th>Amount</th><th class="no-print"></th></tr></thead><tbody>${s.payments.map((p,i)=>`<tr><td>${esc(p.receipt||'—')}</td><td>${fmtDate(p.date)}</td><td>${esc(p.mode)}</td><td>${esc(p.ref||'—')}</td><td>${splitText(p)}</td><td>${money(p.amount)}</td><td class="no-print"><button class="secondary small" onclick="showReceipt(students.find(x=>x.id===selectedId),students.find(x=>x.id===selectedId).payments[${i}])">Receipt</button></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Total paid</td><td>${money(paid(s))}</td><td class="no-print"></td></tr></tfoot></table></div>`:'<div class="empty">No payments recorded yet.</div>'}</div>`}
const splitText=p=>Object.entries(p.split||{}).map(([k,v])=>esc(k)+' '+money(v)).join(', ')||'General';
function payInputs(){return [...document.querySelectorAll('#payForm input.pay:not(:disabled)')]}
function updatePayTotal(){let t=0;payInputs().forEach(i=>{let v=Number(i.value||0);t+=Math.max(0,v);i.classList.toggle('bad',v<0||v>Number(i.max))});let el=document.getElementById('payTotal');if(el)el.textContent=money(t)}
function autoSplit(){let left=Math.max(0,Number(document.getElementById('quickAmt').value||0));if(!left){toast('Enter the amount received first.','err');return}let s=students.find(x=>x.id===selectedId);if(left>balance(s)){toast('Amount is more than the balance of '+money(balance(s))+'. Only the balance was filled in.','err')}payInputs().forEach(i=>{let use=Math.min(left,Number(i.max));i.value=use||'';left-=use});updatePayTotal()}
function payFull(){payInputs().forEach(i=>i.value=Number(i.max)||'');updatePayTotal()}
function clearPay(){payInputs().forEach(i=>i.value='');let q=document.getElementById('quickAmt');if(q)q.value='';updatePayTotal()}
function reviewPayment(e){e.preventDefault();if(!isMaster())return;let s=students.find(x=>x.id===selectedId),f=new FormData(e.target),split={},amt=0,err='';
FEE_HEADS.forEach(h=>{let v=Number(f.get('pay_'+h)||0);if(v<0)err='Amounts cannot be negative.';else if(v>headBal(s,h))err=h+': amount is more than its balance of '+money(headBal(s,h))+'.';if(v>0){split[h]=v;amt+=v}});
if(err){toast(err,'err');return}if(amt<=0){toast('Enter the amount being paid against at least one fee head (or use Quick fill).','err');return}
pendingPayment={date:f.get('date'),mode:f.get('mode'),ref:String(f.get('ref')||'').trim(),by:String(f.get('by')||'').trim(),remarks:String(f.get('remarks')||'').trim(),amount:amt,split};let p=pendingPayment;
openModal(`<h3>Confirm Fee Payment</h3><p style="margin:0 0 10px"><b>${esc(s.name)}</b> · ${esc(s.id)} · ${classLabel(s.cls)} - ${esc(s.section)}</p><table><tbody>${Object.entries(split).map(([k,v])=>`<tr><td>${k}</td><td>${money(v)}</td></tr>`).join('')}<tr class="tot"><td>Total Paying Now</td><td>${money(amt)}</td></tr></tbody></table>
<table style="margin-top:10px"><tbody><tr><td>Payment Date</td><td>${fmtDate(p.date)}</td></tr><tr><td>Payment Mode</td><td>${esc(p.mode)}</td></tr><tr><td>Reference No.</td><td>${esc(p.ref)||'—'}</td></tr><tr><td>Received By</td><td>${esc(p.by)}</td></tr>${p.remarks?`<tr><td>Remarks</td><td>${esc(p.remarks)}</td></tr>`:''}<tr><td>Balance after this payment</td><td><b>${money(balance(s)-amt)}</b></td></tr></tbody></table>
<div class="disclaimer"><b>⚠ Disclaimer:</b> Please check the amount, fee heads, date and payment mode before saving. A saved payment cannot be edited or deleted, and the fee receipt will be generated with exactly these details.</div>
${confirmBlock('savePayment()','Confirm &amp; Save Payment')}`)}
function savePayment(){if(!pendingPayment||!isMaster())return;let s=students.find(x=>x.id===selectedId),p={receipt:nextReceipt(),...pendingPayment};pendingPayment=null;s.payments.push(p);closeModal();renderIndividual();toast('Payment saved · Receipt '+p.receipt);showReceipt(s,p)}
function showReceipt(s,p){let idx=s.payments.indexOf(p),after=Math.max(0,total(s)-s.payments.slice(0,idx+1).reduce((a,x)=>a+Number(x.amount),0));let w=window.open('','_blank');if(!w){alert('Please allow pop-ups to print the receipt.');return}
let rows=Object.entries(p.split||{}).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="right">${money(v)}</td></tr>`).join('')||`<tr><td>Fee payment</td><td class="right">${money(p.amount)}</td></tr>`;
w.document.write(`<html><head><title>Fee Receipt ${esc(p.receipt||'')}</title><style>body{font:14px Arial;padding:30px;color:#222}.r{text-align:center;border-bottom:2px solid #222;padding-bottom:12px}.r img{width:80px}.box{border:1px solid #aaa;padding:18px;margin-top:20px}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{padding:9px;border-bottom:1px solid #ddd;text-align:left}th{background:#f3f3f3}.right{text-align:right}.meta{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px}</style></head><body><div class="r"><img src="${LOGO}"><h2>SK INTERNATIONAL SCHOOL</h2><b>Pappampatti</b><h3>FEE PAYMENT RECEIPT</h3></div><div class="box"><div class="meta"><span><b>Receipt No:</b> ${esc(p.receipt||'—')}</span><span><b>Date:</b> ${fmtDate(p.date)}</span></div><p><b>Student:</b> ${esc(s.name)} &nbsp; <b>Admission No:</b> ${esc(s.id)}</p><p><b>Class:</b> ${classLabel(s.cls)}-${esc(s.section)} &nbsp; <b>Academic Year:</b> ${esc(s.year)}</p><p><b>Payment Mode:</b> ${esc(p.mode)}${p.ref?` &nbsp; <b>Ref No:</b> ${esc(p.ref)}`:''}</p><table><thead><tr><th>Fee Head</th><th class="right">Amount Paid</th></tr></thead><tbody>${rows}<tr><td><b>Total Paid</b></td><td class="right"><b>${money(p.amount)}</b></td></tr></tbody></table><table><tr><td>Total Fees</td><td class="right">${money(total(s))}</td></tr><tr><td><b>Balance after this payment</b></td><td class="right"><b>${money(after)}</b></td></tr></table>${p.remarks?`<p><b>Remarks:</b> ${esc(p.remarks)}</p>`:''}<p style="margin-top:35px;display:flex;justify-content:space-between"><span>Received by: ${esc(p.by||'')}</span><span>Authorized Signature: ____________________</span></p></div><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close()}

/* ---------- Modal + toast ---------- */
function confirmBlock(action,label){return `<label class="check"><input type="checkbox" onchange="document.getElementById('confirmBtn').disabled=!this.checked"> I have checked the details and they are correct.</label><div class="actions"><button id="confirmBtn" disabled onclick="${action}">${label}</button><button class="secondary" onclick="closeModal()">Go back &amp; edit</button></div>`}
function openModal(h){document.getElementById('modalCard').innerHTML=h;document.getElementById('modal').classList.remove('hidden')}
function closeModal(){document.getElementById('modal').classList.add('hidden');pendingStudent=null;pendingPayment=null}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
roleChanged();
document.getElementById('password').addEventListener('keydown',e=>{if(e.key==='Enter')login()});
let toastT;function toast(msg,type){let t=document.getElementById('toast');t.textContent=msg;t.className='toast'+(type==='err'?' err':'');clearTimeout(toastT);toastT=setTimeout(()=>t.className='toast hidden',4000)}
