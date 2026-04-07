import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, query, where, updateDoc, doc } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const ArrowIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>);
const CloseIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);

export default function Forms({ onNavigate, user = {} }) {
  const [showGate,       setShowGate]       = useState(false);
  const [certs,          setCerts]          = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [notifications,  setNotifications]  = useState([]);
  const [showNotifs,     setShowNotifs]      = useState(false);
  const [seenBroadcasts, setSeenBroadcasts] = useState(()=>{
    try{return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]"));}catch{return new Set();}
  });

  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "?";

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
    const unsub=onSnapshot(collection(db,"certificates"),snap=>{setCerts(snap.docs.map(d=>({id:d.id,...d.data()})));setLoading(false);});
    return()=>unsub();
  },[]);

  const available   = certs.filter(c=>c.available!==false);
  const unavailable = certs.filter(c=>c.available===false);

  const handleCardClick = (cert) => {
    if(!user.verified){setShowGate(true);return;}
    const n=cert.name.toLowerCase();
    if(n.includes("indigency")||n.includes("indigent"))onNavigate("form-indigency");
    else if(n.includes("clearance"))onNavigate("form-clearance");
    else if(n.includes("business"))onNavigate("form-business");
    else onNavigate("form-clearance");
  };

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="Forms"
        userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Official Clearances</h1>
            <p style={s.headerSub}>Select a document to start your online application</p>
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

        {/* Content */}
        {loading?(
          <div style={s.centerMsg}><div style={{fontSize:36,marginBottom:10}}>⏳</div><div style={s.msgTitle}>Loading certificates…</div></div>
        ):certs.length===0?(
          <div style={s.centerMsg}>
            <div style={{fontSize:48,marginBottom:12}}>📋</div>
            <div style={s.msgTitle}>No certificates available yet</div>
            <div style={s.msgSub}>The barangay staff will publish available certificates soon.</div>
          </div>
        ):(
          <div style={s.content}>

            {/* Available */}
            {available.length>0&&(
              <>
                <div style={s.sectionLabel}>
                  <span style={{width:3,height:14,borderRadius:2,backgroundColor:"#1e3a5f",display:"inline-block",marginRight:8,verticalAlign:"middle"}}/>
                  Available
                </div>
                <div style={s.grid}>
                  {available.map((cert,idx)=>(
                    <button key={cert.id} style={{...s.card,animationDelay:`${idx*60}ms`}} className="form-card" onClick={()=>handleCardClick(cert)}>
                      {/* Banner */}
                      <div style={{height:200,background:`linear-gradient(135deg,${cert.color||"#1e3a5f"}f0,${cert.color||"#1e3a5f"}88)`,display:"flex",alignItems:"center",justifyContent:"center",position:"relative",flexShrink:0}}>
                        <div style={{width:110,height:110,borderRadius:28,backgroundColor:"rgba(255,255,255,0.18)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:58}}>
                          {cert.icon||"📄"}
                        </div>
                      </div>
                      {/* Body */}
                      <div style={{padding:"22px 24px 24px",display:"flex",flexDirection:"column",flex:1}}>
                        <div style={{fontSize:18,fontWeight:700,color:"#0f172a",marginBottom:8,lineHeight:1.3}}>{cert.name}</div>
                        <div style={{fontSize:14,color:"#7a8a9a",lineHeight:1.65,marginBottom:cert.requirements?12:16,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{cert.desc||"No description."}</div>
                        {cert.requirements&&(
                          <div style={{backgroundColor:"#f8fafc",borderRadius:10,padding:"10px 14px",marginBottom:14,border:"1px solid #f0f4f8",flex:1}}>
                            <div style={{fontSize:10,fontWeight:800,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:8}}>Requirements</div>
                            <div style={{display:"flex",flexDirection:"column",gap:5}}>
                              {cert.requirements.split(",").map(r=>r.trim()).filter(Boolean).map((r,i)=>(
                                <div key={i} style={{display:"flex",alignItems:"flex-start",gap:7,fontSize:12,color:"#4a5a6a",lineHeight:1.5}}>
                                  <span style={{width:5,height:5,borderRadius:"50%",backgroundColor:"#1e3a5f",flexShrink:0,marginTop:5}}/>
                                  {r}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {!cert.requirements&&<div style={{flex:1}}/>}
                        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                          {cert.processingDays>0&&<span style={{...s.metaChip,backgroundColor:(cert.color||"#1e3a5f")+"14",color:cert.color||"#1e3a5f"}}>🕐 {cert.processingDays} day{cert.processingDays!==1?"s":""}</span>}
                          <span style={{...s.metaChip,backgroundColor:(cert.color||"#1e3a5f")+"14",color:cert.color||"#1e3a5f"}}>{cert.fee>0?`💰 ₱${cert.fee}`:"💰 Free"}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Unavailable */}
            {unavailable.length>0&&(
              <>
                <div style={{...s.sectionLabel,marginTop:28}}>
                  <span style={{width:3,height:14,borderRadius:2,backgroundColor:"#9aabb8",display:"inline-block",marginRight:8,verticalAlign:"middle"}}/>
                  Currently Unavailable
                </div>
                <div style={s.grid}>
                  {unavailable.map((cert,idx)=>(
                    <div key={cert.id} style={{...s.cardDisabled,animationDelay:`${idx*60}ms`}}>
                      <div style={{height:200,background:"linear-gradient(135deg,#c8d4de,#b0bec8)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                        <div style={{width:110,height:110,borderRadius:28,backgroundColor:"rgba(255,255,255,0.18)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:58,opacity:0.5}}>
                          {cert.icon||"📄"}
                        </div>
                      </div>
                      <div style={{padding:"22px 24px 24px",display:"flex",flexDirection:"column",flex:1}}>
                        <div style={{fontSize:18,fontWeight:700,color:"#9aabb8",marginBottom:8}}>{cert.name}</div>
                        <div style={{fontSize:14,color:"#b0bec8",lineHeight:1.65,marginBottom:16,flex:1,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{cert.desc||"No description."}</div>
                        <span style={{fontSize:12,fontWeight:700,padding:"5px 14px",borderRadius:20,backgroundColor:"#e8edf2",color:"#9aabb8",alignSelf:"flex-start"}}>Unavailable</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Verification gate modal */}
      {showGate&&(
        <div style={{position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20}} onClick={()=>setShowGate(false)}>
          <div style={{backgroundColor:"#fff",borderRadius:22,padding:"36px 32px",width:"100%",maxWidth:400,textAlign:"center",boxShadow:"0 24px 64px rgba(15,25,40,0.28)",display:"flex",flexDirection:"column",alignItems:"center",gap:14,fontFamily:"'DM Sans',sans-serif"}} onClick={e=>e.stopPropagation()}>
            <div style={{width:68,height:68,borderRadius:"50%",backgroundColor:"#fef3c7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:30}}>🔒</div>
            <div style={{fontSize:20,fontWeight:700,color:"#0f172a"}}>Account Not Verified</div>
            <p style={{fontSize:14,color:"#6a7a8a",lineHeight:1.7,margin:0}}>
              You need to verify your account before requesting certificates. Please submit a valid government-issued ID from your profile.
            </p>
            <div style={{display:"flex",gap:10,width:"100%",marginTop:4}}>
              <button style={{flex:1,padding:"10px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}} onClick={()=>setShowGate(false)}>Cancel</button>
              <button style={{flex:2,padding:"10px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}} onClick={()=>{setShowGate(false);onNavigate("profile");}}>Go to Profile →</button>
            </div>
          </div>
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

  breadcrumb:  {display:"flex",alignItems:"center",gap:5,padding:"0 32px 12px",flexShrink:0},
  breadLink:   {fontSize:13,color:"#1e3a5f",fontWeight:500,cursor:"pointer"},
  breadSep:    {fontSize:13,color:"#b0bec8"},
  breadCur:    {fontSize:13,color:"#8a9ab0"},

  content:     {flex:1,overflowY:"auto",padding:"0 32px 28px",minHeight:0},
  sectionLabel:{fontSize:11,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:12,display:"flex",alignItems:"center"},

  grid:        {display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:18,alignContent:"start",alignItems:"stretch"},

  card:        {display:"flex",flexDirection:"column",backgroundColor:"#fff",borderRadius:20,border:"1px solid #e8eff5",boxShadow:"0 2px 12px rgba(30,58,95,0.08)",cursor:"pointer",textAlign:"left",overflow:"hidden",transition:"all 0.22s",padding:0,width:"100%",animation:"fadeUp 0.3s ease both"},
  cardDisabled:{display:"flex",flexDirection:"column",backgroundColor:"#fff",borderRadius:20,border:"1px solid #f0f4f8",overflow:"hidden",opacity:0.6,animation:"fadeUp 0.3s ease both"},

  metaChip:    {fontSize:12,fontWeight:600,padding:"5px 13px",borderRadius:20,backgroundColor:"#f0f4f8",color:"#5a6a7a"},

  centerMsg:   {flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",textAlign:"center",padding:40},
  msgTitle:    {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#3a4a5a",marginBottom:8},
  msgSub:      {fontSize:"clamp(12px,0.9vw,14px)",color:"#8a9ab0",maxWidth:360,lineHeight:1.6},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
  .icon-btn:hover  {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .form-card:hover {transform:translateY(-3px)!important;box-shadow:0 8px 24px rgba(30,58,95,0.13)!important;border-color:#c8d8e8!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;