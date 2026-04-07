import { useState, useRef, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, orderBy, query, where, updateDoc, doc } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon      = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const FileIcon      = () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>);
const CalIcon       = () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>);
const CheckIcon     = () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>);
const MegaphoneIcon = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>);
const ArrowIcon     = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>);
const PlusIcon      = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);

const MONTHS_SHORT = ["J","F","M","A","M","J","J","A","S","O","N","D"];

const STATUS_STYLE = {
  Pending:      { bg:"#fef3c7", color:"#92400e" },
  Processing:   { bg:"#dbeafe", color:"#1e40af" },
  "For Review": { bg:"#e0f2fe", color:"#0369a1" },
  "For Pickup": { bg:"#d1fae5", color:"#065f46" },
  "For pickup": { bg:"#d1fae5", color:"#065f46" },
  Approved:     { bg:"#d1fae5", color:"#065f46" },
  Rejected:     { bg:"#fee2e2", color:"#991b1b" },
};

const CHART_COLORS = ["#1e3a5f","#4a8ab0","#0f766e","#c8dcea","#2dd4bf","#ccfbf1"];

/* ── Line Chart ── */
function LineChart({ data, color, gradId }) {
  const W = 400, H = 100, px = 8, py = 10;
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [
    px + (i / (data.length - 1)) * (W - px * 2),
    H - py - (v / max) * (H - py * 2),
  ]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]},${p[1]}`).join(" ");
  const area = `${line} L ${pts[pts.length-1][0]},${H+4} L ${pts[0][0]},${H+4} Z`;
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H+20}`} preserveAspectRatio="none" style={{display:"block",overflow:"visible"}}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.15"/>
          <stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient>
      </defs>
      {[0.25,0.5,0.75,1].map(t => {
        const y = H - py - t * (H - py * 2);
        return <line key={t} x1={px} x2={W-px} y1={y} y2={y} stroke="#eef2f7" strokeWidth="1"/>;
      })}
      <path d={area} fill={`url(#${gradId})`}/>
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      {pts.map(([x,y],i) => (
        <circle key={i} cx={x} cy={y} r="3.5" fill="#fff" stroke={color} strokeWidth="2" className="chart-dot"/>
      ))}
      {pts.map(([x],i) => (
        <text key={i} x={x} y={H+16} textAnchor="middle" fontSize="8" fill="#b0bec8" fontFamily="DM Sans,sans-serif">{MONTHS_SHORT[i]}</text>
      ))}
    </svg>
  );
}

/* ── Donut Chart ── */
function DonutChart({ slices, size=80 }) {
  const r=28, cx=size/2, cy=size/2, circ=2*Math.PI*r;
  const total = slices.reduce((s,x)=>s+x.value,0);
  let offset=0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#edf2f7" strokeWidth="10"/>
      {slices.map((sl,i) => {
        const dash=(sl.value/total)*circ;
        const el=<circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={sl.color} strokeWidth="10"
          strokeDasharray={`${dash} ${circ-dash}`} strokeDashoffset={-offset}
          style={{transform:"rotate(-90deg)",transformOrigin:`${cx}px ${cy}px`}}/>;
        offset+=dash; return el;
      })}
      <text x={cx} y={cy+4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a" fontFamily="DM Sans,sans-serif">{total}</text>
    </svg>
  );
}

/* ── Tag options ── */
const TAG_OPTIONS = [
  {label:"Health",color:"#10b981"},{label:"Infrastructure",color:"#3b82f6"},
  {label:"Community",color:"#8b5cf6"},{label:"Alert",color:"#ef4444"},
  {label:"Event",color:"#f59e0b"},{label:"Notice",color:"#6b7280"},
];

/* ── Announcement Modal ── */
function AnnouncementModal({ initial, onSave, onClose }) {
  const [title,setTitle]   = useState(initial?.title||"");
  const [body,setBody]     = useState(initial?.body||"");
  const [tag,setTag]       = useState(initial?.tag||TAG_OPTIONS[0].label);
  const [pinned,setPinned] = useState(initial?.pinned||false);
  const [imgSrc,setImgSrc] = useState(initial?.imgSrc||null);
  const [errors,setErrors] = useState({});
  const fileRef = useRef();
  const isEdit = !!initial;
  const tagColor = TAG_OPTIONS.find(t=>t.label===tag)?.color||"#10b981";
  function handleImage(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>setImgSrc(ev.target.result);r.readAsDataURL(f);}
  function handleSave(){
    const errs={};
    if(!title.trim())errs.title="Title is required.";
    if(!body.trim())errs.body="Body is required.";
    if(Object.keys(errs).length){setErrors(errs);return;}
    const dateStr=new Date().toLocaleDateString("en-US",{month:"short",day:"numeric"});
    onSave({title:title.trim(),body:body.trim(),tag,tagColor,pinned,imgSrc,date:isEdit?initial.date:dateStr});
  }
  return (
    <div style={ms.overlay} onClick={onClose}>
      <div style={ms.modal} onClick={e=>e.stopPropagation()}>
        <div style={ms.header}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <div style={ms.headerIcon}>📢</div>
            <div>
              <div style={ms.headerTitle}>{isEdit?"Edit Announcement":"New Announcement"}</div>
              <div style={ms.headerSub}>Visible to all barangay residents</div>
            </div>
          </div>
          <button style={ms.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={ms.body}>
          <div style={{display:"flex",gap:16,alignItems:"flex-start",flexWrap:"wrap"}}>
            <div style={{display:"flex",flexDirection:"column",gap:5,flex:1,minWidth:0}}>
              <label style={ms.label}>Category Tag</label>
              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                {TAG_OPTIONS.map(t=>(
                  <button key={t.label} style={{...ms.tagPill,backgroundColor:tag===t.label?t.color:t.color+"22",color:tag===t.label?"#fff":t.color,border:`1.5px solid ${t.color}`}}
                    onClick={()=>setTag(t.label)}>{t.label}</button>
                ))}
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0,marginTop:20}}>
              <input type="checkbox" id="pin-chk" checked={pinned} onChange={e=>setPinned(e.target.checked)} style={{width:16,height:16,cursor:"pointer"}}/>
              <label htmlFor="pin-chk" style={{...ms.label,margin:0,cursor:"pointer"}}>📌 Pin this</label>
            </div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            <label style={ms.label}>Title <span style={{color:"#ef4444"}}>*</span></label>
            <input style={{...ms.input,...(errors.title?ms.inputErr:{})}} placeholder="e.g. Free Medical Mission — Feb 28"
              value={title} onChange={e=>{setTitle(e.target.value);setErrors(p=>({...p,title:undefined}));}}/>
            {errors.title&&<div style={{fontSize:11,color:"#ef4444",fontWeight:600}}>{errors.title}</div>}
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            <label style={ms.label}>Message <span style={{color:"#ef4444"}}>*</span></label>
            <textarea style={{...ms.textarea,...(errors.body?ms.inputErr:{})}} placeholder="Write the announcement details here..." rows={4}
              value={body} onChange={e=>{setBody(e.target.value);setErrors(p=>({...p,body:undefined}));}}/>
            {errors.body&&<div style={{fontSize:11,color:"#ef4444",fontWeight:600}}>{errors.body}</div>}
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            <label style={ms.label}>Attach Image <span style={{color:"#9aabb8",fontWeight:400}}>(optional)</span></label>
            <div style={ms.imgUploadBox} onClick={()=>fileRef.current.click()} className="img-upload-box">
              {imgSrc?(
                <div style={{position:"relative",width:"100%"}}>
                  <img src={imgSrc} alt="preview" style={{width:"100%",maxHeight:160,objectFit:"cover",borderRadius:10}}/>
                  <button style={ms.removeImg} onClick={e=>{e.stopPropagation();setImgSrc(null);}}>✕ Remove</button>
                </div>
              ):(
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"22px 16px",textAlign:"center"}}>
                  <div style={{fontSize:26,marginBottom:5}}>🖼️</div>
                  <div style={{fontSize:13,color:"#1e3a5f",fontWeight:600}}>Click to upload image</div>
                  <div style={{fontSize:11,color:"#9aabb8",marginTop:2}}>PNG, JPG, GIF up to 5MB</div>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleImage}/>
          </div>
          {(title||tag)&&(
            <div style={{backgroundColor:"#f5f8fb",borderRadius:12,padding:"12px 14px",border:"1px solid #e0eaf0"}}>
              <div style={{fontSize:10,fontWeight:800,color:"#9aabb8",marginBottom:6,textTransform:"uppercase",letterSpacing:"0.08em"}}>Preview</div>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                {pinned&&<span style={{fontSize:12}}>📌</span>}
                <span style={{fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:20,backgroundColor:tagColor+"22",color:tagColor}}>{tag}</span>
                <span style={{fontSize:11,color:"#9aabb8",marginLeft:"auto"}}>Today</span>
              </div>
              <div style={{fontSize:13,fontWeight:700,color:"#1a1a2e"}}>{title||"Your title here…"}</div>
              {body&&<div style={{fontSize:12,color:"#6a7a8a",marginTop:3,lineHeight:1.5}}>{body.slice(0,80)}{body.length>80?"…":""}</div>}
            </div>
          )}
        </div>
        <div style={ms.footer}>
          <button style={ms.cancelBtn} onClick={onClose}>Cancel</button>
          <button style={ms.saveBtn} className="modal-save-btn" onClick={handleSave}>{isEdit?"💾 Save Changes":"📢 Post Announcement"}</button>
        </div>
      </div>
    </div>
  );
}

const ms={
  overlay:{position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000,padding:16},
  modal:{backgroundColor:"#fff",borderRadius:22,width:"min(540px,95vw)",maxHeight:"90vh",display:"flex",flexDirection:"column",boxShadow:"0 20px 60px rgba(30,58,95,0.18)",overflow:"hidden"},
  header:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 24px 16px",background:"linear-gradient(135deg,#1e3a5f,#2a527a)",flexShrink:0},
  headerIcon:{fontSize:22,width:40,height:40,borderRadius:12,backgroundColor:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center"},
  headerTitle:{fontSize:15,fontWeight:700,color:"#fff",margin:0},
  headerSub:{fontSize:12,color:"rgba(255,255,255,0.7)",margin:0},
  closeBtn:{width:30,height:30,borderRadius:"50%",border:"none",background:"rgba(255,255,255,0.15)",color:"#fff",cursor:"pointer",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"},
  body:{padding:"18px 24px",overflowY:"auto",flex:1,display:"flex",flexDirection:"column",gap:14},
  label:{fontSize:11,fontWeight:700,color:"#3a4a5a",textTransform:"uppercase",letterSpacing:"0.06em"},
  tagPill:{padding:"4px 11px",borderRadius:20,fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"},
  input:{padding:"10px 13px",borderRadius:10,border:"1.5px solid #d0dae5",fontSize:13,fontFamily:"'DM Sans',sans-serif",color:"#1a1a2e",outline:"none",backgroundColor:"#f8fafc",width:"100%",boxSizing:"border-box"},
  textarea:{padding:"10px 13px",borderRadius:10,border:"1.5px solid #d0dae5",fontSize:13,fontFamily:"'DM Sans',sans-serif",color:"#1a1a2e",outline:"none",resize:"vertical",backgroundColor:"#f8fafc",lineHeight:1.5,width:"100%",boxSizing:"border-box"},
  inputErr:{borderColor:"#ef4444",backgroundColor:"#fff5f5"},
  imgUploadBox:{border:"2px dashed #c0d0dc",borderRadius:12,overflow:"hidden",cursor:"pointer",transition:"border-color 0.2s",minHeight:75},
  removeImg:{position:"absolute",top:8,right:8,padding:"4px 10px",backgroundColor:"rgba(239,68,68,0.9)",color:"#fff",border:"none",borderRadius:8,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  footer:{display:"flex",justifyContent:"flex-end",gap:10,padding:"14px 24px",borderTop:"1px solid #e8f0f8",flexShrink:0,backgroundColor:"#f8fafc"},
  cancelBtn:{padding:"9px 20px",borderRadius:50,border:"1.5px solid #d0dae5",background:"#fff",color:"#5a6a7a",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  saveBtn:{padding:"9px 22px",borderRadius:50,border:"none",background:"#1e3a5f",color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
};

/* ══════════════════════════════════════
   ADMIN DASHBOARD
══════════════════════════════════════ */
export default function AdminDashboard({
  onNavigate, user={}, navMode="admin",
  adminUser={name:"Admin",initials:"AD",email:""},
}) {
  const [notifications,  setNotifications]  = useState([]);
  const [showNotifs,     setShowNotifs]      = useState(false);
  const [seenBroadcasts, setSeenBroadcasts] = useState(()=>{
    try{return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]"));}catch{return new Set();}
  });

  useEffect(()=>{
    if(!user?.uid)return;
    const u1=onSnapshot(query(collection(db,"notifications"),where("userId","==",user.uid)),
      snap=>setNotifications(prev=>[...snap.docs.map(d=>({id:d.id,...d.data()})),...prev.filter(n=>n._isBroadcast)].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0))),()=>{});
    const u2=onSnapshot(query(collection(db,"notifications"),where("userId","==","broadcast")),
      snap=>setNotifications(prev=>[...prev.filter(n=>!n._isBroadcast),...snap.docs.map(d=>({id:d.id,...d.data(),_isBroadcast:true}))].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0))),()=>{});
    return()=>{u1();u2();};
  },[user?.uid]);

  const unreadCount=notifications.filter(n=>n._isBroadcast?!seenBroadcasts.has(n.id):!n.read).length;
  const markAllRead=()=>{
    notifications.filter(n=>!n.read&&!n._isBroadcast).forEach(n=>updateDoc(doc(db,"notifications",n.id),{read:true}).catch(()=>{}));
    setSeenBroadcasts(new Set(notifications.filter(n=>n._isBroadcast).map(n=>n.id)));
  };

  const [requests,     setRequests]     = useState([]);
  const [reservations, setReservations] = useState([]);
  const [annoList,     setAnnoList]     = useState([]);
  const [chartTab,     setChartTab]     = useState("cert");
  const [pendingTab,   setPendingTab]   = useState("cert");
  const [annoModal,    setAnnoModal]    = useState(null);

  useEffect(()=>{
    const u1=onSnapshot(collection(db,"formRequests"),snap=>setRequests(snap.docs.map(d=>({id:d.id,...d.data()}))),()=>{});
    const u2=onSnapshot(collection(db,"reservations"),snap=>setReservations(snap.docs.map(d=>({id:d.id,...d.data()}))),()=>{});
    const u3=onSnapshot(query(collection(db,"announcements"),where("status","==","published"),orderBy("createdAt","desc")),
      snap=>setAnnoList(snap.docs.map(d=>({id:d.id,...d.data()}))),()=>{});
    return()=>{u1();u2();u3();};
  },[]);

  const today=new Date(); today.setHours(0,0,0,0);
  const isToday=ts=>{if(!ts)return false;const d=ts.toDate?ts.toDate():new Date(ts);d.setHours(0,0,0,0);return d.getTime()===today.getTime();};
  const thisMonth=d=>{if(!d)return false;const t=d.toDate?d.toDate():new Date(d);return t.getMonth()===today.getMonth()&&t.getFullYear()===today.getFullYear();};

  const stats={
    totalRequests:requests.length,
    reservations:reservations.length,
    resolvedToday:requests.filter(r=>r.status==="Approved"&&isToday(r.reviewedAt||r.submittedAt)).length+reservations.filter(r=>r.status==="Approved"&&isToday(r.reviewedAt||r.createdAt)).length,
    reqDelta:`+${requests.filter(r=>thisMonth(r.submittedAt)).length} this mo.`,
    resDelta:`+${reservations.filter(r=>thisMonth(r.createdAt)).length} this mo.`,
    resolvedDelta:`${requests.filter(r=>r.status==="For Review").length} left`,
  };
  const snapshot={
    newRequests:requests.filter(r=>r.status==="Pending"||r.status==="For Review").length,
    newReservations:reservations.filter(r=>r.status==="Pending"||r.status==="For Review").length,
    approved:requests.filter(r=>r.status==="Approved").length+reservations.filter(r=>r.status==="Approved").length,
    forPickup:requests.filter(r=>r.status==="For Pickup").length,
  };
  const pendingCerts=requests.filter(r=>r.status==="For Review");
  const pendingRes=reservations.filter(r=>r.status==="For Review");

  const buildMonthly=(items,field)=>{const a=Array(12).fill(0);items.forEach(r=>{const ts=r[field];if(!ts)return;const d=ts.toDate?ts.toDate():new Date(ts);if(d.getFullYear()===today.getFullYear())a[d.getMonth()]++;});return a;};
  const certData=buildMonthly(requests,"submittedAt");
  const resData=buildMonthly(reservations,"createdAt");
  const certTotal=certData.reduce((a,b)=>a+b,0);
  const resTotal=resData.reduce((a,b)=>a+b,0);

  const certTypes=requests.reduce((acc,r)=>{const t=r.type||"Other";acc[t]=(acc[t]||0)+1;return acc;},{});
  const resTypes=reservations.reduce((acc,r)=>{const t=r.facility||"Other";acc[t]=(acc[t]||0)+1;return acc;},{});
  const certSlices=Object.entries(certTypes).slice(0,3).map(([,v],i)=>({value:v,color:CHART_COLORS[i]}));
  const resSlices=Object.entries(resTypes).slice(0,3).map(([,v],i)=>({value:v,color:CHART_COLORS[i]}));

  const activeColor=chartTab==="cert"?"#1e3a5f":"#0f766e";
  const openNew=()=>setAnnoModal("new");
  const closeModal=()=>setAnnoModal(null);
  const saveAnno=()=>setAnnoModal(null);

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar navMode={navMode} onNavigate={onNavigate} activePage="Dashboard" userName={adminUser.name} userEmail={adminUser.email}/>
      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <div style={s.badge}>🛡️ Admin Panel</div>
            <h1 style={s.headerTitle}>Barangay Overview</h1>
            <p style={s.headerSub}>{new Date().toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"})} · Here's what needs your attention today.</p>
          </div>
          <div style={s.headerRight}>
            <button style={s.addBtn} className="add-btn" onClick={openNew}><PlusIcon/> New Announcement</button>
            <div style={{position:"relative"}} onClick={e=>e.stopPropagation()}>
              <button style={s.iconBtn} className="icon-btn" onClick={()=>{setShowNotifs(p=>!p);if(!showNotifs)markAllRead();}}>
                <BellIcon/>
                {unreadCount>0&&<span style={s.notifDot}>{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {showNotifs&&<NotifPanel notifications={notifications} unreadCount={unreadCount} onMarkAll={markAllRead}/>}
            </div>
            <div style={s.avatar}>{adminUser.initials}</div>
          </div>
        </div>

        {/* Stat Cards */}
        <div style={s.statsRow}>
          {[
            {label:"Total Requests", value:stats.totalRequests, delta:stats.reqDelta,      icon:<FileIcon/>,  accent:"#1e3a5f", bg:"#eef3f9", iconBg:"#dce8f0", delay:0},
            {label:"Reservations",   value:stats.reservations,  delta:stats.resDelta,      icon:<CalIcon/>,   accent:"#0f766e", bg:"#f0fdf9", iconBg:"#ccfbf1", delay:60},
            {label:"Resolved Today", value:stats.resolvedToday, delta:stats.resolvedDelta, icon:<CheckIcon/>, accent:"#b45309", bg:"#fffbeb", iconBg:"#fef3c7", delay:120},
          ].map(sc=>(
            <div key={sc.label} style={{...s.statCard,backgroundColor:sc.bg,animationDelay:`${sc.delay}ms`}} className="stat-anim">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                <div style={{width:34,height:34,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",backgroundColor:sc.iconBg,color:sc.accent,flexShrink:0}}>{sc.icon}</div>
                <span style={{fontSize:11,fontWeight:600,color:sc.accent,backgroundColor:sc.iconBg,padding:"3px 9px",borderRadius:20,whiteSpace:"nowrap"}}>{sc.delta}</span>
              </div>
              <div style={{fontSize:"clamp(26px,2.4vw,36px)",fontWeight:800,color:sc.accent,lineHeight:1,marginTop:8}}>{sc.value.toLocaleString()}</div>
              <div style={{fontSize:13,color:"#6a7a8a",fontWeight:500,marginTop:3}}>{sc.label}</div>
            </div>
          ))}
        </div>

        {/* Body */}
        <div style={s.body}>
          <div style={s.leftCol}>

            {/* Chart — flex:1, grows */}
            <div style={{...s.card,flex:1,display:"flex",flexDirection:"column",minHeight:0}}>
              <div style={s.cardHdr}>
                <div>
                  <div style={s.cardTitle}>Activity Overview</div>
                  <div style={{fontSize:11,color:"#9aabb8",marginTop:1}}>Monthly volume · {new Date().getFullYear()}</div>
                </div>
                <div style={s.tabPill}>
                  <button style={{...s.tabBtn,...(chartTab==="cert"?s.tabActive:{})}} onClick={()=>setChartTab("cert")}>Certificates</button>
                  <button style={{...s.tabBtn,...(chartTab==="res"?s.tabActive:{})}} onClick={()=>setChartTab("res")}>Reservations</button>
                </div>
              </div>
              <div style={{display:"flex",gap:20,flex:1,minHeight:0,alignItems:"stretch"}}>
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,flexShrink:0,width:155}}>
                  <DonutChart slices={
                    (chartTab==="cert"?(certSlices.length?certSlices:[{value:1,color:"#c8dcea"}]):(resSlices.length?resSlices:[{value:1,color:"#ccfbf1"}]))
                  }/>
                  <div style={{display:"flex",flexDirection:"column",gap:4,width:"100%"}}>
                    {(chartTab==="cert"
                      ?Object.entries(certTypes).slice(0,3)
                      :Object.entries(resTypes).slice(0,3)
                    ).map(([lbl,val],i)=>(
                      <div key={lbl} style={{display:"flex",alignItems:"center",gap:5}}>
                        <span style={{width:7,height:7,borderRadius:"50%",backgroundColor:CHART_COLORS[i],flexShrink:0,display:"inline-block"}}/>
                        <span style={{color:"#6a7a8a",fontSize:11,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{lbl}</span>
                        <strong style={{color:"#0f172a",fontSize:11}}>{val}</strong>
                      </div>
                    ))}
                    {(chartTab==="cert"?certSlices:resSlices).length===0&&<div style={{fontSize:12,color:"#9aabb8"}}>No data yet</div>}
                  </div>
                </div>
                <div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0}}>
                  <div style={{display:"flex",alignItems:"baseline",gap:6,marginBottom:8}}>
                    <span style={{fontSize:"clamp(20px,1.8vw,26px)",fontWeight:800,color:activeColor,lineHeight:1}}>{chartTab==="cert"?certTotal:resTotal}</span>
                    <span style={{fontSize:11,color:"#9aabb8"}}>total this year</span>
                  </div>
                  <div style={{flex:1,minHeight:0}}>
                    <LineChart data={chartTab==="cert"?certData:resData} color={activeColor} gradId={chartTab==="cert"?"gradCert":"gradRes"}/>
                  </div>
                </div>
              </div>
            </div>

            {/* Pending Table — fixed compact */}
            <div style={{...s.card,flexShrink:0,display:"flex",flexDirection:"column",height:"clamp(200px,28vh,280px)"}}>
              <div style={s.cardHdr}>
                <div style={s.tabPill}>
                  <button style={{...s.tabBtn,...(pendingTab==="cert"?{...s.tabActive,color:"#1e3a5f"}:{})}} onClick={()=>setPendingTab("cert")}>
                    Pending Requests <span style={{marginLeft:4,fontSize:10,fontWeight:700,padding:"1px 6px",borderRadius:20,backgroundColor:pendingTab==="cert"?"#dce8f0":"#eef2f7",color:pendingTab==="cert"?"#1e3a5f":"#8a9ab0"}}>{pendingCerts.length}</span>
                  </button>
                  <button style={{...s.tabBtn,...(pendingTab==="res"?{...s.tabActive,color:"#0f766e"}:{})}} onClick={()=>setPendingTab("res")}>
                    Pending Reservations <span style={{marginLeft:4,fontSize:10,fontWeight:700,padding:"1px 6px",borderRadius:20,backgroundColor:pendingTab==="res"?"#ccfbf1":"#eef2f7",color:pendingTab==="res"?"#0f766e":"#8a9ab0"}}>{pendingRes.length}</span>
                  </button>
                </div>
                <button style={s.viewAllBtn} className="view-all-btn">View all <ArrowIcon/></button>
              </div>
              <div style={{overflowY:"auto",flex:1}}>
                <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 3px"}}>
                  <thead><tr>{["Ref No.","Resident","Type","Submitted","Status","Action"].map(h=>(
                    <th key={h} style={s.th}>{h}</th>
                  ))}</tr></thead>
                  <tbody>
                    {(pendingTab==="cert"?pendingCerts:pendingRes).map(p=>{
                      const ss=STATUS_STYLE[p.status]||{bg:"#f1f5f9",color:"#64748b"};
                      const accent=pendingTab==="cert"?"#1e3a5f":"#0f766e";
                      return (
                        <tr key={p.id} style={{backgroundColor:"#f8fafc",transition:"background 0.15s"}} className="table-row">
                          <td style={{...s.td,fontFamily:"monospace",color:accent,fontWeight:700}}>{(p.id||"").slice(0,8)}…</td>
                          <td style={s.td}><div style={{display:"flex",alignItems:"center",gap:6}}>
                            <div style={{width:26,height:26,borderRadius:"50%",backgroundColor:accent+"18",color:accent,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,flexShrink:0}}>{(p.residentName||p.submittedBy||"?")[0]}</div>
                            <span style={{fontWeight:600,whiteSpace:"nowrap",fontSize:12}}>{p.residentName||p.submittedBy||"—"}</span>
                          </div></td>
                          <td style={s.td}><div style={{display:"flex",alignItems:"center",gap:5}}>
                            <span style={{width:6,height:6,borderRadius:"50%",backgroundColor:accent,display:"inline-block",flexShrink:0}}/>
                            <span style={{fontSize:12,color:"#4a5a6a"}}>{p.type||p.facility||"—"}</span>
                          </div></td>
                          <td style={{...s.td,color:"#9aabb8",fontSize:12}}>{(()=>{const ts=p.submittedAt||p.createdAt;if(!ts)return"—";const d=ts.toDate?ts.toDate():new Date(ts);return d.toLocaleDateString("en-US",{month:"short",day:"numeric"});})()}</td>
                          <td style={s.td}><span style={{fontSize:11,fontWeight:700,padding:"3px 8px",borderRadius:20,backgroundColor:ss.bg,color:ss.color,whiteSpace:"nowrap"}}>{p.status}</span></td>
                          <td style={s.td}><div style={{display:"flex",gap:5}}>
                            <button style={s.approveBtn} className="approve-btn">✓ Approve</button>
                            <button style={s.rejectBtn}  className="reject-btn">✕</button>
                          </div></td>
                        </tr>
                      );
                    })}
                    {(pendingTab==="cert"?pendingCerts:pendingRes).length===0&&(
                      <tr><td colSpan={6} style={{textAlign:"center",padding:"28px 0",color:"#b0bec8",fontSize:13}}>No pending items</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right col */}
          <div style={s.rightCol}>
            <div style={{...s.card,flex:1,display:"flex",flexDirection:"column",minHeight:0,overflow:"hidden"}}>
              <div style={s.cardHdr}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={{width:28,height:28,borderRadius:8,backgroundColor:"#dce8f0",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center"}}><MegaphoneIcon/></div>
                  <span style={s.cardTitle}>Announcements</span>
                </div>
                <button style={s.newBtn} className="new-btn" onClick={openNew}><PlusIcon/> Post</button>
              </div>
              <div style={{flex:1,overflowY:"auto",display:"flex",flexDirection:"column",gap:6}} className="feed-scroll">
                {annoList.length===0&&<div style={{textAlign:"center",padding:"28px 12px",color:"#b0bec8"}}><div style={{fontSize:26,marginBottom:5}}>📢</div><div style={{fontSize:13,fontWeight:600}}>No announcements yet</div></div>}
                {annoList.map((a,i)=>{
                  const ts=a.createdAt;const dateStr=ts?(ts.toDate?ts.toDate():new Date(ts)).toLocaleDateString("en-US",{month:"short",day:"numeric"}):"";
                  return (
                    <div key={a.id||i} style={s.annoCard} className="anno-card">
                      <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:4,flexWrap:"wrap"}}>
                        <span style={{fontSize:10,fontWeight:700,padding:"2px 7px",borderRadius:20,backgroundColor:"#1e3a5f22",color:"#1e3a5f"}}>{a.category||"General"}</span>
                        <span style={{marginLeft:"auto",fontSize:10,color:"#b0bec8"}}>{dateStr}</span>
                      </div>
                      <div style={{fontSize:12,fontWeight:700,color:"#0f172a",lineHeight:1.35,marginBottom:a.body?4:0}}>{a.title}</div>
                      {a.body&&<div style={{fontSize:11,color:"#6a7a8a",lineHeight:1.5,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{a.body}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={s.card}>
              <div style={{...s.cardTitle,marginBottom:10}}>Today's Snapshot</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {[
                  {label:"New Requests",    val:snapshot.newRequests,    accent:"#1e3a5f",bg:"#eef3f9"},
                  {label:"New Reservations",val:snapshot.newReservations,accent:"#0f766e",bg:"#f0fdf9"},
                  {label:"Approved",        val:snapshot.approved,       accent:"#059669",bg:"#ecfdf5"},
                  {label:"For Pickup",      val:snapshot.forPickup,      accent:"#b45309",bg:"#fffbeb"},
                ].map(x=>(
                  <div key={x.label} style={{borderRadius:10,padding:"10px",textAlign:"center",backgroundColor:x.bg}}>
                    <div style={{fontSize:"clamp(18px,1.6vw,22px)",fontWeight:800,color:x.accent,lineHeight:1,marginBottom:3}}>{x.val}</div>
                    <div style={{fontSize:10,color:"#7a8a9a",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.04em",lineHeight:1.3}}>{x.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {annoModal&&<AnnouncementModal initial={annoModal==="new"?null:annoModal} onSave={saveAnno} onClose={closeModal}/>}
    </div>
  );
}

/* ── Shared NotifPanel ── */
function NotifPanel({notifications,unreadCount,onMarkAll}){
  return(
    <div style={{position:"absolute",top:"calc(100% + 8px)",right:0,width:306,maxHeight:360,overflowY:"auto",backgroundColor:"#fff",borderRadius:14,boxShadow:"0 8px 30px rgba(15,25,40,0.16)",zIndex:999,border:"1px solid #e8eff5"}}>
      <div style={{padding:"12px 16px 10px",borderBottom:"1px solid #eef3f7",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Notifications</span>
        {unreadCount>0&&<span style={{fontSize:12,color:"#1e3a5f",fontWeight:600,cursor:"pointer"}} onClick={onMarkAll}>Mark all read</span>}
      </div>
      {notifications.length===0
        ?<div style={{padding:"28px 16px",textAlign:"center",color:"#9aabb8",fontSize:13}}>No notifications yet</div>
        :notifications.slice(0,20).map(n=>(
          <div key={n.id} style={{padding:"11px 16px",borderBottom:"1px solid #f5f7fa",backgroundColor:n.read?"#fff":"#f0f6ff"}}>
            <div style={{fontWeight:n.read?500:700,fontSize:13,color:"#0f172a",marginBottom:2}}>{n.title}</div>
            <div style={{fontSize:12,color:"#6a7a8a",lineHeight:1.5}}>{n.message}</div>
            <div style={{fontSize:11,color:"#b0bec8",marginTop:3}}>{n.createdAt?.toDate?.()?.toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})||""}</div>
          </div>
        ))
      }
    </div>
  );
}

/* ── Shared styles ── */
const s={
  page:    {display:"flex",height:"100vh",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#f0f4f8",overflow:"hidden"},
  main:    {flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0},
  header:  {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 32px 10px",flexShrink:0},
  badge:   {fontSize:10,fontWeight:700,color:"#1e3a5f",backgroundColor:"#dce8f0",padding:"2px 10px",borderRadius:20,display:"inline-block",marginBottom:4,letterSpacing:"0.05em",textTransform:"uppercase"},
  headerTitle:{fontSize:"clamp(22px,2vw,30px)",fontWeight:800,color:"#0f172a",margin:"0 0 3px",letterSpacing:"-0.5px"},
  headerSub:{fontSize:"clamp(12px,0.9vw,14px)",color:"#7a8a9a",margin:0},
  headerRight:{display:"flex",alignItems:"center",gap:10,flexShrink:0},
  addBtn:  {display:"flex",alignItems:"center",gap:6,padding:"9px 18px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap",height:38},
  iconBtn: {width:38,height:38,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#4a5a6a",position:"relative",transition:"all 0.2s"},
  notifDot:{position:"absolute",top:1,right:1,width:16,height:16,borderRadius:"50%",backgroundColor:"#dc2626",color:"#fff",fontSize:9,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"},
  avatar:  {width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  statsRow:{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,padding:"0 32px 12px",flexShrink:0},
  statCard:{borderRadius:16,padding:"16px 18px",display:"flex",flexDirection:"column",gap:4,animation:"fadeUp 0.35s ease both"},
  body:    {display:"flex",gap:14,padding:"0 32px 20px",flex:1,minHeight:0,overflow:"hidden"},
  leftCol: {flex:1,display:"flex",flexDirection:"column",gap:12,minWidth:0,minHeight:0},
  rightCol:{width:"clamp(240px,22vw,290px)",flexShrink:0,display:"flex",flexDirection:"column",gap:12,minHeight:0},
  card:    {backgroundColor:"#fff",borderRadius:16,padding:"16px 18px",boxShadow:"0 1px 6px rgba(30,58,95,0.07)",flexShrink:0},
  cardHdr: {display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexShrink:0},
  cardTitle:{fontSize:15,fontWeight:700,color:"#0f172a",margin:0},
  tabPill: {display:"flex",backgroundColor:"#f0f4f8",borderRadius:10,padding:3,gap:2},
  tabBtn:  {padding:"5px 11px",border:"none",borderRadius:8,fontSize:11,fontWeight:600,color:"#7a8a9a",backgroundColor:"transparent",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap",display:"flex",alignItems:"center"},
  tabActive:{backgroundColor:"#fff",color:"#1e3a5f",boxShadow:"0 1px 4px rgba(0,0,0,0.09)"},
  viewAllBtn:{display:"flex",alignItems:"center",gap:4,background:"none",border:"none",fontSize:12,color:"#1e3a5f",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",fontWeight:600,whiteSpace:"nowrap"},
  th:      {fontSize:10,fontWeight:700,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.08em",padding:"0 10px 8px",textAlign:"left",whiteSpace:"nowrap"},
  td:      {fontSize:12,color:"#2a3a4a",padding:"7px 10px",verticalAlign:"middle"},
  approveBtn:{padding:"4px 9px",backgroundColor:"#d1fae5",color:"#065f46",border:"none",borderRadius:7,fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",whiteSpace:"nowrap"},
  rejectBtn: {padding:"4px 7px",backgroundColor:"#fee2e2",color:"#dc2626",border:"none",borderRadius:7,fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  annoCard:{backgroundColor:"#f5f8fb",borderRadius:10,padding:"10px 11px",transition:"background 0.2s",flexShrink:0},
  newBtn:  {display:"flex",alignItems:"center",gap:4,padding:"6px 12px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
  .stat-anim{animation:fadeUp 0.35s ease both;}
  .add-btn:hover    {background:#16304f!important;box-shadow:0 4px 14px rgba(30,58,95,0.28)!important;}
  .icon-btn:hover   {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .new-btn:hover    {background:#16304f!important;}
  .table-row:hover  {background:#eef3f8!important;}
  .approve-btn:hover{background:#a7f3d0!important;}
  .reject-btn:hover {background:#fecaca!important;}
  .anno-card:hover  {background:#eaf1f8!important;}
  .view-all-btn:hover{color:#16304f!important;}
  .chart-dot{transition:r 0.15s;}
  .feed-scroll::-webkit-scrollbar{width:4px;}
  .feed-scroll::-webkit-scrollbar-thumb{background:#c8d8e4;border-radius:4px;}
  table tr td:first-child{border-radius:10px 0 0 10px;}
  table tr td:last-child {border-radius:0 10px 10px 0;}
  .modal-save-btn:hover{background:#16304f!important;}
  .img-upload-box:hover{border-color:#1e3a5f!important;background:#f0f6fb;}
  *{box-sizing:border-box;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
`;