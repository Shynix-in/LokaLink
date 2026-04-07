import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, doc, updateDoc, addDoc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon   = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const CloseIcon  = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const ShieldIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>);
const CheckIcon  = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>);
const SearchIcon = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>);
const ArrowIcon  = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>);

const formatDate = ts => {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"});
};

const STATUS_STYLE = {
  pending:  {bg:"#fef3c7",color:"#92400e",label:"Pending"},
  approved: {bg:"#d1fae5",color:"#065f46",label:"Verified"},
  rejected: {bg:"#fee2e2",color:"#991b1b",label:"Rejected"},
};

const STAT_CONFIG = [
  {key:"pending",  label:"Pending",  icon:"⏳"},
  {key:"approved", label:"Verified", icon:"✅"},
  {key:"rejected", label:"Rejected", icon:"❌"},
  {key:"all",      label:"All",      icon:"🛡️"},
];

export default function StaffVerification({ onNavigate, user = {}, navMode: navModeProp }) {
  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "ST";
  const navMode  = navModeProp||(user.role==="superadmin"?"superadmin":user.role==="admin"?"admin":"staff");

  const [requests,   setRequests]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [selected,   setSelected]   = useState(null);
  const [rejectNote, setRejectNote] = useState("");
  const [updating,   setUpdating]   = useState(false);
  const [filterTab,  setFilterTab]  = useState("pending");
  const [search,     setSearch]     = useState("");
  const [imgPreview, setImgPreview] = useState(null);
  const [notifications,  setNotifications]  = useState([]);
  const [showNotifs,     setShowNotifs]      = useState(false);
  const [seenBroadcasts, setSeenBroadcasts] = useState(()=>{
    try{return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]"));}catch{return new Set();}
  });

  useEffect(()=>{
    if(!user?.uid)return;
    const u1=onSnapshot(query(collection(db,"notifications"),where("userId","==",user.uid)),snap=>setNotifications(prev=>[...snap.docs.map(d=>({id:d.id,...d.data()})),...prev.filter(n=>n._isBroadcast)].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0))),()=>{});
    const u2=onSnapshot(query(collection(db,"notifications"),where("userId","==","broadcast")),snap=>setNotifications(prev=>[...prev.filter(n=>!n._isBroadcast),...snap.docs.map(d=>({id:d.id,...d.data(),_isBroadcast:true}))].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0))),()=>{});
    return()=>{u1();u2();};
  },[user?.uid]);

  const unreadCount=notifications.filter(n=>n._isBroadcast?!seenBroadcasts.has(n.id):!n.read).length;
  const markAllRead=()=>{
    notifications.filter(n=>!n.read&&!n._isBroadcast).forEach(n=>updateDoc(doc(db,"notifications",n.id),{read:true}).catch(()=>{}));
    setSeenBroadcasts(new Set(notifications.filter(n=>n._isBroadcast).map(n=>n.id)));
  };

  useEffect(()=>{
    const unsub=onSnapshot(collection(db,"verificationRequests"),snap=>{
      setRequests(snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.submittedAt?.toDate?.()?.getTime()||0)-(a.submittedAt?.toDate?.()?.getTime()||0)));
      setLoading(false);
    },()=>setLoading(false));
    return()=>unsub();
  },[]);

  const counts = {
    pending:  requests.filter(r=>r.status==="pending").length,
    approved: requests.filter(r=>r.status==="approved").length,
    rejected: requests.filter(r=>r.status==="rejected").length,
    all:      requests.length,
  };

  const filtered = requests.filter(r=>{
    const matchTab = filterTab==="all"||r.status===filterTab;
    const q = search.toLowerCase();
    return matchTab&&(!q||`${r.firstName} ${r.lastName}`.toLowerCase().includes(q)||(r.email||"").toLowerCase().includes(q));
  });

  const sendEmail=async(toEmail,toName,subject,message)=>{
    try{await fetch("https://api.emailjs.com/api/v1.0/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({service_id:"YOUR_SERVICE_ID",template_id:"YOUR_NOTIF_TEMPLATE_ID",user_id:"YOUR_PUBLIC_KEY",template_params:{email:toEmail,to_name:toName,subject,message}})});}catch(e){console.warn(e);}
  };

  const handleApprove=async()=>{
    if(!selected)return;setUpdating(true);
    try{
      await updateDoc(doc(db,"verificationRequests",selected.id),{status:"approved",reviewedBy:`${user.firstName||""} ${user.lastName||""}`.trim(),reviewedAt:serverTimestamp(),rejectionNote:""});
      if(selected.userId){
        await updateDoc(doc(db,"users",selected.userId),{verified:true,verificationStatus:"approved"});
        await addDoc(collection(db,"notifications"),{userId:selected.userId,title:"✅ Account Verified!",message:"Your account has been verified by barangay staff. You can now access all services.",type:"success",read:false,createdAt:serverTimestamp()});
        await sendEmail(selected.email,`${selected.firstName} ${selected.lastName}`.trim(),"Your LokaLink Account is Now Verified ✅",`Hi ${selected.firstName},\n\nGreat news! Your account has been verified. You now have full access to all barangay services.\n\n— LokaLink Barangay Team`);
      }
      setSelected(null);
    }catch(e){console.error(e);}
    setUpdating(false);
  };

  const handleReject=async()=>{
    if(!selected||!rejectNote.trim())return;setUpdating(true);
    try{
      await updateDoc(doc(db,"verificationRequests",selected.id),{status:"rejected",rejectionNote:rejectNote.trim(),reviewedBy:`${user.firstName||""} ${user.lastName||""}`.trim(),reviewedAt:serverTimestamp()});
      if(selected.userId){
        await updateDoc(doc(db,"users",selected.userId),{verified:false,verificationStatus:"rejected"});
        await addDoc(collection(db,"notifications"),{userId:selected.userId,title:"❌ Verification Rejected",message:`Your ID verification was rejected. Reason: ${rejectNote.trim()}. Please resubmit with valid documents.`,type:"error",read:false,createdAt:serverTimestamp()});
        await sendEmail(selected.email,`${selected.firstName} ${selected.lastName}`.trim(),"LokaLink Account Verification Update ❌",`Hi ${selected.firstName},\n\nYour verification was not approved.\n\nReason: "${rejectNote.trim()}"\n\nPlease resubmit with a valid government-issued ID.\n\n— LokaLink Barangay Team`);
      }
      setSelected(null);setRejectNote("");
    }catch(e){console.error(e);}
    setUpdating(false);
  };

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar navMode={navMode} onNavigate={onNavigate} activePage="verification"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Resident Verification</h1>
            <p style={s.headerSub}>Review and approve resident ID verification requests</p>
          </div>
          <div style={s.headerRight}>
            <div style={{position:"relative"}} onClick={e=>e.stopPropagation()}>
              <button style={s.iconBtn} className="icon-btn" onClick={()=>{setShowNotifs(p=>!p);if(!showNotifs)markAllRead();}}>
                <BellIcon/>{unreadCount>0&&<span style={s.notifDot}>{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {showNotifs&&(
                <div style={s.notifPanel}>
                  <div style={s.notifHdr}><span style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Notifications</span>{unreadCount>0&&<span style={{fontSize:12,color:"#1e3a5f",fontWeight:600,cursor:"pointer"}} onClick={markAllRead}>Mark all read</span>}</div>
                  {notifications.length===0?<div style={{padding:"28px 16px",textAlign:"center",color:"#9aabb8",fontSize:13}}>No notifications yet</div>
                    :notifications.slice(0,20).map(n=>(<div key={n.id} style={{padding:"11px 16px",borderBottom:"1px solid #f5f7fa",backgroundColor:n.read?"#fff":"#f0f6ff"}}>
                      <div style={{fontWeight:n.read?500:700,fontSize:13,color:"#0f172a",marginBottom:2}}>{n.title}</div>
                      <div style={{fontSize:12,color:"#6a7a8a",lineHeight:1.5}}>{n.message}</div>
                      <div style={{fontSize:11,color:"#b0bec8",marginTop:3}}>{n.createdAt?.toDate?.()?.toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})||""}</div>
                    </div>))}
                </div>
              )}
            </div>
            <div style={s.avatar}>{initials}</div>
          </div>
        </div>

        {/* Clickable stat cards — these ARE the filters */}
        <div style={s.statGrid}>
          {STAT_CONFIG.map((st,idx)=>{
            const count = counts[st.key]??0;
            const isActive = filterTab===st.key;
            return (
              <button key={st.key} className="stat-card"
                style={{...s.statCard,
                  backgroundColor: isActive ? "#1e3a5f" : "#fff",
                  border: isActive ? "2px solid #1e3a5f" : "1.5px solid #e8eff5",
                  boxShadow: isActive ? "0 6px 20px #1e3a5f28" : "0 1px 4px rgba(0,0,0,0.05)",
                  transform: isActive ? "translateY(-2px)" : "translateY(0)",
                  animationDelay:`${idx*50}ms`,
                }}
                onClick={()=>setFilterTab(st.key)}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{width:36,height:36,borderRadius:10,fontSize:17,
                    backgroundColor: isActive?"rgba(255,255,255,0.18)":"#eef3f9",
                    display:"flex",alignItems:"center",justifyContent:"center"}}>
                    {st.icon}
                  </div>
                  <div style={{fontSize:"clamp(26px,2.2vw,34px)",fontWeight:800,lineHeight:1,
                    color: isActive?"#fff":"#1e3a5f"}}>
                    {count}
                  </div>
                </div>
                <div style={{fontSize:12,fontWeight:700,marginTop:10,textAlign:"left",
                  textTransform:"uppercase",letterSpacing:"0.05em",
                  color: isActive?"rgba(255,255,255,0.9)":"#6a7a8a"}}>
                  {st.label}
                </div>
                {isActive&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:24,height:3,borderRadius:"3px 3px 0 0",backgroundColor:"rgba(255,255,255,0.45)"}}/>}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div style={{padding:"0 32px 12px",flexShrink:0}}>
          <div style={s.searchBox}>
            <SearchIcon/>
            <input style={s.searchInput} className="search-input"
              placeholder="Search by name or email…"
              value={search} onChange={e=>setSearch(e.target.value)}/>
            {search&&<button style={{background:"none",border:"none",cursor:"pointer",color:"#9aabb8",padding:0,display:"flex"}} onClick={()=>setSearch("")}><CloseIcon/></button>}
          </div>
        </div>

        {/* List label */}
        <div style={{padding:"0 32px 8px",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <span style={{fontSize:14,fontWeight:700,color:"#0f172a"}}>
            {STAT_CONFIG.find(s=>s.key===filterTab)?.label||"All"} Requests
          </span>
          <span style={{fontSize:12,color:"#9aabb8",fontWeight:500}}>{filtered.length} result{filtered.length!==1?"s":""}</span>
        </div>

        {/* Table */}
        <div style={s.tableWrap}>
          {loading?(
            <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
          ):filtered.length===0?(
            <div style={s.empty}>
              <div style={{fontSize:46,marginBottom:12}}>🛡️</div>
              <div style={s.emptyTitle}>{filterTab==="pending"?"No pending requests":"No requests found"}</div>
              <div style={s.emptySub}>{filterTab==="pending"?"Residents will appear here when they submit their ID for verification":"Try adjusting your search or filter"}</div>
            </div>
          ):(
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 3px",padding:"8px 6px"}}>
              <thead>
                <tr>{["Resident","Email","Submitted","Status","ID Photos",""].map(h=>(
                  <th key={h} style={s.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {filtered.map((req,idx)=>{
                  const st=STATUS_STYLE[req.status]||STATUS_STYLE.pending;
                  return (
                    <tr key={req.id} className="req-row"
                      style={{animationDelay:`${idx*25}ms`}}
                      onClick={()=>{setSelected(req);setRejectNote("");}}>
                      <td style={s.td}>
                        <div style={{display:"flex",alignItems:"center",gap:10}}>
                          <div style={{width:34,height:34,borderRadius:"50%",backgroundColor:"#1e3a5f18",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13,flexShrink:0}}>
                            {(req.firstName||"?")[0]}{(req.lastName||"")[0]}
                          </div>
                          <div style={{fontWeight:700,fontSize:13,color:"#0f172a"}}>{req.firstName} {req.lastName}</div>
                        </div>
                      </td>
                      <td style={{...s.td,fontSize:12,color:"#6a7a8a"}}>{req.email||"—"}</td>
                      <td style={{...s.td,fontSize:12,color:"#9aabb8",whiteSpace:"nowrap"}}>{formatDate(req.submittedAt)}</td>
                      <td style={s.td}><span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:st.bg,color:st.color,whiteSpace:"nowrap"}}>{st.label}</span></td>
                      <td style={s.td}>
                        <div style={{display:"flex",gap:5}}>
                          {[req.frontId,req.backId,req.selfieId].filter(Boolean).map((src,i)=>(
                            <img key={i} src={src} alt={["Front","Back","Selfie"][i]}
                              style={{width:36,height:36,objectFit:"cover",borderRadius:7,border:"1.5px solid #e2eaf0",cursor:"zoom-in"}}
                              onClick={e=>{e.stopPropagation();setImgPreview(src);}}/>
                          ))}
                        </div>
                      </td>
                      <td style={s.td}><span style={{color:"#b0bec8",display:"flex",alignItems:"center"}}><ArrowIcon/></span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Review Modal */}
      {selected&&(
        <div style={s.overlay} onClick={()=>{setSelected(null);setRejectNote("");}}>
          <div style={{...s.modal,maxWidth:660}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>ID Verification Review</div>
                <div style={{fontSize:13,color:"#8a9ab0",marginTop:2}}>{selected.firstName} {selected.lastName} · {selected.email}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>{setSelected(null);setRejectNote("");}}><CloseIcon/></button>
            </div>
            <div style={s.modalBody}>
              {(()=>{const st=STATUS_STYLE[selected.status]||STATUS_STYLE.pending;return(
                <div style={{backgroundColor:st.bg,borderRadius:12,padding:"10px 16px",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                  <ShieldIcon/>
                  <span style={{fontSize:12,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:st.color+"22",color:st.color}}>{st.label}</span>
                  <span style={{fontSize:13,color:st.color,fontWeight:500}}>
                    {selected.status==="approved"&&`Verified by ${selected.reviewedBy||"Staff"} · ${formatDate(selected.reviewedAt)}`}
                    {selected.status==="rejected"&&`Rejected: ${selected.rejectionNote}`}
                    {selected.status==="pending"&&`Awaiting review · Submitted ${formatDate(selected.submittedAt)}`}
                  </span>
                </div>
              );})()}

              {/* ID Photos */}
              <div>
                <div style={{fontSize:11,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:12}}>Submitted ID Photos</div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12}}>
                  {[{key:"frontId",label:"Front of ID"},{key:"backId",label:"Back of ID"},{key:"selfieId",label:"Selfie with ID"}].map(({key,label})=>(
                    <div key={key}>
                      <div style={{fontSize:11,fontWeight:600,color:"#9aabb8",marginBottom:6,textAlign:"center"}}>{label}</div>
                      {selected[key]?(
                        <img src={selected[key]} alt={label}
                          style={{width:"100%",height:150,objectFit:"cover",borderRadius:12,border:"1.5px solid #e2eaf0",cursor:"zoom-in",display:"block"}}
                          onClick={()=>setImgPreview(selected[key])}/>
                      ):(
                        <div style={{width:"100%",height:150,borderRadius:12,border:"1.5px dashed #e2eaf0",display:"flex",alignItems:"center",justifyContent:"center",color:"#b0bec8",fontSize:12}}>No photo</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Resident info */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {[
                  ["Full Name",  `${selected.firstName||""} ${selected.lastName||""}`.trim()],
                  ["Email",      selected.email],
                  ["Submitted",  formatDate(selected.submittedAt)],
                  ["User ID",    selected.userId],
                ].map(([label,val])=>val&&(
                  <div key={label} style={{backgroundColor:"#f8fafc",borderRadius:10,padding:"10px 13px"}}>
                    <div style={{fontSize:10,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3}}>{label}</div>
                    <div style={{fontSize:13,fontWeight:500,color:"#0f172a",wordBreak:"break-all"}}>{val}</div>
                  </div>
                ))}
              </div>

              {selected.status==="pending"&&(
                <div style={{borderTop:"1px solid #f0f4f8",paddingTop:14}}>
                  <div style={{fontSize:10,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}>
                    Rejection Reason <span style={{color:"#dc2626"}}>(required if rejecting)</span>
                  </div>
                  <textarea style={{width:"100%",padding:"10px 13px",border:"1.5px solid #e2e8f0",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",outline:"none",resize:"vertical",minHeight:76,boxSizing:"border-box",backgroundColor:"#f8fafc",color:"#0f172a"}}
                    className="modal-input"
                    placeholder="e.g. ID is blurry, expired, or doesn't match profile information…"
                    value={rejectNote} onChange={e=>setRejectNote(e.target.value)}/>
                </div>
              )}
            </div>

            {selected.status==="pending"&&(
              <div style={s.modalFooter}>
                <button style={{...s.approveBtn,opacity:updating?0.6:1}} disabled={updating} onClick={handleApprove}>
                  <CheckIcon/> {updating?"Approving…":"Approve & Verify"}
                </button>
                <button style={{...s.rejectBtn,opacity:(updating||!rejectNote.trim())?0.45:1}} disabled={updating||!rejectNote.trim()} onClick={handleReject}>
                  <CloseIcon/> {updating?"Rejecting…":"Reject"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen image preview */}
      {imgPreview&&(
        <div style={{position:"fixed",inset:0,backgroundColor:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,cursor:"zoom-out",padding:20}} onClick={()=>setImgPreview(null)}>
          <img src={imgPreview} alt="ID preview" style={{maxWidth:"90vw",maxHeight:"90vh",objectFit:"contain",borderRadius:14,boxShadow:"0 8px 40px rgba(0,0,0,0.5)"}}/>
          <button style={{position:"absolute",top:20,right:20,width:42,height:42,borderRadius:"50%",backgroundColor:"rgba(255,255,255,0.15)",border:"none",color:"#fff",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}} onClick={()=>setImgPreview(null)}><CloseIcon/></button>
        </div>
      )}
    </div>
  );
}

const s = {
  page:        {display:"flex",height:"100vh",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#f0f4f8",overflow:"hidden"},
  main:        {flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0},

  header:      {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 32px 10px",flexShrink:0},
  headerTitle: {fontSize:"clamp(22px,2vw,30px)",fontWeight:800,color:"#0f172a",margin:"0 0 3px",letterSpacing:"-0.5px"},
  headerSub:   {fontSize:"clamp(12px,0.9vw,14px)",color:"#7a8a9a",margin:0},
  headerRight: {display:"flex",alignItems:"center",gap:10,flexShrink:0},
  iconBtn:     {width:38,height:38,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#4a5a6a",position:"relative",transition:"all 0.2s"},
  notifDot:    {position:"absolute",top:1,right:1,width:16,height:16,borderRadius:"50%",backgroundColor:"#dc2626",color:"#fff",fontSize:9,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"},
  avatar:      {width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  notifPanel:  {position:"absolute",top:"calc(100% + 8px)",right:0,width:306,maxHeight:360,overflowY:"auto",backgroundColor:"#fff",borderRadius:14,boxShadow:"0 8px 30px rgba(15,25,40,0.16)",zIndex:999,border:"1px solid #e8eff5"},
  notifHdr:    {padding:"12px 16px 10px",borderBottom:"1px solid #eef3f7",display:"flex",justifyContent:"space-between",alignItems:"center"},

  breadcrumb:  {display:"flex",alignItems:"center",gap:5,padding:"0 32px 10px",flexShrink:0},
  breadLink:   {fontSize:13,color:"#1e3a5f",fontWeight:500,cursor:"pointer"},
  breadSep:    {fontSize:13,color:"#b0bec8"},
  breadCur:    {fontSize:13,color:"#8a9ab0"},

  statGrid:    {display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,padding:"0 32px 14px",flexShrink:0},
  statCard:    {position:"relative",borderRadius:16,padding:"16px 18px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"left",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",overflow:"hidden",display:"flex",flexDirection:"column",animation:"fadeUp 0.35s ease both"},

  searchBox:   {display:"flex",alignItems:"center",gap:10,backgroundColor:"#fff",borderRadius:12,padding:"10px 16px",border:"1.5px solid #e2eaf0"},
  searchInput: {flex:1,border:"none",outline:"none",fontSize:13,color:"#0f172a",backgroundColor:"transparent",fontFamily:"'DM Sans',sans-serif",minWidth:0},

  tableWrap:   {flex:1,overflowY:"auto",margin:"0 32px 20px",backgroundColor:"#fff",borderRadius:16,boxShadow:"0 1px 6px rgba(30,58,95,0.06)",border:"1px solid #e8eff5"},
  th:          {fontSize:10,fontWeight:700,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.08em",padding:"13px 14px 11px",textAlign:"left",whiteSpace:"nowrap",backgroundColor:"#f8fafc",borderBottom:"1px solid #f0f4f8"},
  td:          {padding:"12px 14px",borderBottom:"1px solid #f5f7fa",verticalAlign:"middle",backgroundColor:"#fff"},
  empty:       {display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"60px 20px",textAlign:"center"},
  emptyTitle:  {fontSize:"clamp(15px,1.2vw,18px)",fontWeight:700,color:"#3a4a5a",marginBottom:6},
  emptySub:    {fontSize:"clamp(12px,0.9vw,14px)",color:"#8a9ab0",maxWidth:400,lineHeight:1.6},

  overlay:     {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  modal:       {backgroundColor:"#fff",borderRadius:22,width:"100%",maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  modalHdr:    {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  modalTitle:  {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#0f172a",marginBottom:2},
  closeBtn:    {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s",flexShrink:0},
  modalBody:   {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:14,flex:1},
  modalFooter: {display:"flex",gap:10,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0},
  approveBtn:  {display:"flex",alignItems:"center",gap:6,padding:"10px 24px",backgroundColor:"#059669",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",flex:1,justifyContent:"center"},
  rejectBtn:   {display:"flex",alignItems:"center",gap:6,padding:"10px 24px",backgroundColor:"#dc2626",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",flex:1,justifyContent:"center"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  .icon-btn:hover  {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .stat-card:hover {transform:translateY(-3px)!important;}
  .search-input::placeholder{color:#b0bec8;}
  .req-row{cursor:pointer;animation:fadeUp 0.25s ease both;}
  .req-row td{transition:background 0.15s;}
  .req-row:hover td{background:#f5f8fc!important;}
  .modal-input:focus{border-color:#1e3a5f!important;background:#fff!important;}
  table tr th:first-child{border-radius:10px 0 0 0;}
  table tr th:last-child {border-radius:0 10px 0 0;}
  table tr td:first-child{border-radius:10px 0 0 10px;}
  table tr td:last-child {border-radius:0 10px 10px 0;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;