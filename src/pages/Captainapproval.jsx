import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, doc, updateDoc, addDoc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const CloseIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const CheckIcon = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>);
const FileIcon  = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>);
const CalIcon   = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>);

const formatDate = ts => {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric", hour:"2-digit", minute:"2-digit" });
};

const STATUS_STYLE = {
  "For Review": { bg:"#e0f2fe", color:"#0369a1" },
  Approved:     { bg:"#d1fae5", color:"#065f46" },
  Rejected:     { bg:"#fee2e2", color:"#991b1b" },
  Pending:      { bg:"#fef3c7", color:"#92400e" },
  "For Pickup": { bg:"#d1fae5", color:"#065f46" },
};

const FILTER_CARDS = [
  { key:"all",        label:"All",        icon:"📋" },
  { key:"For Review", label:"For Review", icon:"⏳" },
  { key:"Approved",   label:"Approved",   icon:"✅" },
  { key:"Rejected",   label:"Rejected",   icon:"❌" },
];

export default function CaptainApproval({ onNavigate, user = {} }) {
  const initials = user.firstName && user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "BC";

  const [tab,          setTab]      = useState("requests");
  const [filterStatus, setFilter]   = useState("For Review");
  const [search,       setSearch]   = useState("");
  const [requests,     setRequests] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [selected,     setSelected] = useState(null);
  const [rejectNote,   setRejectNote] = useState("");
  const [updating,     setUpdating] = useState({});
  const [loading,      setLoading]  = useState(true);
  const [notifications,  setNotifications]  = useState([]);
  const [showNotifs,     setShowNotifs]      = useState(false);
  const [seenBroadcasts, setSeenBroadcasts] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]")); } catch { return new Set(); }
  });

  useEffect(() => {
    if (!user?.uid) return;
    const u1 = onSnapshot(query(collection(db,"notifications"),where("userId","==",user.uid)),
      snap => setNotifications(prev => [...snap.docs.map(d=>({id:d.id,...d.data()})),...prev.filter(n=>n._isBroadcast)].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0))),()=>{});
    const u2 = onSnapshot(query(collection(db,"notifications"),where("userId","==","broadcast")),
      snap => setNotifications(prev => [...prev.filter(n=>!n._isBroadcast),...snap.docs.map(d=>({id:d.id,...d.data(),_isBroadcast:true}))].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0))),()=>{});
    return () => { u1(); u2(); };
  }, [user?.uid]);

  const unreadCount = notifications.filter(n => n._isBroadcast ? !seenBroadcasts.has(n.id) : !n.read).length;
  const markAllRead = () => {
    notifications.filter(n=>!n.read&&!n._isBroadcast).forEach(n=>updateDoc(doc(db,"notifications",n.id),{read:true}).catch(()=>{}));
    setSeenBroadcasts(new Set(notifications.filter(n=>n._isBroadcast).map(n=>n.id)));
  };

  useEffect(() => {
    const u1 = onSnapshot(collection(db,"formRequests"),
      snap=>{setRequests(snap.docs.map(d=>({id:d.id,...d.data()})));setLoading(false);},()=>setLoading(false));
    const u2 = onSnapshot(collection(db,"reservations"),
      snap=>setReservations(snap.docs.map(d=>({id:d.id,...d.data()}))),()=>{});
    return () => { u1(); u2(); };
  }, []);

  const updateStatus = async (colName, id, newStatus, note="") => {
    setUpdating(p=>({...p,[id]:true}));
    try {
      const payload = { status:newStatus, reviewedAt:serverTimestamp(), reviewedBy:`${user.firstName||""} ${user.lastName||""}`.trim() };
      if (newStatus==="Rejected"&&note) payload.rejectionNote=note;
      if (newStatus==="Approved")       payload.rejectionNote="";
      await updateDoc(doc(db,colName,id), payload);
      try {
        const srcDoc=[...requests,...reservations].find(r=>r.id===id);
        if (srcDoc?.userId) await addDoc(collection(db,"notifications"),{
          userId:srcDoc.userId,
          title:newStatus==="Approved"?"✅ Request Approved!":"❌ Request Rejected",
          message:newStatus==="Approved"?"The Barangay Captain has approved your request.":(note?`Rejected by Captain. Reason: ${note}`:"Your request was rejected by the Barangay Captain."),
          status:newStatus,read:false,createdAt:serverTimestamp(),
        });
      } catch(_){}
      setSelected(p=>p?({...p,status:newStatus,rejectionNote:note||p.rejectionNote}):null);
    } catch(e){console.error(e);}
    setUpdating(p=>({...p,[id]:false}));
  };

  const items   = tab==="requests" ? requests : reservations;
  const colName = tab==="requests" ? "formRequests" : "reservations";

  const countFor = key => {
    const src = tab==="requests" ? requests : reservations;
    return key==="all" ? src.length : src.filter(r=>r.status===key).length;
  };

  const filtered = items.filter(r => {
    const matchStatus = filterStatus==="all" || r.status===filterStatus;
    const q = search.toLowerCase();
    return matchStatus && (!q || (r.residentName||"").toLowerCase().includes(q) || (r.type||r.facility||"").toLowerCase().includes(q));
  });

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar navMode="admin" onNavigate={onNavigate} activePage="captainapproval"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Captain's Approval</h1>
            <p style={s.headerSub}>Review and approve requests forwarded by staff</p>
          </div>
          <div style={s.headerRight}>
            <div style={{position:"relative"}} onClick={e=>e.stopPropagation()}>
              <button style={s.iconBtn} className="icon-btn" onClick={()=>{setShowNotifs(p=>!p);if(!showNotifs)markAllRead();}}>
                <BellIcon/>
                {unreadCount>0&&<span style={s.notifDot}>{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {showNotifs&&(
                <div style={s.notifPanel}>
                  <div style={s.notifHdr}>
                    <span style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Notifications</span>
                    {unreadCount>0&&<span style={{fontSize:12,color:"#1e3a5f",fontWeight:600,cursor:"pointer"}} onClick={markAllRead}>Mark all read</span>}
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
              )}
            </div>
            <div style={s.avatar}>{initials}</div>
          </div>
        </div>

        {/* Tab switcher */}
        <div style={s.tabRow}>
          {[
            {key:"requests",     label:"Certificate Requests", icon:<FileIcon/>},
            {key:"reservations", label:"Reservations",         icon:<CalIcon/>},
          ].map(t => {
            const pending = (t.key==="requests"?requests:reservations).filter(r=>r.status==="For Review").length;
            return (
              <button key={t.key} style={{...s.tabBtn,...(tab===t.key?s.tabActive:{})}}
                className={tab===t.key?"":"tab-btn"}
                onClick={()=>{setTab(t.key);setFilter("For Review");}}>
                {t.icon} {t.label}
                {pending>0&&<span style={{...s.tabBadge,backgroundColor:tab===t.key?"rgba(255,255,255,0.25)":"#fee2e2",color:tab===t.key?"#fff":"#dc2626"}}>{pending}</span>}
              </button>
            );
          })}
        </div>

        {/* Stat+filter cards — replaces both stat strip AND filter buttons */}
        <div style={s.statGrid}>
          {FILTER_CARDS.map(fc => {
            const count  = countFor(fc.key);
            const isActive = filterStatus===fc.key;
            const accent = "#1e3a5f";
            const iconBg = "#eef3f9";
            return (
              <button key={fc.key} className="stat-card" onClick={()=>setFilter(fc.key)}
                style={{
                  ...s.statCard,
                  backgroundColor: isActive ? accent : "#fff",
                  border: `${isActive?"2px":"1.5px"} solid ${isActive?accent:"#e8eff5"}`,
                  boxShadow: isActive ? `0 6px 20px ${accent}28` : "0 1px 4px rgba(0,0,0,0.05)",
                  transform: isActive ? "translateY(-2px)" : "translateY(0)",
                }}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{width:36,height:36,borderRadius:10,backgroundColor:isActive?"rgba(255,255,255,0.2)":iconBg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>
                    {fc.icon}
                  </div>
                  <div style={{fontSize:"clamp(24px,2.2vw,32px)",fontWeight:800,lineHeight:1,color:isActive?"#fff":accent}}>{count}</div>
                </div>
                <div style={{fontSize:11,fontWeight:700,color:isActive?"rgba(255,255,255,0.88)":"#6a7a8a",marginTop:10,textAlign:"left",textTransform:"uppercase",letterSpacing:"0.05em"}}>{fc.label}</div>
                {isActive&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:24,height:3,borderRadius:"3px 3px 0 0",backgroundColor:"rgba(255,255,255,0.5)"}}/>}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div style={s.searchWrap}>
          <div style={s.searchBox}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input style={s.searchInput} className="search-input"
              placeholder="Search by resident name or type…"
              value={search} onChange={e=>setSearch(e.target.value)}/>
            {search&&<button style={{background:"none",border:"none",cursor:"pointer",color:"#b0bec8",padding:0,display:"flex",alignItems:"center"}} onClick={()=>setSearch("")}><CloseIcon/></button>}
          </div>
          <span style={{fontSize:12,color:"#9aabb8",fontWeight:500,whiteSpace:"nowrap"}}>{filtered.length} item{filtered.length!==1?"s":""}</span>
        </div>

        {/* Table */}
        <div style={s.tableWrap}>
          {loading ? (
            <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
          ) : filtered.length===0 ? (
            <div style={s.empty}>
              <div style={{fontSize:44,marginBottom:10}}>{filterStatus==="For Review"?"✅":"📭"}</div>
              <div style={s.emptyTitle}>{filterStatus==="For Review"?"No items awaiting approval":"No items found"}</div>
              <div style={s.emptySub}>{filterStatus==="For Review"?"Staff haven't forwarded any items yet":"Try adjusting your search or filter"}</div>
            </div>
          ) : (
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 3px",padding:"8px 14px"}}>
              <thead>
                <tr>{["ID","Resident",tab==="requests"?"Type":"Facility",tab==="requests"?"Purpose":"Date & Time","Submitted","Status"].map(h=>(
                  <th key={h} style={s.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const st = STATUS_STYLE[item.status]||STATUS_STYLE["For Review"];
                  return (
                    <tr key={item.id} className="req-row" onClick={()=>{setSelected(item);setRejectNote("");}}>
                      <td style={s.td}><span style={{fontFamily:"monospace",fontSize:11,color:"#9aabb8"}}>{item.id.slice(0,10)}…</span></td>
                      <td style={s.td}><span style={{fontWeight:600,color:"#0f172a",fontSize:13}}>{item.residentName||"—"}</span></td>
                      <td style={s.td}><span style={{fontSize:11,fontWeight:700,padding:"3px 9px",borderRadius:20,backgroundColor:"#dce8f0",color:"#1e3a5f"}}>{item.type||item.facility||"—"}</span></td>
                      <td style={{...s.td,maxWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:"#6a7a8a",fontSize:12}}>{item.purpose||item.dateTime||"—"}</td>
                      <td style={{...s.td,color:"#9aabb8",fontSize:12,whiteSpace:"nowrap"}}>{formatDate(item.submittedAt||item.createdAt)}</td>
                      <td style={s.td}><span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:st.bg,color:st.color,whiteSpace:"nowrap"}}>{item.status}</span></td>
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
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>Review {tab==="requests"?"Request":"Reservation"}</div>
                <div style={{fontSize:12,color:"#9aabb8",fontFamily:"monospace",marginTop:2}}>{selected.id}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>{setSelected(null);setRejectNote("");}}><CloseIcon/></button>
            </div>
            <div style={s.modalBody}>
              {/* Status banner */}
              {(()=>{const st=STATUS_STYLE[selected.status]||STATUS_STYLE["For Review"];return(
                <div style={{backgroundColor:st.bg,borderRadius:12,padding:"10px 16px",display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:12,fontWeight:700,padding:"3px 12px",borderRadius:20,backgroundColor:st.color+"22",color:st.color}}>{selected.status}</span>
                  <span style={{fontSize:13,color:"#4a5a6a",fontWeight:500}}>
                    {selected.status==="For Review"&&"Forwarded by staff — awaiting your decision"}
                    {selected.status==="Approved"&&`Approved by ${selected.reviewedBy||"Captain"}`}
                    {selected.status==="Rejected"&&"This request has been rejected"}
                    {selected.status==="For Pickup"&&"Ready for resident pickup"}
                  </span>
                </div>
              );})()}

              {selected.status==="Rejected"&&selected.rejectionNote&&(
                <div style={{backgroundColor:"#fff5f5",borderRadius:12,padding:"12px 16px",border:"1px solid #fecaca"}}>
                  <div style={{fontSize:10,fontWeight:800,color:"#dc2626",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>Rejection Reason</div>
                  <div style={{fontSize:13,color:"#7f1d1d",lineHeight:1.6}}>{selected.rejectionNote}</div>
                </div>
              )}

              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {[
                  ["Resident Name",selected.residentName],
                  [tab==="requests"?"Request Type":"Facility",selected.type||selected.facility],
                  ["Submitted",formatDate(selected.submittedAt||selected.createdAt)],
                  ["Contact No.",selected.contact],
                  ["Address",selected.address],
                  ["Purpose",selected.purpose],
                  ["Delivery Method",selected.deliveryMethod],
                  ["Date & Time",selected.dateTime],
                  ["Guests",selected.guests?`${selected.guests} guests`:null],
                  ["Business Name",selected.businessName],
                  ["Notes",selected.notes],
                ].filter(([,v])=>v).map(([label,val])=>(
                  <div key={label} style={{...s.detailRow,gridColumn:["Address","Purpose","Notes","Business Name"].includes(label)?"1/-1":"auto"}}>
                    <div style={s.detailLabel}>{label}</div>
                    <div style={s.detailVal}>{val}</div>
                  </div>
                ))}
              </div>

              {selected.status==="For Review"&&(
                <div style={{borderTop:"1px solid #eef3f7",paddingTop:14}}>
                  <div style={{fontSize:10,fontWeight:800,color:"#8a9ab0",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}>
                    Rejection Reason <span style={{color:"#e05252",textTransform:"none",fontWeight:600,letterSpacing:0,fontSize:11}}>(required if rejecting)</span>
                  </div>
                  <textarea
                    style={{width:"100%",padding:"10px 13px",border:"1.5px solid #e2e8f0",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",outline:"none",resize:"vertical",minHeight:80,boxSizing:"border-box",backgroundColor:"#f8fafc",color:"#0f172a",lineHeight:1.5}}
                    placeholder="State your reason for rejection…"
                    value={rejectNote}
                    onChange={e=>setRejectNote(e.target.value)}/>
                </div>
              )}
            </div>

            {selected.status==="For Review"&&(
              <div style={s.modalFooter}>
                <button style={s.cancelBtn} onClick={()=>{setSelected(null);setRejectNote("");}}>Cancel</button>
                <button style={{...s.actionBtn,backgroundColor:"#059669"}} disabled={updating[selected.id]} className="approve-btn-modal"
                  onClick={async()=>{await updateStatus(colName,selected.id,"Approved");setSelected(null);}}>
                  <CheckIcon/> Approve
                </button>
                <button style={{...s.actionBtn,backgroundColor:"#dc2626",opacity:!rejectNote.trim()?0.4:1}}
                  disabled={updating[selected.id]||!rejectNote.trim()} className="reject-btn-modal"
                  onClick={async()=>{await updateStatus(colName,selected.id,"Rejected",rejectNote);setRejectNote("");setSelected(null);}}>
                  <CloseIcon/> Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  page:       {display:"flex",height:"100vh",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#f0f4f8",overflow:"hidden"},
  main:       {flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0},
  header:     {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 32px 10px",flexShrink:0},
  badge:      {fontSize:10,fontWeight:700,color:"#1e3a5f",backgroundColor:"#dce8f0",padding:"2px 10px",borderRadius:20,display:"inline-block",marginBottom:4,letterSpacing:"0.05em",textTransform:"uppercase"},
  headerTitle:{fontSize:"clamp(22px,2vw,30px)",fontWeight:800,color:"#0f172a",margin:"0 0 3px",letterSpacing:"-0.5px"},
  headerSub:  {fontSize:"clamp(12px,0.9vw,14px)",color:"#7a8a9a",margin:0},
  headerRight:{display:"flex",alignItems:"center",gap:10,flexShrink:0},
  iconBtn:    {width:38,height:38,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#4a5a6a",position:"relative",transition:"all 0.2s"},
  notifDot:   {position:"absolute",top:1,right:1,width:16,height:16,borderRadius:"50%",backgroundColor:"#dc2626",color:"#fff",fontSize:9,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"},
  avatar:     {width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  notifPanel: {position:"absolute",top:"calc(100% + 8px)",right:0,width:306,maxHeight:360,overflowY:"auto",backgroundColor:"#fff",borderRadius:14,boxShadow:"0 8px 30px rgba(15,25,40,0.16)",zIndex:999,border:"1px solid #e8eff5"},
  notifHdr:   {padding:"12px 16px 10px",borderBottom:"1px solid #eef3f7",display:"flex",justifyContent:"space-between",alignItems:"center"},
  breadcrumb: {display:"flex",alignItems:"center",gap:5,padding:"0 32px 10px",flexShrink:0},
  breadLink:  {fontSize:13,color:"#1e3a5f",fontWeight:500,cursor:"pointer"},
  breadSep:   {fontSize:13,color:"#b0bec8"},
  breadCur:   {fontSize:13,color:"#8a9ab0"},
  tabRow:     {display:"flex",gap:8,padding:"0 32px 12px",flexShrink:0},
  tabBtn:     {display:"flex",alignItems:"center",gap:6,padding:"9px 18px",border:"none",borderRadius:50,fontSize:13,fontWeight:600,color:"#5a6a7a",backgroundColor:"#e8eef4",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",height:38},
  tabActive:  {backgroundColor:"#1e3a5f",color:"#fff"},
  tabBadge:   {fontSize:10,fontWeight:700,padding:"2px 7px",borderRadius:20},
  statGrid:   {display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,padding:"0 32px 14px",flexShrink:0},
  statCard:   {position:"relative",borderRadius:16,padding:"14px 16px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"left",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",overflow:"hidden",display:"flex",flexDirection:"column"},
  searchWrap: {display:"flex",alignItems:"center",gap:12,padding:"0 32px 12px",flexShrink:0},
  searchBox:  {flex:1,display:"flex",alignItems:"center",gap:10,backgroundColor:"#fff",borderRadius:12,padding:"9px 14px",border:"1.5px solid #e2eaf0",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"},
  searchInput:{flex:1,border:"none",outline:"none",fontSize:13,color:"#0f172a",backgroundColor:"transparent",fontFamily:"'DM Sans',sans-serif",minWidth:0},
  tableWrap:  {flex:1,overflowY:"auto",margin:"0 32px 20px",backgroundColor:"#fff",borderRadius:16,border:"1px solid #e8eff5",boxShadow:"0 1px 6px rgba(30,58,95,0.06)"},
  th:         {fontSize:10,fontWeight:700,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.08em",padding:"12px 14px 10px",textAlign:"left",whiteSpace:"nowrap",backgroundColor:"#f8fafc"},
  td:         {fontSize:13,color:"#2a3a4a",padding:"10px 14px",verticalAlign:"middle",borderBottom:"1px solid #f5f7fa"},
  empty:      {display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"60px 20px",textAlign:"center"},
  emptyTitle: {fontSize:"clamp(15px,1.2vw,18px)",fontWeight:700,color:"#3a4a5a",marginBottom:6},
  emptySub:   {fontSize:13,color:"#8a9ab0",maxWidth:340,lineHeight:1.6},
  overlay:    {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  modal:      {backgroundColor:"#fff",borderRadius:20,width:"100%",maxWidth:620,maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 20px 60px rgba(15,25,40,0.28)"},
  modalHdr:   {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  modalTitle: {fontSize:18,fontWeight:700,color:"#0f172a",marginBottom:2},
  closeBtn:   {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0},
  modalBody:  {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:12,flex:1},
  modalFooter:{display:"flex",gap:8,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0,justifyContent:"flex-end"},
  detailRow:  {backgroundColor:"#f5f8fb",borderRadius:10,padding:"10px 13px"},
  detailLabel:{fontSize:10,fontWeight:800,color:"#8a9ab0",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3},
  detailVal:  {fontSize:13,fontWeight:500,color:"#0f172a",lineHeight:1.5},
  actionBtn:  {display:"flex",alignItems:"center",gap:6,padding:"10px 22px",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
  cancelBtn:  {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  .icon-btn:hover       {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .tab-btn:hover        {background:#d4dfe8!important;}
  .stat-card:hover      {transform:translateY(-3px)!important;}
  .search-input::placeholder {color:#b0bec8;}
  .req-row              {cursor:pointer;}
  .req-row td           {transition:background 0.15s;}
  .req-row:hover td     {background:#f0f6fa!important;}
  .approve-btn-modal:hover {background:#047857!important;}
  .reject-btn-modal:hover  {background:#b91c1c!important;}
  table tr td:first-child  {border-radius:10px 0 0 10px;}
  table tr td:last-child   {border-radius:0 10px 10px 0;}
  *{box-sizing:border-box;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
`;