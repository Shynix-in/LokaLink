import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, query, where, onSnapshot, doc, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon      = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const MegaphoneIcon = () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>);
const FileIcon      = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>);
const CalendarIcon  = () => (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>);
const ArrowIcon     = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>);
const ClockIcon     = () => (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>);
const LinkIcon      = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>);
const CloseIcon     = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);

const STATUS_STYLE = {
  Processing:   {bg:"#dbeafe",color:"#1e40af"},
  Pending:      {bg:"#fef3c7",color:"#92400e"},
  "For Review": {bg:"#e0f2fe",color:"#0369a1"},
  Approved:     {bg:"#d1fae5",color:"#065f46"},
  "For pickup": {bg:"#d1fae5",color:"#065f46"},
  Rejected:     {bg:"#fee2e2",color:"#991b1b"},
};

const TAG_COLOR = {
  General:"#1e3a5f",Event:"#7c3aed",Health:"#059669",
  Safety:"#dc2626",Reminder:"#d97706",Urgent:"#dc2626",
};

const quickLinks = [
  {label:"Reserve a spot", page:"reserve",  icon:"📅"},
  {label:"Browse forms",   page:"forms",    icon:"📋"},
  {label:"View history",   page:"history",  icon:"🕐"},
];

export default function Dashboard({ onNavigate, user = {} }) {
  const displayName = user.firstName ? `Welcome back, ${user.firstName}!` : "Welcome!";
  const initials    = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "?";

  const [transactions,      setTransactions]      = useState([]);
  const [liveAnnouncements, setLiveAnnouncements] = useState([]);
  const [notifications,     setNotifications]     = useState([]);
  const [showNotifs,        setShowNotifs]         = useState(false);
  const [selectedAnn,       setSelectedAnn]        = useState(null); // ← announcement modal
  const [seenBroadcasts,    setSeenBroadcasts]     = useState(()=>{
    try{return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]"));}catch{return new Set();}
  });

  useEffect(()=>{
    if(!user.uid)return;
    const unsub=onSnapshot(query(collection(db,"formRequests"),where("userId","==",user.uid)),snap=>{
      setTransactions(snap.docs.map(d=>({id:d.id,name:d.data().type||"Certificate Request",status:d.data().status||"Pending",date:d.data().submittedAt?.toDate?.()?.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})||"—",rejectionNote:d.data().rejectionNote||""})));
    },()=>{});
    return()=>unsub();
  },[user.uid]);

  useEffect(()=>{
    return onSnapshot(collection(db,"announcements"),snap=>{
      setLiveAnnouncements(snap.docs.map(d=>({id:d.id,...d.data()})).filter(d=>(d.status||"published")==="published").sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0)).slice(0,5));
    },()=>{});
  },[]);

  useEffect(()=>{
    if(!user.uid)return;
    const unsub=onSnapshot(query(collection(db,"notifications"),where("userId","==",user.uid)),snap=>{
      setNotifications(snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0)));
    },()=>{});
    return()=>unsub();
  },[user.uid]);

  const unreadCount = notifications.filter(n=>n._isBroadcast?!seenBroadcasts.has(n.id):!n.read).length;
  const markAllRead = async()=>{
    const unread=notifications.filter(n=>!n.read&&!n._isBroadcast);
    const batch=writeBatch(db);
    unread.forEach(n=>batch.update(doc(db,"notifications",n.id),{read:true}));
    try{await batch.commit();}catch(_){}
    setSeenBroadcasts(new Set(notifications.filter(n=>n._isBroadcast).map(n=>n.id)));
  };
  const markRead=async id=>{try{await updateDoc(doc(db,"notifications",id),{read:true});}catch(_){}};

  const formatNotifTime=ts=>{
    if(!ts)return"";const d=ts.toDate?ts.toDate():new Date(ts);const diff=Date.now()-d.getTime();
    if(diff<60000)return"Just now";if(diff<3600000)return`${Math.floor(diff/60000)}m ago`;
    if(diff<86400000)return`${Math.floor(diff/3600000)}h ago`;
    return d.toLocaleDateString("en-US",{month:"short",day:"numeric"});
  };

  const hour = new Date().getHours();

  return (
    <div style={s.page}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="Dashboard"
        userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")}
        userEmail={user.email||""}/>

      <div style={s.main} onClick={()=>showNotifs&&setShowNotifs(false)}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>{displayName}</h1>
            <p style={s.headerSub}>{hour<12?"Good morning":"Good afternoon"}! 👋 Here's what's happening in your barangay today.</p>
          </div>
          <div style={s.headerRight}>
            <div style={{position:"relative"}} onClick={e=>e.stopPropagation()}>
              <button style={s.iconBtn} className="icon-btn"
                onClick={()=>{setShowNotifs(p=>!p);if(!showNotifs)markAllRead();}}>
                <BellIcon/>
                {unreadCount>0&&<span style={s.notifDot}>{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {showNotifs&&(
                <div style={s.notifPanel} onClick={e=>e.stopPropagation()}>
                  <div style={s.notifHdr}>
                    <span style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Notifications</span>
                    {unreadCount>0&&<button style={{fontSize:12,color:"#1e3a5f",fontWeight:600,background:"none",border:"none",cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}} onClick={markAllRead}>Mark all read</button>}
                  </div>
                  <div style={{maxHeight:340,overflowY:"auto"}}>
                    {notifications.length===0?(
                      <div style={{padding:"28px 16px",textAlign:"center",color:"#9aabb8"}}>
                        <div style={{fontSize:28,marginBottom:6}}>🔔</div>
                        <div style={{fontSize:13,fontWeight:500}}>No notifications yet</div>
                      </div>
                    ):notifications.map(n=>(
                      <div key={n.id} style={{padding:"11px 16px",borderBottom:"1px solid #f5f7fa",backgroundColor:n.read?"#fff":"#f0f6ff",cursor:"pointer",transition:"background 0.15s"}} className="notif-row" onClick={()=>markRead(n.id)}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
                          <div style={{fontWeight:n.read?500:700,fontSize:13,color:"#0f172a",lineHeight:1.4}}>{n.title}</div>
                          <div style={{fontSize:11,color:"#9aabb8",whiteSpace:"nowrap",flexShrink:0}}>{formatNotifTime(n.createdAt)}</div>
                        </div>
                        <div style={{fontSize:12,color:"#6a7a8a",marginTop:3,lineHeight:1.5}}>{n.message}</div>
                        {!n.read&&<div style={{width:6,height:6,borderRadius:"50%",backgroundColor:"#1e3a5f",marginTop:5}}/>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div style={s.avatar}>{initials}</div>
          </div>
        </div>

        {/* Body */}
        <div style={s.body}>

          {/* LEFT — Announcements */}
          <div style={s.annCard}>
            <div style={s.cardHdr}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{width:34,height:34,borderRadius:9,backgroundColor:"#eef3f9",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <MegaphoneIcon/>
                </div>
                <h2 style={s.cardTitle}>Announcements</h2>
              </div>
              <button style={s.seeAllBtn} className="text-btn" onClick={()=>onNavigate("announcements")}>See all →</button>
            </div>

            <div style={s.feed} className="feed-scroll">
              {liveAnnouncements.length===0?(
                <div style={{textAlign:"center",padding:"40px 20px",color:"#9aabb8"}}>
                  <div style={{fontSize:36,marginBottom:8}}>📭</div>
                  <div style={{fontSize:14,fontWeight:500}}>No announcements yet</div>
                </div>
              ):liveAnnouncements.map(a=>{
                const author=a.postedBy||a.submittedBy||"Barangay";
                const date=a.createdAt?.toDate?a.createdAt.toDate().toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"—";
                const tagColor=TAG_COLOR[a.category]||"#1e3a5f";
                return (
                  <div key={a.id} style={s.post} className="post-card" onClick={()=>setSelectedAnn({...a,author,date,tagColor})}>
                    {/* Left accent bar */}
                    <div style={{width:3,borderRadius:4,backgroundColor:tagColor,flexShrink:0,alignSelf:"stretch"}}/>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:7,flexWrap:"wrap"}}>
                        <div style={{width:30,height:30,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0}}>
                          {(author[0]||"B").toUpperCase()}
                        </div>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:13,fontWeight:600,color:"#0f172a"}}>{author}</div>
                          <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"#9aabb8",marginTop:1}}>
                            <ClockIcon/>{date}
                          </div>
                        </div>
                        <div style={{display:"flex",alignItems:"center",gap:5}}>
                          {a.pinned&&<span style={{fontSize:12}}>📌</span>}
                          <span style={{fontSize:11,fontWeight:700,padding:"2px 9px",borderRadius:20,backgroundColor:tagColor+"18",color:tagColor}}>{a.category||"General"}</span>
                        </div>
                      </div>
                      <div style={{fontSize:14,fontWeight:700,color:"#0f172a",marginBottom:4}}>{a.title}</div>
                      {/* Body — clamped to 2 lines */}
                      <div style={{fontSize:13,color:"#6a7a8a",lineHeight:1.65,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>
                        {a.body}
                      </div>
                      {/* "Read more" hint if body is long */}
                      {a.body && a.body.length > 120 && (
                        <div style={{fontSize:12,color:tagColor,fontWeight:600,marginTop:4}}>Read more →</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT */}
          <div style={s.rightCol}>

            {/* My Transactions */}
            <div style={{...s.rightCard,flex:1,display:"flex",flexDirection:"column",minHeight:0}}>
              <div style={s.cardHdr}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:34,height:34,borderRadius:9,backgroundColor:"#fef3c720",color:"#f59e0b",display:"flex",alignItems:"center",justifyContent:"center",border:"1.5px solid #fef3c7"}}>
                    <FileIcon/>
                  </div>
                  <h2 style={s.cardTitle}>My Transactions</h2>
                </div>
              </div>
              <div style={s.txList}>
                {transactions.length===0?(
                  <div style={{textAlign:"center",padding:"22px 16px",color:"#9aabb8"}}>
                    <div style={{fontSize:28,marginBottom:6}}>📭</div>
                    <div style={{fontSize:13,fontWeight:500}}>No transactions yet</div>
                  </div>
                ):transactions.slice(0,4).map(t=>{
                  const sc=STATUS_STYLE[t.status]||{bg:"#f1f5f9",color:"#64748b"};
                  return (
                    <div key={t.id} style={s.txRow}>
                      <div style={s.txIconWrap}><FileIcon/></div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:600,color:"#0f172a",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{t.name}</div>
                        <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"#9aabb8",marginTop:2}}><CalendarIcon/>{t.date}</div>
                        {t.status==="Rejected"&&t.rejectionNote&&(
                          <div style={{fontSize:11,color:"#dc2626",backgroundColor:"#fff5f5",borderRadius:6,padding:"3px 8px",marginTop:4,lineHeight:1.4}}>
                            ✕ {t.rejectionNote}
                          </div>
                        )}
                      </div>
                      <span style={{fontSize:11,fontWeight:700,padding:"3px 9px",borderRadius:20,backgroundColor:sc.bg,color:sc.color,whiteSpace:"nowrap",flexShrink:0}}>{t.status}</span>
                    </div>
                  );
                })}
              </div>
              <button style={s.viewAllBtn} className="view-all-btn" onClick={()=>onNavigate("history")}>
                View all transactions <ArrowIcon/>
              </button>
            </div>

            {/* Quick Links */}
            <div style={s.rightCard}>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
                <div style={{width:34,height:34,borderRadius:9,backgroundColor:"#eef3f9",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <LinkIcon/>
                </div>
                <h2 style={s.cardTitle}>Quick Links</h2>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {quickLinks.map(q=>(
                  <button key={q.label} style={s.quickBtn} className="quick-btn" onClick={()=>onNavigate(q.page)}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <span style={{fontSize:17}}>{q.icon}</span>
                      <span style={{fontSize:13,fontWeight:600,color:"#0f172a"}}>{q.label}</span>
                    </div>
                    <ArrowIcon/>
                  </button>
                ))}
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* ── Announcement Detail Modal ── */}
      {selectedAnn && (
        <div style={s.overlay} onClick={()=>setSelectedAnn(null)}>
          <div style={s.annModal} onClick={e=>e.stopPropagation()}>

            {/* Modal header */}
            <div style={s.annModalHdr}>
              <div style={{display:"flex",alignItems:"center",gap:10,flex:1,minWidth:0}}>
                <div style={{width:36,height:36,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,flexShrink:0}}>
                  {(selectedAnn.author[0]||"B").toUpperCase()}
                </div>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:700,color:"#0f172a"}}>{selectedAnn.author}</div>
                  <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"#9aabb8",marginTop:1}}>
                    <ClockIcon/>{selectedAnn.date}
                  </div>
                </div>
              </div>
              <button style={s.closeBtn} onClick={()=>setSelectedAnn(null)}><CloseIcon/></button>
            </div>

            {/* Badges */}
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"0 24px 12px",flexWrap:"wrap"}}>
              <span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:selectedAnn.tagColor+"18",color:selectedAnn.tagColor}}>
                {selectedAnn.category||"General"}
              </span>
              {selectedAnn.pinned&&(
                <span style={{fontSize:11,fontWeight:600,padding:"3px 10px",borderRadius:20,backgroundColor:"#fef3c7",color:"#92400e"}}>
                  📌 Pinned
                </span>
              )}
            </div>

            {/* Divider */}
            <div style={{height:1,backgroundColor:"#f0f4f8",margin:"0 24px 18px"}}/>

            {/* Content */}
            <div style={s.annModalBody}>
              <h2 style={{fontSize:"clamp(17px,1.4vw,22px)",fontWeight:800,color:"#0f172a",margin:"0 0 14px",lineHeight:1.35}}>
                {selectedAnn.title}
              </h2>
              <p style={{fontSize:14,color:"#4a5a6a",lineHeight:1.8,margin:0,whiteSpace:"pre-wrap"}}>
                {selectedAnn.body}
              </p>
            </div>

            {/* Footer */}
            <div style={s.annModalFooter}>
              <button style={s.closeModalBtn} className="close-modal-btn" onClick={()=>setSelectedAnn(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  page:       {display:"flex",height:"100vh",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#f0f4f8",overflow:"hidden"},
  main:       {flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0},

  header:     {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 32px 14px",flexShrink:0},
  headerTitle:{fontSize:"clamp(22px,2vw,30px)",fontWeight:800,color:"#0f172a",margin:"0 0 3px",letterSpacing:"-0.5px"},
  headerSub:  {fontSize:"clamp(12px,0.9vw,14px)",color:"#7a8a9a",margin:0},
  headerRight:{display:"flex",alignItems:"center",gap:10,flexShrink:0},
  iconBtn:    {width:38,height:38,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#4a5a6a",position:"relative",transition:"all 0.2s"},
  notifDot:   {position:"absolute",top:1,right:1,width:16,height:16,borderRadius:"50%",backgroundColor:"#dc2626",color:"#fff",fontSize:9,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"},
  avatar:     {width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  notifPanel: {position:"absolute",top:"calc(100% + 8px)",right:0,width:320,backgroundColor:"#fff",borderRadius:16,boxShadow:"0 8px 30px rgba(15,25,40,0.16)",border:"1px solid #e8eff5",zIndex:300,overflow:"hidden"},
  notifHdr:   {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px 10px",borderBottom:"1px solid #f0f4f8"},

  body:       {display:"flex",gap:16,padding:"0 32px 24px",flex:1,minHeight:0,overflow:"hidden"},

  /* Announcements card */
  annCard:    {backgroundColor:"#fff",borderRadius:16,padding:"20px 22px",flex:1,display:"flex",flexDirection:"column",minWidth:0,boxShadow:"0 1px 6px rgba(30,58,95,0.07)",border:"1px solid #e8eff5"},
  cardHdr:    {display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexShrink:0},
  cardTitle:  {fontSize:"clamp(15px,1.2vw,18px)",fontWeight:700,color:"#0f172a",margin:0},
  seeAllBtn:  {background:"none",border:"none",fontSize:13,color:"#1e3a5f",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",fontWeight:600},

  feed:       {display:"flex",flexDirection:"column",gap:10,overflowY:"auto",flex:1,paddingRight:2},
  post:       {display:"flex",gap:12,backgroundColor:"#f8fafc",borderRadius:12,padding:"14px 16px",cursor:"pointer",transition:"all 0.2s",flexShrink:0,border:"1px solid #f0f4f8"},

  /* Right column */
  rightCol:   {display:"flex",flexDirection:"column",gap:14,width:"clamp(260px,24vw,320px)",flexShrink:0,minHeight:0},
  rightCard:  {backgroundColor:"#fff",borderRadius:16,padding:"18px 20px",boxShadow:"0 1px 6px rgba(30,58,95,0.07)",border:"1px solid #e8eff5",flexShrink:0},

  txList:     {display:"flex",flexDirection:"column",gap:8,marginBottom:12,flex:1,overflowY:"auto"},
  txRow:      {display:"flex",alignItems:"flex-start",gap:10,padding:"10px 12px",backgroundColor:"#f8fafc",borderRadius:10,border:"1px solid #f0f4f8"},
  txIconWrap: {width:32,height:32,borderRadius:8,backgroundColor:"#eef3f9",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2},
  viewAllBtn: {display:"flex",alignItems:"center",justifyContent:"center",gap:7,padding:"9px",backgroundColor:"#eef3f9",border:"none",borderRadius:10,fontSize:13,fontWeight:600,color:"#1e3a5f",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",width:"100%"},

  quickBtn:   {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 14px",backgroundColor:"#f8fafc",border:"1px solid #f0f4f8",borderRadius:10,cursor:"pointer",transition:"all 0.2s",width:"100%",color:"#1e3a5f"},

  /* Announcement modal */
  overlay:       {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  annModal:      {backgroundColor:"#fff",borderRadius:20,width:"100%",maxWidth:520,maxHeight:"80vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 20px 60px rgba(15,25,40,0.28)"},
  annModalHdr:   {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 24px 14px",flexShrink:0},
  annModalBody:  {overflowY:"auto",padding:"0 24px 8px",flex:1},
  annModalFooter:{padding:"14px 24px",borderTop:"1px solid #f0f4f8",display:"flex",justifyContent:"flex-end",flexShrink:0},
  closeBtn:      {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.2s"},
  closeModalBtn: {padding:"9px 24px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  .icon-btn:hover      {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .post-card:hover     {background:#eef3f9!important;border-color:#c8d8e8!important;transform:translateY(-1px);box-shadow:0 4px 16px rgba(30,58,95,0.1);}
  .quick-btn:hover     {background:#eef3f9!important;border-color:#c8d8e8!important;}
  .view-all-btn:hover  {background:#dce8f0!important;}
  .text-btn:hover      {opacity:0.75;}
  .notif-row:hover     {background:#e8f4fd!important;}
  .close-modal-btn:hover{background:#16304f!important;}
  .feed-scroll::-webkit-scrollbar{width:4px;}
  .feed-scroll::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:4px;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;