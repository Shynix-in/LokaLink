import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, query, where, onSnapshot, updateDoc, doc } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const FileIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>);
const CalIcon   = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>);
const ChevL     = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>);
const ChevR     = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>);
const CloseIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);

const ACCENT = "#1e3a5f";
const PAGE_SIZE = 8;

const STATUS_STYLE = {
  Pending:      {bg:"#fef3c7", color:"#92400e"},
  Processing:   {bg:"#dbeafe", color:"#1e40af"},
  "For Review": {bg:"#e0f2fe", color:"#0369a1"},
  Approved:     {bg:"#d1fae5", color:"#065f46"},
  "For Pickup": {bg:"#d1fae5", color:"#065f46"},
  Reserved:     {bg:"#d1fae5", color:"#065f46"},
  Rejected:     {bg:"#fee2e2", color:"#991b1b"},
  Cancelled:    {bg:"#f1f5f9", color:"#64748b"},
};

const STATUS_CARDS = [
  {key:"All",        label:"All",        icon:"📋"},
  {key:"Pending",    label:"Pending",    icon:"⏳"},
  {key:"For Review", label:"For Review", icon:"🔍"},
  {key:"Approved",   label:"Approved",   icon:"✅"},
  {key:"Rejected",   label:"Rejected",   icon:"❌"},
];

const TYPE_TABS = [
  {key:"All",          label:"All"},
  {key:"Certificates", label:"Certificates"},
  {key:"Reservations", label:"Reservations"},
];

export default function History({ onNavigate, user = {} }) {
  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "?";

  const [filterStatus, setFilterStatus] = useState("All");
  const [filterType,   setFilterType]   = useState("All");
  const [page,         setPage]         = useState(1);
  const [certItems,    setCertItems]    = useState([]);
  const [resItems,     setResItems]     = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [viewItem,     setViewItem]     = useState(null);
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
    if(!user.uid)return;
    const u1=onSnapshot(query(collection(db,"formRequests"),where("userId","==",user.uid)),snap=>{setCertItems(snap.docs.map(d=>({id:d.id,kind:"cert",...d.data()})));setLoading(false);},()=>setLoading(false));
    const u2=onSnapshot(query(collection(db,"reservations"),where("userId","==",user.uid)),snap=>{setResItems(snap.docs.map(d=>({id:d.id,kind:"res",...d.data()})));},()=>{});
    return()=>{u1();u2();};
  },[user.uid]);

  const allItems=[...certItems,...resItems].sort((a,b)=>{
    const ta=(a.submittedAt||a.createdAt)?.toDate?.()?.getTime()||0;
    const tb=(b.submittedAt||b.createdAt)?.toDate?.()?.getTime()||0;
    return tb-ta;
  });

  const typeFiltered = filterType==="All" ? allItems : filterType==="Certificates" ? certItems : resItems;
  const statusFiltered = filterStatus==="All" ? typeFiltered : typeFiltered.filter(t=>t.status===filterStatus);

  const totalPages = Math.max(1, Math.ceil(statusFiltered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const shown = statusFiltered.slice((safePage-1)*PAGE_SIZE, safePage*PAGE_SIZE);

  useEffect(()=>{ setPage(1); }, [filterStatus, filterType]);

  const countForStatus = (key) => key==="All" ? typeFiltered.length : typeFiltered.filter(t=>t.status===key).length;
  const countForType   = (key) => {
    const base = filterStatus==="All" ? allItems : allItems.filter(t=>t.status===filterStatus);
    if(key==="All") return base.length;
    if(key==="Certificates") return base.filter(t=>t.kind==="cert").length;
    return base.filter(t=>t.kind==="res").length;
  };

  const formatDate=ts=>{
    if(!ts)return"—";const d=ts.toDate?ts.toDate():new Date(ts);
    return d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"});
  };

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="History"
        userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Previous Transactions</h1>
            <p style={s.headerSub}>Track and manage your submitted documents and requests</p>
          </div>
          <div style={s.headerRight}>
            <div style={{position:"relative"}} onClick={e=>e.stopPropagation()}>
              <button style={s.iconBtn} className="icon-btn" onClick={()=>{setShowNotifs(p=>!p);if(!showNotifs)markAllRead();}}>
                <BellIcon/>{unreadCount>0&&<span style={s.notifDot}>{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {showNotifs&&(
                <div style={s.notifPanel}>
                  <div style={s.notifHdr}>
                    <span style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Notifications</span>
                    {unreadCount>0&&<span style={{fontSize:12,color:ACCENT,fontWeight:600,cursor:"pointer"}} onClick={markAllRead}>Mark all read</span>}
                  </div>
                  {notifications.length===0
                    ?<div style={{padding:"28px 16px",textAlign:"center",color:"#9aabb8",fontSize:13}}>No notifications yet</div>
                    :notifications.slice(0,20).map(n=>(
                      <div key={n.id} style={{padding:"11px 16px",borderBottom:"1px solid #f5f7fa",backgroundColor:n.read?"#fff":"#f0f6ff"}}>
                        <div style={{fontWeight:n.read?500:700,fontSize:13,color:"#0f172a",marginBottom:2}}>{n.title}</div>
                        <div style={{fontSize:12,color:"#6a7a8a",lineHeight:1.5}}>{n.message}</div>
                        <div style={{fontSize:11,color:"#b0bec8",marginTop:3}}>{n.createdAt?.toDate?.()?.toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})||""}</div>
                      </div>
                    ))}
                </div>
              )}
            </div>
            <div style={s.avatar}>{initials}</div>
          </div>
        </div>

        {/* Status cards */}
        <div style={s.statGrid}>
          {STATUS_CARDS.map((st, idx) => {
            const count = countForStatus(st.key);
            const isActive = filterStatus === st.key;
            return (
              <button key={st.key} className="stat-card"
                style={{...s.statCard,
                  backgroundColor: isActive ? ACCENT : "#fff",
                  border: isActive ? `2px solid ${ACCENT}` : "1.5px solid #e8eff5",
                  boxShadow: isActive ? `0 6px 20px ${ACCENT}28` : "0 1px 4px rgba(0,0,0,0.05)",
                  transform: isActive ? "translateY(-2px)" : "translateY(0)",
                  animationDelay: `${idx*60}ms`,
                }}
                onClick={()=>setFilterStatus(st.key)}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{width:36,height:36,borderRadius:10,fontSize:18,
                    backgroundColor: isActive ? "rgba(255,255,255,0.18)" : "#eef3f9",
                    display:"flex",alignItems:"center",justifyContent:"center"}}>
                    {st.icon}
                  </div>
                  <div style={{fontSize:"clamp(26px,2.2vw,34px)",fontWeight:800,lineHeight:1,
                    color: isActive ? "#fff" : ACCENT}}>
                    {count}
                  </div>
                </div>
                <div style={{fontSize:11,fontWeight:700,marginTop:10,textTransform:"uppercase",
                  letterSpacing:"0.05em",color: isActive ? "rgba(255,255,255,0.85)" : "#6a7a8a"}}>
                  {st.label}
                </div>
                {isActive&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:24,height:3,borderRadius:"3px 3px 0 0",backgroundColor:"rgba(255,255,255,0.45)"}}/>}
              </button>
            );
          })}
        </div>

        {/* Type tabs */}
        <div style={s.tabRow}>
          {TYPE_TABS.map(tab => {
            const count = countForType(tab.key);
            const isActive = filterType === tab.key;
            return (
              <button key={tab.key} className="type-tab"
                onClick={()=>setFilterType(tab.key)}
                style={{
                  display:"flex", alignItems:"center", gap:6,
                  padding:"7px 16px", cursor:"pointer",
                  fontFamily:"'DM Sans',sans-serif", fontSize:13, fontWeight:600,
                  border:`1.5px solid ${isActive ? ACCENT : "#e2e8f0"}`,
                  borderRadius:50, transition:"all 0.18s", whiteSpace:"nowrap",
                  backgroundColor:"#fff",
                  color: isActive ? ACCENT : "#6a7a8a",
                  boxShadow: isActive ? `0 0 0 1px ${ACCENT}` : "none",
                }}>
                {tab.label}
                <span style={{
                  fontSize:11, fontWeight:700,
                  padding:"1px 7px", borderRadius:20,
                  backgroundColor: isActive ? ACCENT : "#f0f4f8",
                  color: isActive ? "#fff" : "#9aabb8",
                  minWidth:18, textAlign:"center",
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* List label */}
        <div style={{padding:"0 32px 10px",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <span style={{fontSize:13,fontWeight:700,color:"#0f172a"}}>
            {filterType} Transactions
            {filterStatus!=="All"&&<span style={{fontSize:13,fontWeight:500,color:"#9aabb8"}}> · {filterStatus}</span>}
          </span>
          <span style={{fontSize:12,color:"#9aabb8",fontWeight:500}}>{statusFiltered.length} item{statusFiltered.length!==1?"s":""}</span>
        </div>

        {/* Table */}
        <div style={s.tableWrap}>
          {loading?(
            <div style={s.empty}><div style={{fontSize:32,marginBottom:10}}>⏳</div><div style={{fontWeight:600,fontSize:16,color:"#6a7a8a"}}>Loading…</div></div>
          ):statusFiltered.length===0?(
            <div style={s.empty}>
              <div style={{fontSize:46,marginBottom:12}}>📭</div>
              <div style={{fontWeight:700,fontSize:18,color:"#3a4a5a",marginBottom:8}}>No transactions found</div>
              <div style={{fontSize:13,color:"#8a9ab0",lineHeight:1.6}}>
                {filterStatus!=="All"?`No ${filterStatus.toLowerCase()} transactions`:"Your submitted forms and reservations will appear here"}
              </div>
            </div>
          ):(
            <>
              <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 3px",padding:"8px 6px"}}>
                <thead>
                  <tr>
                    {["Ref No.","Type","Description","Date Submitted","Status",""].map(h=>(
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((t,idx)=>{
                    const ss = STATUS_STYLE[t.status]||{bg:"#eef3f9",color:ACCENT};
                    const title = t.kind==="cert"?(t.type||"Certificate Request"):`Reservation — ${t.facility||"Facility"}`;
                    const desc  = t.kind==="cert"?(t.purpose||"—"):(t.dateTime||t.date||"—");
                    const date  = formatDate(t.submittedAt||t.createdAt);
                    const ref   = t.id.slice(0,10).toUpperCase();
                    const Icon  = t.kind==="cert"?FileIcon:CalIcon;
                    return (
                      <tr key={t.id} className="tx-row" style={{animationDelay:`${idx*30}ms`,cursor:"pointer"}} onClick={()=>setViewItem(t)}>
                        <td style={s.td}><span style={{fontFamily:"monospace",fontSize:11,color:"#9aabb8",fontWeight:600}}>{ref}</span></td>
                        <td style={s.td}>
                          <div style={{display:"flex",alignItems:"center",gap:8}}>
                            <div style={{width:32,height:32,borderRadius:9,backgroundColor:"#eef3f9",color:ACCENT,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon/></div>
                            <span style={{fontSize:13,fontWeight:700,color:"#0f172a"}}>{title}</span>
                          </div>
                        </td>
                        <td style={{...s.td,maxWidth:200,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontSize:12,color:"#6a7a8a"}}>{desc}</td>
                        <td style={{...s.td,fontSize:12,color:"#9aabb8",whiteSpace:"nowrap"}}>{date}</td>
                        <td style={s.td}>
                          <span style={{fontSize:11,fontWeight:700,padding:"4px 12px",borderRadius:20,backgroundColor:ss.bg,color:ss.color,whiteSpace:"nowrap"}}>{t.status}</span>
                        </td>
                        <td style={s.td}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#b0bec8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {totalPages > 1 && (
                <div style={s.pagination}>
                  <span style={{fontSize:12,color:"#9aabb8",fontWeight:500}}>
                    Page {safePage} of {totalPages} · {statusFiltered.length} items
                  </span>
                  <div style={{display:"flex",gap:4,alignItems:"center"}}>
                    <button className="pg-btn" style={{...s.pgBtn, opacity: safePage===1?0.35:1, cursor: safePage===1?"not-allowed":"pointer"}}
                      disabled={safePage===1} onClick={()=>setPage(p=>Math.max(1,p-1))}>
                      <ChevL/>
                    </button>
                    {Array.from({length:totalPages},(_,i)=>i+1).map(pg=>(
                      <button key={pg} className="pg-btn"
                        style={{...s.pgBtn,
                          minWidth:32,
                          backgroundColor: pg===safePage ? ACCENT : "transparent",
                          color: pg===safePage ? "#fff" : "#5a6a7a",
                          border: pg===safePage ? `1.5px solid ${ACCENT}` : "1.5px solid transparent",
                          fontWeight: pg===safePage ? 700 : 500,
                        }}
                        onClick={()=>setPage(pg)}>
                        {pg}
                      </button>
                    ))}
                    <button className="pg-btn" style={{...s.pgBtn, opacity: safePage===totalPages?0.35:1, cursor: safePage===totalPages?"not-allowed":"pointer"}}
                      disabled={safePage===totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}>
                      <ChevR/>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {viewItem&&(()=>{
        const t = viewItem;
        const ss = STATUS_STYLE[t.status]||{bg:"#eef3f9",color:ACCENT};
        const title = t.kind==="cert"?(t.type||"Certificate Request"):`Reservation — ${t.facility||"Facility"}`;
        const Icon = t.kind==="cert"?FileIcon:CalIcon;
        const fields = t.kind==="cert" ? [
          ["Type",            t.type],
          ["Purpose",         t.purpose],
          ["Resident Name",   t.residentName],
          ["Contact No.",     t.contact],
          ["Address",         t.address],
          ["Delivery Method", t.deliveryMethod],
          ["Date Submitted",  formatDate(t.submittedAt||t.createdAt)],
          ["Notes",           t.notes],
        ] : [
          ["Facility",        t.facility],
          ["Date",            t.date||(t.dateTime?.split(" ")[0])],
          ["Time",            t.timeFrom?`${t.timeFrom}${t.timeTo?" – "+t.timeTo:""}`:null],
          ["Guests",          t.guests?`${t.guests} guests`:null],
          ["Purpose",         t.purpose],
          ["Contact No.",     t.contact],
          ["Date Submitted",  formatDate(t.submittedAt||t.createdAt)],
          ["Notes",           t.notes],
        ];
        return (
          <div style={s.overlay} onClick={()=>setViewItem(null)}>
            <div style={s.modal} onClick={e=>e.stopPropagation()}>
              <div style={s.modalHdr}>
                <div style={{display:"flex",alignItems:"center",gap:12,flex:1}}>
                  <div style={{width:40,height:40,borderRadius:10,backgroundColor:"#eef3f9",color:ACCENT,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon/></div>
                  <div>
                    <div style={{fontSize:16,fontWeight:700,color:"#0f172a"}}>{title}</div>
                    <div style={{fontSize:11,fontFamily:"monospace",color:"#9aabb8",marginTop:2}}>Ref: {t.id.slice(0,10).toUpperCase()}</div>
                  </div>
                </div>
                <button style={s.closeBtn} onClick={()=>setViewItem(null)}><CloseIcon/></button>
              </div>
              <div style={s.modalBody}>
                <div style={{backgroundColor:ss.bg,borderRadius:12,padding:"10px 16px",display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:12,fontWeight:700,padding:"3px 12px",borderRadius:20,backgroundColor:ss.color+"22",color:ss.color}}>{t.status}</span>
                  <span style={{fontSize:13,color:"#4a5a6a",fontWeight:500}}>
                    {t.status==="Pending"&&"Awaiting staff review"}
                    {t.status==="For Review"&&"Forwarded to Barangay Captain for approval"}
                    {t.status==="Approved"&&"Approved — ready for processing"}
                    {t.status==="For Pickup"&&"Ready for pickup at the barangay hall"}
                    {t.status==="Reserved"&&"Your reservation is confirmed"}
                    {t.status==="Rejected"&&"Your request was not approved"}
                    {t.status==="Cancelled"&&"This request was cancelled"}
                  </span>
                </div>
                {t.status==="Rejected"&&t.rejectionNote&&(
                  <div style={{backgroundColor:"#fff5f5",borderRadius:12,padding:"14px 16px",border:"1.5px solid #fecaca"}}>
                    <div style={{fontSize:10,fontWeight:800,color:"#dc2626",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>❌ Rejection Reason</div>
                    <div style={{fontSize:14,color:"#7f1d1d",lineHeight:1.65,fontWeight:500}}>{t.rejectionNote}</div>
                  </div>
                )}
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                  {fields.filter(([,v])=>v).map(([label,val])=>(
                    <div key={label} style={{...s.detailRow,gridColumn:["Purpose","Address","Notes"].includes(label)?"1/-1":"auto"}}>
                      <div style={s.detailLabel}>{label}</div>
                      <div style={s.detailVal}>{val}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={s.modalFooter}>
                <button style={s.cancelBtn} onClick={()=>setViewItem(null)}>Close</button>
              </div>
            </div>
          </div>
        );
      })()}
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
  statGrid:    {display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12,padding:"0 32px 14px",flexShrink:0},
  statCard:    {position:"relative",borderRadius:16,padding:"14px 16px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"left",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",overflow:"hidden",display:"flex",flexDirection:"column",animation:"fadeUp 0.35s ease both"},
  tabRow:      {display:"flex",gap:8,padding:"0 32px 12px",flexShrink:0},
  tableWrap:   {flex:1,overflowY:"auto",margin:"0 32px 20px",backgroundColor:"#fff",borderRadius:16,boxShadow:"0 1px 6px rgba(30,58,95,0.06)",border:"1px solid #e8eff5",display:"flex",flexDirection:"column"},
  th:          {fontSize:10,fontWeight:700,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.08em",padding:"13px 14px 11px",textAlign:"left",whiteSpace:"nowrap",backgroundColor:"#f8fafc",borderBottom:"1px solid #f0f4f8"},
  td:          {padding:"12px 14px",borderBottom:"1px solid #f5f7fa",verticalAlign:"middle",backgroundColor:"#fff"},
  empty:       {textAlign:"center",padding:"60px 20px",color:"#8a9ab0",display:"flex",flexDirection:"column",alignItems:"center",flex:1},
  pagination:  {display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 16px",borderTop:"1px solid #f0f4f8",flexShrink:0,marginTop:"auto"},
  pgBtn:       {width:32,height:32,borderRadius:8,border:"1.5px solid transparent",background:"transparent",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s",color:"#5a6a7a"},
  overlay:     {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  modal:       {backgroundColor:"#fff",borderRadius:22,width:"100%",maxWidth:520,maxHeight:"90vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  modalHdr:    {display:"flex",alignItems:"center",padding:"18px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  closeBtn:    {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0},
  modalBody:   {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:12,flex:1},
  modalFooter: {display:"flex",gap:10,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0,justifyContent:"flex-end"},
  cancelBtn:   {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  detailRow:   {backgroundColor:"#f8fafc",borderRadius:10,padding:"10px 13px"},
  detailLabel: {fontSize:10,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3},
  detailVal:   {fontSize:13,fontWeight:500,color:"#0f172a",lineHeight:1.5},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  .icon-btn:hover  {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .stat-card:hover {transform:translateY(-3px)!important;}
  .type-tab:hover  {border-color:#1e3a5f!important;color:#1e3a5f!important;}
  .pg-btn:hover:not(:disabled){background:#eef3f9!important;border-color:#dce8f0!important;}
  .tx-row td{transition:background 0.15s;}
  .tx-row:hover td{background:#f5f8fc!important;}
  table tr th:first-child{border-radius:10px 0 0 0;}
  table tr th:last-child {border-radius:0 10px 0 0;}
  table tr:last-child td:first-child{border-radius:0 0 0 10px;}
  table tr:last-child td:last-child {border-radius:0 0 10px 0;}
  table tr:last-child td{border-bottom:none!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;