import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, addDoc, deleteDoc, doc, updateDoc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "../firebase";

const BellIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const PlusIcon  = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);
const TrashIcon = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>);
const CloseIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const MegaIcon  = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>);
const PinIcon   = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>);

const CATEGORIES = ["General","Event","Health","Safety","Reminder","Urgent"];
const CAT_COLORS = { General:"#1e3a5f", Event:"#7c3aed", Health:"#059669", Safety:"#dc2626", Reminder:"#d97706", Urgent:"#dc2626" };
const CAT_BG     = { General:"#dce8f0", Event:"#ede9fe", Health:"#d1fae5", Safety:"#fee2e2", Reminder:"#fef3c7", Urgent:"#fee2e2" };

const STAT_CONFIG = [
  { key:"all",              label:"All",      icon:"📋" },
  { key:"published",        label:"Published",icon:"✅" },
  { key:"pending_approval", label:"Pending",  icon:"⏳" },
  { key:"rejected",         label:"Rejected", icon:"❌" },
];

const formatDate = ts => {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"});
};

const EMPTY = { title:"", body:"", category:"General", pinned:false };

export default function Announcements({ onNavigate, user = {}, navMode = "admin" }) {
  const initials = user.firstName && user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "BC";
  const [announcements, setAnnouncements] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [modal,    setModal]    = useState(false);
  const [delId,    setDelId]    = useState(null);
  const [form,     setForm]     = useState(EMPTY);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");
  const [reviewItem,  setReviewItem]  = useState(null);
  const [rejectNote,  setRejectNote]  = useState("");
  const [reviewing,   setReviewing]   = useState(false);
  const [viewItem,    setViewItem]    = useState(null);
  const [notifications,   setNotifications]   = useState([]);
  const [showNotifs,      setShowNotifs]       = useState(false);
  const [seenBroadcasts, setSeenBroadcasts] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]")); } catch { return new Set(); }
  });
  const saveSeen = (ids) => {
    setSeenBroadcasts(ids);
    try { localStorage.setItem("seenBroadcasts", JSON.stringify([...ids])); } catch {}
  };

  useEffect(() => {
    if (!user?.uid) return;
    const u1 = onSnapshot(
      query(collection(db,"notifications"), where("userId","==",user.uid)),
      snap => setNotifications(prev => {
        const personal = snap.docs.map(d=>({id:d.id,...d.data()}));
        const broadcasts = prev.filter(n=>n._isBroadcast);
        return [...personal,...broadcasts].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0));
      }), ()=>{}
    );
    const u2 = onSnapshot(
      query(collection(db,"notifications"), where("userId","==","broadcast")),
      snap => setNotifications(prev => {
        const personal = prev.filter(n=>!n._isBroadcast);
        const broadcasts = snap.docs.map(d=>({id:d.id,...d.data(),_isBroadcast:true}));
        return [...personal,...broadcasts].sort((a,b)=>(b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0));
      }), ()=>{}
    );
    return () => { u1(); u2(); };
  }, [user?.uid]);

  const unreadCount = notifications.filter(n =>
    n._isBroadcast ? !seenBroadcasts.has(n.id) : !n.read
  ).length;

  const markAllRead = () => {
    notifications.filter(n=>!n.read&&!n._isBroadcast)
      .forEach(n => updateDoc(doc(db,"notifications",n.id),{read:true}).catch(()=>{}));
    const broadcastIds = new Set(notifications.filter(n=>n._isBroadcast).map(n=>n.id));
    setSeenBroadcasts(broadcastIds);
  };

  const [filterStatus, setFilterStatus] = useState("all");
  const [dateFrom,     setDateFrom]     = useState("");
  const [dateTo,       setDateTo]       = useState("");
  const [page,         setPage]         = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    const unsub = onSnapshot(collection(db,"announcements"), snap => {
      const items = snap.docs.map(d=>({id:d.id,...d.data()}))
        .sort((a,b)=>{
          if (a.pinned && !b.pinned) return -1;
          if (!a.pinned && b.pinned) return 1;
          // Status order: pending first (needs action), then published, then rejected
          const order = { pending_approval:0, published:1, rejected:2 };
          const ao = order[a.status||"published"]??1;
          const bo = order[b.status||"published"]??1;
          if (ao !== bo) return ao - bo;
          return (b.createdAt?.toDate?.()?.getTime()||0)-(a.createdAt?.toDate?.()?.getTime()||0);
        });
      setAnnouncements(items);
      setLoading(false);
    }, ()=>setLoading(false));
    return ()=>unsub();
  },[]);

  const publishAndNotify = async (annId, title, body, category) => {
    try {
      await addDoc(collection(db,"notifications"), {
        userId: "broadcast",
        title:  `📢 ${title}`,
        message: body.slice(0,120)+(body.length>120?"…":""),
        type: "broadcast", category, read: false, createdAt: serverTimestamp(),
      });
    } catch(_) {}
  };

  const handlePost = async () => {
    if (!form.title.trim()) { setError("Title is required."); return; }
    if (!form.body.trim())  { setError("Message is required."); return; }
    setSaving(true); setError("");
    try {
      if (navMode === "admin") {
        const ref = await addDoc(collection(db,"announcements"), {
          title: form.title.trim(), body: form.body.trim(),
          category: form.category, pinned: form.pinned,
          postedBy: `${user.firstName||""} ${user.lastName||""}`.trim()||"Captain",
          status: "published", createdAt: serverTimestamp(),
        });
        await publishAndNotify(ref.id, form.title.trim(), form.body.trim(), form.category);
      } else {
        await addDoc(collection(db,"announcements"), {
          title: form.title.trim(), body: form.body.trim(),
          category: form.category, pinned: form.pinned,
          submittedBy: `${user.firstName||""} ${user.lastName||""}`.trim()||"Staff",
          submittedById: user.uid||"",
          status: "pending_approval", createdAt: serverTimestamp(),
        });
      }
      setModal(false); setForm(EMPTY);
    } catch(e) { setError("Failed to post: " + e.message); }
    setSaving(false);
  };

  const handleApprove = async (item) => {
    setReviewing(true);
    try {
      await updateDoc(doc(db,"announcements",item.id), {
        status:"published", approvedBy:`${user.firstName||""} ${user.lastName||""}`.trim(),
        approvedAt:serverTimestamp(), rejectionNote:"",
      });
      await publishAndNotify(item.id, item.title, item.body, item.category);
      if (item.submittedById) {
        await addDoc(collection(db,"notifications"), {
          userId:item.submittedById,
          title:"✅ Announcement Approved!",
          message:`Your announcement "${item.title}" has been approved and published by the Barangay Captain.`,
          type:"success", read:false, createdAt:serverTimestamp(),
        });
      }
      setReviewItem(null); setRejectNote("");
    } catch(e) { console.error(e); }
    setReviewing(false);
  };

  const handleReject = async (item) => {
    if (!rejectNote.trim()) return;
    setReviewing(true);
    try {
      await updateDoc(doc(db,"announcements",item.id), {
        status:"rejected", rejectionNote:rejectNote.trim(),
        rejectedBy:`${user.firstName||""} ${user.lastName||""}`.trim(),
        rejectedAt:serverTimestamp(),
      });
      if (item.submittedById) {
        await addDoc(collection(db,"notifications"), {
          userId:item.submittedById,
          title:"❌ Announcement Rejected",
          message:`Your announcement "${item.title}" was rejected. Reason: ${rejectNote.trim()}`,
          type:"error", read:false, createdAt:serverTimestamp(),
        });
      }
      setReviewItem(null); setRejectNote("");
    } catch(e) { console.error(e); }
    setReviewing(false);
  };

  const handleDelete = async () => {
    if (!delId) return;
    try { await deleteDoc(doc(db,"announcements",delId)); } catch(e){}
    setDelId(null);
  };

  const set = k => e => setForm(p=>({...p,[k]:e.target.value}));

  const countFor = (key) => key === "all" ? announcements.length : announcements.filter(a=>(a.status||"published")===key).length;

  const visibleAnnouncements = announcements.filter(a => {
    const matchStatus = filterStatus === "all" ? true : (a.status||"published") === filterStatus;
    if (!matchStatus) return false;
    if (dateFrom || dateTo) {
      const d = a.createdAt?.toDate?.() || (a.createdAt ? new Date(a.createdAt) : null);
      if (!d) return false;
      const dStr = d.toISOString().split("T")[0];
      if (dateFrom && dStr < dateFrom) return false;
      if (dateTo   && dStr > dateTo)   return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(visibleAnnouncements.length / PAGE_SIZE));
  const pagedAnnouncements = visibleAnnouncements.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);

  const handleFilterChange = (key) => { setFilterStatus(key); setPage(1); };
  const handleDateChange   = (which, val) => {
    if (which==="from") setDateFrom(val); else setDateTo(val);
    setPage(1);
  };

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar navMode={navMode} onNavigate={onNavigate} activePage="announcements"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""} />

      <div style={s.main}>
        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Announcements</h1>
            <p style={s.headerSub}>
              {navMode==="admin"
                ? "Post and approve announcements — residents are notified instantly"
                : "Submit announcements for Barangay Captain approval"}
            </p>
          </div>
          <div style={s.headerRight}>
            {(navMode==="admin"||navMode==="staff") && (
              <button style={s.addBtn} className="add-btn" onClick={()=>{setForm(EMPTY);setError("");setModal(true);}}>
                <PlusIcon /> New Announcement
              </button>
            )}
            <div style={{position:"relative"}} onClick={e=>e.stopPropagation()}>
              <button style={s.iconBtn} className="icon-btn" onClick={()=>{setShowNotifs(p=>!p);if(!showNotifs)markAllRead();}}>
                <BellIcon />
                {unreadCount>0&&<span style={s.badge}>{unreadCount>9?"9+":unreadCount}</span>}
              </button>
              {showNotifs&&(
                <div style={s.notifPanel}>
                  <div style={s.notifHdr}>
                    <span style={{fontWeight:700,fontSize:14,color:"#1a1a2e"}}>Notifications</span>
                    {unreadCount>0&&<span style={{fontSize:12,color:"#1e3a5f",fontWeight:600,cursor:"pointer"}} onClick={markAllRead}>Mark all read</span>}
                  </div>
                  {notifications.length===0?(
                    <div style={{padding:"28px 16px",textAlign:"center",color:"#9aabb8",fontSize:13}}>No notifications yet</div>
                  ):notifications.slice(0,20).map(n=>(
                    <div key={n.id} style={{padding:"11px 16px",borderBottom:"1px solid #f5f7fa",backgroundColor:n.read?"#fff":"#f0f6ff"}}>
                      <div style={{fontWeight:n.read?500:700,fontSize:13,color:"#1a1a2e",marginBottom:2}}>{n.title}</div>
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

        {/* Breadcrumb */}
        <div style={s.breadcrumb}>
          <span style={s.breadLink} onClick={()=>onNavigate(navMode==="admin"?"admindashboard":"staffdashboard")}>
            {navMode==="admin"?"Admin":"Staff"}
          </span>
          <span style={s.breadSep}>›</span>
          <span style={s.breadCur}>Announcements</span>
        </div>

        {/* Clickable Stat Cards — act as filter tabs */}
        <div style={s.statGrid}>
          {STAT_CONFIG.map(st => {
            const count = countFor(st.key);
            const isActive = filterStatus === st.key;
            const accent = "#1e3a5f";
            const bg = "#eef3f9";
            return (
              <button
                key={st.key}
                className="stat-card"
                style={{
                  ...s.statCard,
                  backgroundColor: isActive ? accent : "#fff",
                  border: isActive ? `2px solid ${accent}` : "1.5px solid #e8eff5",
                  boxShadow: isActive ? `0 6px 24px ${accent}28` : "0 1px 4px rgba(0,0,0,0.05)",
                  transform: isActive ? "translateY(-2px)" : "translateY(0)",
                }}
                onClick={() => handleFilterChange(st.key)}
              >
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{
                    width:38, height:38, borderRadius:10,
                    backgroundColor: isActive ? "rgba(255,255,255,0.2)" : bg,
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:18,
                  }}>{st.icon}</div>
                  <div style={{
                    fontSize:"clamp(26px,2.2vw,34px)", fontWeight:800, lineHeight:1,
                    color: isActive ? "#fff" : accent,
                  }}>{count}</div>
                </div>
                <div style={{
                  fontSize:"clamp(12px,0.9vw,13px)", fontWeight:700,
                  color: isActive ? "rgba(255,255,255,0.9)" : "#6a7a8a",
                  marginTop:10, textAlign:"left",
                  textTransform:"uppercase", letterSpacing:"0.05em",
                }}>{st.label}</div>
                {isActive && (
                  <div style={{
                    position:"absolute", bottom:0, left:"50%", transform:"translateX(-50%)",
                    width:28, height:3, borderRadius:"3px 3px 0 0",
                    backgroundColor:"rgba(255,255,255,0.5)",
                  }}/>
                )}
              </button>
            );
          })}
        </div>

        {/* List */}
        <div style={s.listWrap}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10,flexShrink:0,flexWrap:"wrap",gap:10}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={s.listTitle}>
                {STAT_CONFIG.find(s=>s.key===filterStatus)?.label || "All"} Announcements
              </span>
            </div>
            {/* Date filter */}
            <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
              <span style={{fontSize:12,color:"#9aabb8",fontWeight:500}}>From</span>
              <input type="date" value={dateFrom} onChange={e=>handleDateChange("from",e.target.value)}
                style={{padding:"6px 10px",border:"1.5px solid #e2eaf0",borderRadius:8,fontSize:12,color:"#3a4a5a",outline:"none",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#fff",cursor:"pointer"}}
                className="date-filter-input"/>
              <span style={{fontSize:12,color:"#9aabb8",fontWeight:500}}>To</span>
              <input type="date" value={dateTo} onChange={e=>handleDateChange("to",e.target.value)}
                style={{padding:"6px 10px",border:"1.5px solid #e2eaf0",borderRadius:8,fontSize:12,color:"#3a4a5a",outline:"none",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#fff",cursor:"pointer"}}
                className="date-filter-input"/>
              {(dateFrom||dateTo)&&(
                <button onClick={()=>{setDateFrom("");setDateTo("");setPage(1);}}
                  style={{background:"none",border:"none",cursor:"pointer",color:"#9aabb8",fontSize:11,fontWeight:600,fontFamily:"'DM Sans',sans-serif",padding:"4px 8px"}}>
                  Clear
                </button>
              )}
            </div>
          </div>
          <div style={s.list}>
            {loading ? (
              <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
            ) : visibleAnnouncements.length===0 ? (
              <div style={s.empty}>
                <div style={{fontSize:44,marginBottom:10}}>📢</div>
                <div style={s.emptyTitle}>{filterStatus==="pending_approval"?"No pending announcements":"No announcements found"}</div>
                <div style={s.emptySub}>{dateFrom||dateTo?"Try adjusting the date range":filterStatus==="pending_approval"?"Staff submissions will appear here for your review":"Post your first announcement and all residents will be notified"}</div>
              </div>
            ) : pagedAnnouncements.map((a, idx) => {
              const status = a.status||"published";
              const isPending  = status==="pending_approval";
              const isRejected = status==="rejected";
              return (
                <div
                  key={a.id}
                  className="ann-card"
                  onClick={()=>setViewItem(a)}
                  style={{
                    ...s.card,
                    borderLeft: isPending ? "4px solid #f59e0b" : isRejected ? "4px solid #ef4444" : "4px solid #10b981",
                    animationDelay: `${idx * 40}ms`,
                    cursor:"pointer",
                    minHeight:130,
                  }}
                >
                  <div style={s.cardContent}>
                    <div>
                      <div style={s.cardTopRow}>
                        <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                          <span style={{...s.catBadge, backgroundColor:CAT_BG[a.category]||"#dce8f0", color:CAT_COLORS[a.category]||"#1e3a5f"}}>
                            {a.category}
                          </span>
                          {a.pinned && (
                            <span style={s.pinnedBadge}><PinIcon /> Pinned</span>
                          )}
                          <span style={{
                            ...s.statusPill,
                            backgroundColor: isPending?"#fef3c7":isRejected?"#fee2e2":"#d1fae5",
                            color: isPending?"#92400e":isRejected?"#991b1b":"#065f46",
                          }}>
                            {isPending?"⏳ Pending":isRejected?"❌ Rejected":"✅ Published"}
                          </span>
                        </div>
                        <div style={{display:"flex",gap:6,flexShrink:0}} onClick={e=>e.stopPropagation()}>
                          {navMode==="admin" && isPending && (
                            <button style={s.reviewBtn} className="review-btn" onClick={()=>{setReviewItem(a);setRejectNote("");}}>
                              Review
                            </button>
                          )}
                          {navMode==="admin" && !isPending && (
                            <button style={s.delBtn} className="del-btn" onClick={()=>setDelId(a.id)}>
                              <TrashIcon />
                            </button>
                          )}
                        </div>
                      </div>
                      <h3 style={s.cardTitle}>{a.title}</h3>
                      <p style={{...s.cardBody,display:"-webkit-box",WebkitLineClamp:1,WebkitBoxOrient:"vertical",overflow:"hidden",marginBottom:6}}>{a.body}</p>
                    </div>
                    <div style={s.cardMeta}>
                      <MegaIcon />
                      <span>{isPending?"Submitted by":"Posted by"} <strong style={{color:"#3a4a5a"}}>{a.submittedBy||a.postedBy||"Staff"}</strong></span>
                      <span style={{color:"#d0dae5"}}>·</span>
                      <span>{formatDate(a.createdAt)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",paddingTop:12,paddingBottom:8,flexShrink:0}}>
              <span style={{fontSize:12,color:"#9aabb8"}}>
                Page {page} of {totalPages} · {visibleAnnouncements.length} total
              </span>
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1}
                  style={{padding:"6px 14px",border:"1.5px solid #e2eaf0",borderRadius:50,fontSize:12,fontWeight:600,cursor:page===1?"not-allowed":"pointer",color:page===1?"#c0ccd8":"#1e3a5f",backgroundColor:"#fff",fontFamily:"'DM Sans',sans-serif",opacity:page===1?0.5:1}}>
                  ← Prev
                </button>
                {Array.from({length:totalPages},(_,i)=>i+1).filter(p=>p===1||p===totalPages||Math.abs(p-page)<=1).reduce((acc,p,i,arr)=>{
                  if(i>0&&arr[i-1]!==p-1) acc.push("…");
                  acc.push(p); return acc;
                },[]).map((p,i)=>
                  p==="…"
                    ?<span key={`e${i}`} style={{padding:"6px 4px",fontSize:12,color:"#9aabb8"}}>…</span>
                    :<button key={p} onClick={()=>setPage(p)}
                      style={{width:32,height:32,border:`1.5px solid ${page===p?"#1e3a5f":"#e2eaf0"}`,borderRadius:50,fontSize:12,fontWeight:600,cursor:"pointer",color:page===p?"#fff":"#1e3a5f",backgroundColor:page===p?"#1e3a5f":"#fff",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"}}>
                      {p}
                    </button>
                )}
                <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages}
                  style={{padding:"6px 14px",border:"1.5px solid #e2eaf0",borderRadius:50,fontSize:12,fontWeight:600,cursor:page===totalPages?"not-allowed":"pointer",color:page===totalPages?"#c0ccd8":"#1e3a5f",backgroundColor:"#fff",fontFamily:"'DM Sans',sans-serif",opacity:page===totalPages?0.5:1}}>
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Post Modal */}
      {modal && (
        <div style={s.overlay} onClick={()=>setModal(false)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>New Announcement</div>
                <div style={s.modalSub}>
                  {navMode==="admin"?"All residents will receive a notification":"Will be submitted for captain's approval"}
                </div>
              </div>
              <button style={s.closeBtn} onClick={()=>setModal(false)}><CloseIcon /></button>
            </div>
            <div style={s.modalBody}>
              {error && <div style={s.errorBox}>⚠️ {error}</div>}
              <div>
                <div style={s.label}>Title <span style={{color:"#e05252"}}></span></div>
                <input style={inp} className="modal-input" value={form.title} onChange={set("title")} placeholder="e.g. Community Clean-up Drive on Saturday" />
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div>
                  <div style={s.label}>Category <span style={{color:"#e05252"}}></span></div>
                  <select style={inp} className="modal-input" value={form.category} onChange={set("category")}>
                    {CATEGORIES.map(c=><option key={c}>{c}</option>)}
                  </select>
                </div>
                <div style={{display:"flex",alignItems:"flex-end",paddingBottom:2}}>
                  <label style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer",userSelect:"none"}}>
                    <input type="checkbox" checked={form.pinned} onChange={e=>setForm(p=>({...p,pinned:e.target.checked}))}
                      style={{width:17,height:17,accentColor:"#1e3a5f",cursor:"pointer"}} />
                    <span style={{fontSize:13,fontWeight:600,color:"#3a4a5a"}}>📌 Pin to top</span>
                  </label>
                </div>
              </div>
              <div>
                <div style={s.label}>Message <span style={{color:"#e05252"}}></span></div>
                <textarea style={{...inp,minHeight:110,resize:"vertical"}} className="modal-input"
                  value={form.body} onChange={set("body")} placeholder="Write your announcement here…" />
              </div>
              {(form.title||form.body) && (
                <div style={s.previewBox}>
                  <div style={s.previewLabel}>Preview</div>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                    <span style={{fontSize:12,fontWeight:700,padding:"2px 10px",borderRadius:20,backgroundColor:CAT_BG[form.category],color:CAT_COLORS[form.category]}}>{form.category}</span>
                    {form.pinned && <span style={{fontSize:11,color:"#92400e"}}>📌 Pinned</span>}
                  </div>
                  <div style={{fontSize:14,fontWeight:700,color:"#1a1a2e",marginBottom:4}}>{form.title||"Title"}</div>
                  <div style={{fontSize:13,color:"#4a5a6a",lineHeight:1.6}}>{form.body||"Message…"}</div>
                  <div style={{marginTop:8,fontSize:11,color:"#8a9ab0"}}>📢 "📢 {form.title}" will be sent to all residents</div>
                </div>
              )}
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setModal(false)}>Cancel</button>
              <button style={{...s.primaryBtn,opacity:saving?0.6:1}} disabled={saving} onClick={handlePost}>
                {saving?(navMode==="admin"?"Publishing…":"Submitting…"):<><PlusIcon />{navMode==="admin"?" Post & Notify All":" Submit for Approval"}</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Captain Review Modal */}
      {reviewItem && (
        <div style={s.overlay} onClick={()=>{setReviewItem(null);setRejectNote("");}}>
          <div style={{...s.modal,maxWidth:540}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>Review Announcement</div>
                <div style={s.modalSub}>Submitted by {reviewItem.submittedBy||"Staff"}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>{setReviewItem(null);setRejectNote("");}}><CloseIcon /></button>
            </div>
            <div style={s.modalBody}>
              <div style={s.previewBox}>
                <div style={{display:"flex",gap:6,marginBottom:8}}>
                  <span style={{fontSize:12,fontWeight:700,padding:"2px 10px",borderRadius:20,backgroundColor:CAT_BG[reviewItem.category],color:CAT_COLORS[reviewItem.category]}}>{reviewItem.category}</span>
                  {reviewItem.pinned && <span style={{fontSize:11,color:"#92400e"}}>📌 Pinned</span>}
                </div>
                <div style={{fontSize:16,fontWeight:700,color:"#1a1a2e",marginBottom:6}}>{reviewItem.title}</div>
                <div style={{fontSize:13,color:"#4a5a6a",lineHeight:1.7}}>{reviewItem.body}</div>
                <div style={{marginTop:10,fontSize:11,color:"#8a9ab0"}}>Submitted {formatDate(reviewItem.createdAt)}</div>
              </div>
              <div>
                <div style={s.label}>Rejection Reason <span style={{color:"#9aabb8"}}>(required if rejecting)</span></div>
                <textarea
                  style={{...inp,minHeight:90,resize:"vertical"}}
                  className="modal-input"
                  placeholder="State your reason for rejecting this announcement…"
                  value={rejectNote}
                  onChange={e=>setRejectNote(e.target.value)}
                />
              </div>
            </div>
            <div style={{...s.modalFooter,gap:10}}>
              <button style={{...s.primaryBtn,backgroundColor:"#059669",flex:1,justifyContent:"center",opacity:reviewing?0.6:1}}
                disabled={reviewing} onClick={()=>handleApprove(reviewItem)}>
                {reviewing?"…":"✅ Approve & Publish"}
              </button>
              <button style={{...s.primaryBtn,backgroundColor:rejectNote.trim()?"#dc2626":"#f87171",flex:1,justifyContent:"center",opacity:reviewing?0.6:1}}
                disabled={reviewing} onClick={()=>{
                  if(!rejectNote.trim()){alert("Please enter a rejection reason.");return;}
                  handleReject(reviewItem);
                }}>
                {reviewing?"…":"❌ Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Announcement Modal */}
      {viewItem && (
        <div style={s.overlay} onClick={()=>setViewItem(null)}>
          <div style={{...s.modal,maxWidth:560}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginBottom:8}}>
                  <span style={{...s.catBadge,backgroundColor:CAT_BG[viewItem.category]||"#dce8f0",color:CAT_COLORS[viewItem.category]||"#1e3a5f",fontSize:12}}>
                    {viewItem.category}
                  </span>
                  {viewItem.pinned&&<span style={s.pinnedBadge}><PinIcon/> Pinned</span>}
                  <span style={{
                    ...s.statusPill,fontSize:12,
                    backgroundColor:(viewItem.status==="pending_approval")?"#fef3c7":(viewItem.status==="rejected")?"#fee2e2":"#d1fae5",
                    color:(viewItem.status==="pending_approval")?"#92400e":(viewItem.status==="rejected")?"#991b1b":"#065f46",
                  }}>
                    {viewItem.status==="pending_approval"?"⏳ Pending":viewItem.status==="rejected"?"❌ Rejected":"✅ Published"}
                  </span>
                </div>
                <div style={{fontSize:18,fontWeight:700,color:"#0f172a",lineHeight:1.3}}>{viewItem.title}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>setViewItem(null)}><CloseIcon/></button>
            </div>
            <div style={s.modalBody}>
              <p style={{fontSize:14,color:"#4a5a6a",lineHeight:1.75,margin:0,whiteSpace:"pre-wrap"}}>{viewItem.body}</p>
              {viewItem.status==="rejected"&&viewItem.rejectionNote&&(
                <div style={s.rejectionBox}>
                  <strong>Rejection reason:</strong> {viewItem.rejectionNote}
                </div>
              )}
              <div style={{display:"flex",flexWrap:"wrap",gap:14,paddingTop:12,borderTop:"1px solid #f0f4f8",fontSize:12,color:"#9aabb8"}}>
                <span>
                  {(viewItem.status==="pending_approval")?"Submitted by":"Posted by"}{" "}
                  <strong style={{color:"#4a5a6a"}}>{viewItem.submittedBy||viewItem.postedBy||"Staff"}</strong>
                </span>
                <span>· {formatDate(viewItem.createdAt)}</span>
                {viewItem.approvedBy&&<span>· Approved by <strong style={{color:"#4a5a6a"}}>{viewItem.approvedBy}</strong></span>}
              </div>
            </div>
            <div style={{...s.modalFooter,justifyContent:"flex-end"}}>
              <button style={s.cancelBtn} onClick={()=>setViewItem(null)}>Close</button>
              {navMode==="admin"&&viewItem.status==="pending_approval"&&(
                <button style={s.primaryBtn} onClick={()=>{setViewItem(null);setReviewItem(viewItem);setRejectNote("");}}>
                  Review
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {delId && (
        <div style={s.overlay} onClick={()=>setDelId(null)}>
          <div style={{...s.modal,maxWidth:360}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalBody}>
              <div style={{textAlign:"center",padding:"8px 0 4px"}}>
                <div style={{fontSize:44,marginBottom:10}}>🗑️</div>
                <div style={{fontSize:17,fontWeight:700,color:"#1a1a2e",marginBottom:8}}>Delete Announcement?</div>
                <div style={{fontSize:13,color:"#6a7a8a",lineHeight:1.6}}>This will permanently remove the announcement. Residents will no longer see it.</div>
              </div>
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setDelId(null)}>Cancel</button>
              <button style={{...s.primaryBtn,backgroundColor:"#dc2626"}} onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const inp = {
  width:"100%", padding:"11px 14px", border:"1.5px solid #e2e8f0", borderRadius:10,
  fontSize:14, fontFamily:"'DM Sans',sans-serif", outline:"none",
  boxSizing:"border-box", backgroundColor:"#f8fafc", color:"#1a1a2e",
  transition:"border-color 0.2s", display:"block",
};

const s = {
  page:        { display:"flex", height:"100vh", fontFamily:"'DM Sans',sans-serif", backgroundColor:"#f0f4f8", overflow:"hidden" },
  main:        { flex:1, display:"flex", flexDirection:"column", overflow:"hidden", minWidth:0 },
  header:      { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"20px 32px 10px", flexShrink:0 },
  headerTitle: { fontSize:"clamp(22px,2vw,30px)", fontWeight:800, color:"#0f172a", margin:"0 0 3px", letterSpacing:"-0.5px" },
  headerSub:   { fontSize:"clamp(13px,1vw,15px)", color:"#7a8a9a", margin:0 },
  headerRight: { display:"flex", alignItems:"center", gap:10, flexShrink:0 },
  addBtn:      { display:"flex", alignItems:"center", gap:6, padding:"9px 18px", backgroundColor:"#1e3a5f", color:"#fff", border:"none", borderRadius:50, fontSize:13, fontWeight:600, cursor:"pointer", fontFamily:"'DM Sans',sans-serif", transition:"all 0.2s", whiteSpace:"nowrap", height:38 },
  iconBtn:     { width:38, height:38, borderRadius:"50%", border:"1.5px solid #dce8f0", background:"#fff", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#4a5a6a", position:"relative", transition:"all 0.2s" },
  badge:       { position:"absolute", top:1, right:1, width:16, height:16, borderRadius:"50%", backgroundColor:"#dc2626", color:"#fff", fontSize:9, fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center" },
  avatar:      { width:38, height:38, borderRadius:"50%", backgroundColor:"#1e3a5f", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700 },
  notifPanel:  { position:"absolute", top:"calc(100% + 8px)", right:0, width:310, maxHeight:360, overflowY:"auto", backgroundColor:"#fff", borderRadius:14, boxShadow:"0 8px 32px rgba(15,25,40,0.16)", zIndex:999, border:"1px solid #e8eff5" },
  notifHdr:    { padding:"12px 16px 10px", borderBottom:"1px solid #eef3f7", display:"flex", justifyContent:"space-between", alignItems:"center" },
  breadcrumb:  { display:"flex", alignItems:"center", gap:5, padding:"0 clamp(20px,2.8vw,44px) clamp(6px,0.8vh,10px)", flexShrink:0 },
  breadLink:   { fontSize:13, color:"#1e3a5f", fontWeight:500, cursor:"pointer" },
  breadSep:    { fontSize:13, color:"#b0bec8" },
  breadCur:    { fontSize:13, color:"#8a9ab0" },

  // Stat cards as filter
  statGrid:    { display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, padding:"clamp(8px,1vh,12px) clamp(20px,2.8vw,44px) clamp(10px,1.2vh,14px)", flexShrink:0 },
  statCard:    { position:"relative", borderRadius:16, padding:"clamp(14px,1.6vh,18px) clamp(14px,1.4vw,18px)", cursor:"pointer", fontFamily:"'DM Sans',sans-serif", textAlign:"left", transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)", overflow:"hidden", display:"flex", flexDirection:"column" },

  listWrap:    { flex:1, display:"flex", flexDirection:"column", overflow:"hidden", padding:"0 clamp(20px,2.8vw,44px)" },
  listHeader:  { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10, flexShrink:0 },
  listTitle:   { fontSize:"clamp(14px,1vw,16px)", fontWeight:700, color:"#1a1a2e" },
  listCount:   { fontSize:12, color:"#9aabb8", fontWeight:500 },
  list:        { flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:10, paddingBottom:24 },

  card:        { backgroundColor:"#fff", borderRadius:14, padding:"clamp(14px,1.6vh,18px) clamp(16px,1.6vw,20px)", display:"flex", border:"1.5px solid #e8eff5", transition:"box-shadow 0.2s, transform 0.2s", animation:"fadeSlideIn 0.3s ease both", overflow:"hidden", minHeight:130 },
  cardContent: { flex:1, minWidth:0, display:"flex", flexDirection:"column", justifyContent:"space-between" },
  cardTopRow:  { display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10, marginBottom:8 },
  catBadge:    { fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20, letterSpacing:"0.03em" },
  pinnedBadge: { display:"inline-flex", alignItems:"center", gap:3, fontSize:11, fontWeight:600, padding:"3px 9px", borderRadius:20, backgroundColor:"#fef3c7", color:"#92400e" },
  statusPill:  { fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20 },
  cardTitle:   { fontSize:"clamp(14px,1.1vw,16px)", fontWeight:700, color:"#0f172a", margin:"0 0 5px" },
  cardBody:    { fontSize:"clamp(12px,0.9vw,14px)", color:"#5a6a7a", lineHeight:1.65, margin:"0 0 10px" },
  rejectionBox:{ backgroundColor:"#fff5f5", border:"1px solid #fecaca", borderRadius:8, padding:"8px 12px", marginBottom:8, fontSize:13, color:"#991b1b" },
  cardMeta:    { display:"flex", alignItems:"center", gap:6, fontSize:"clamp(11px,0.8vw,12px)", color:"#9aabb8" },
  reviewBtn:   { padding:"7px 16px", backgroundColor:"#1e3a5f", color:"#fff", border:"none", borderRadius:50, fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"'DM Sans',sans-serif", whiteSpace:"nowrap", transition:"all 0.2s" },
  delBtn:      { width:30, height:30, borderRadius:"50%", backgroundColor:"#fee2e2", color:"#dc2626", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.2s" },

  empty:       { display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"60px 20px", textAlign:"center" },
  emptyTitle:  { fontSize:"clamp(15px,1.2vw,18px)", fontWeight:700, color:"#3a4a5a", marginBottom:6 },
  emptySub:    { fontSize:"clamp(12px,0.9vw,14px)", color:"#8a9ab0", maxWidth:340, lineHeight:1.6 },

  overlay:     { position:"fixed", inset:0, backgroundColor:"rgba(15,25,40,0.55)", backdropFilter:"blur(4px)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:200, padding:20 },
  modal:       { backgroundColor:"#fff", borderRadius:20, width:"100%", maxWidth:560, maxHeight:"90vh", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 20px 60px rgba(15,25,40,0.28)" },
  modalHdr:    { display:"flex", justifyContent:"space-between", alignItems:"flex-start", padding:"20px 24px 14px", borderBottom:"1px solid #eef3f7", flexShrink:0 },
  modalTitle:  { fontSize:"clamp(16px,1.3vw,20px)", fontWeight:700, color:"#0f172a", marginBottom:2 },
  modalSub:    { fontSize:13, color:"#8a9ab0" },
  closeBtn:    { width:34, height:34, borderRadius:"50%", background:"#f0f4f8", border:"none", color:"#5a6a7a", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 },
  modalBody:   { overflowY:"auto", padding:"18px 24px", display:"flex", flexDirection:"column", gap:14, flex:1 },
  modalFooter: { display:"flex", gap:10, padding:"14px 24px", borderTop:"1px solid #eef3f7", flexShrink:0, justifyContent:"flex-end" },
  label:       { fontSize:11, fontWeight:700, color:"#5a6a7a", textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:5 },
  primaryBtn:  { display:"flex", alignItems:"center", gap:6, padding:"10px clamp(18px,1.8vw,24px)", backgroundColor:"#1e3a5f", color:"#fff", border:"none", borderRadius:50, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:"'DM Sans',sans-serif", transition:"all 0.2s" },
  cancelBtn:   { padding:"10px 20px", backgroundColor:"#f0f4f8", color:"#5a6a7a", border:"none", borderRadius:50, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:"'DM Sans',sans-serif" },
  errorBox:    { backgroundColor:"#fee2e2", border:"1px solid #fca5a5", borderRadius:10, padding:"10px 14px", fontSize:13, color:"#991b1b", fontWeight:500 },
  previewBox:  { backgroundColor:"#f5f8fb", borderRadius:12, padding:"14px 16px", border:"1px solid #e2eaf0" },
  previewLabel:{ fontSize:10, fontWeight:800, color:"#8a9ab0", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:8 },
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeSlideIn {
    from { opacity:0; transform:translateY(8px); }
    to   { opacity:1; transform:translateY(0); }
  }
  .add-btn:hover    { background: #16304f !important; box-shadow: 0 4px 14px rgba(30,58,95,0.35) !important; }
  .del-btn:hover    { background: #fecaca !important; }
  .review-btn:hover { background: #16304f !important; }
  .icon-btn:hover   { border-color: #1e3a5f !important; background: #f0f6ff !important; }
  .ann-card:hover   { box-shadow: 0 4px 20px rgba(30,58,95,0.1) !important; transform: translateY(-1px) !important; }
  .modal-input:focus { border-color: #1e3a5f !important; background: #fff !important; }
  .date-filter-input:focus { border-color:#1e3a5f !important; outline:none; }
  .date-filter-input { color-scheme: light; }
  .stat-card:hover  { transform: translateY(-3px) !important; }
  * { box-sizing: border-box; }
  ::-webkit-scrollbar { width: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: #d0dae5; border-radius: 10px; }
`;