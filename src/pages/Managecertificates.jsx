import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, addDoc, updateDoc, doc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const PlusIcon  = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);
const CloseIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const EditIcon  = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>);

const CERT_ICONS = ["📄","📋","🪪","🏠","💼","🎓","🏥","⚖️","🔖","📑","🗂️","✅"];
const COLORS = ["#1e3a5f","#8b5cf6","#059669","#d97706","#dc2626","#0891b2","#7c3aed","#be185d"];

const EMPTY = { name:"", desc:"", processingDays:"", fee:"", requirements:"", icon:"📄", color:"#1e3a5f", available:true };

const inp = { width:"100%", padding:"10px 13px", border:"1.5px solid #e2e8f0", borderRadius:10, fontSize:13, fontFamily:"'DM Sans',sans-serif", outline:"none", boxSizing:"border-box", backgroundColor:"#f8fafc", color:"#0f172a", transition:"border-color 0.2s" };
const ta  = { ...inp, resize:"vertical", minHeight:76 };

const MF = ({label,required,children}) => (
  <div style={{display:"flex",flexDirection:"column",gap:5}}>
    <label style={{fontSize:10,fontWeight:700,color:"#5a6a7a",textTransform:"uppercase",letterSpacing:"0.07em"}}>
      {label}{required&&<span style={{color:"#e05252"}}> *</span>}
    </label>
    {children}
  </div>
);

const SectionLabel = ({children}) => (
  <div style={{fontSize:10,fontWeight:800,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.1em",paddingBottom:4,borderBottom:"1px solid #f0f4f8",marginBottom:2}}>
    {children}
  </div>
);

export default function ManageCertificates({ onNavigate, user = {} }) {
  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "ST";
  const navMode  = user._navMode || "staff";

  const [certs,      setCerts]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [modal,      setModal]      = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form,       setForm]       = useState(EMPTY);
  const [saving,     setSaving]     = useState(false);
  const [toggling,   setToggling]   = useState({});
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
    const unsub=onSnapshot(collection(db,"certificates"),snap=>{setCerts(snap.docs.map(d=>({id:d.id,...d.data()})));setLoading(false);});
    return()=>unsub();
  },[]);

  const openAdd  = () => { setForm(EMPTY); setEditTarget(null); setModal(true); };
  const openEdit = (c) => {
    setForm({name:c.name,desc:c.desc||"",processingDays:String(c.processingDays||""),fee:String(c.fee||""),requirements:c.requirements||"",icon:c.icon||"📄",color:c.color||"#1e3a5f",available:c.available!==false});
    setEditTarget(c); setModal(true);
  };

  const handleSave=async()=>{
    setSaving(true);
    const payload={name:form.name.trim(),desc:form.desc.trim(),processingDays:Number(form.processingDays)||0,fee:Number(form.fee)||0,requirements:form.requirements.trim(),icon:form.icon,color:form.color,available:form.available};
    try{
      if(editTarget)await updateDoc(doc(db,"certificates",editTarget.id),payload);
      else await addDoc(collection(db,"certificates"),{...payload,createdAt:serverTimestamp()});
    }catch(e){console.error(e);}
    setSaving(false); setModal(false);
  };

  const toggleAvailable=async cert=>{
    setToggling(p=>({...p,[cert.id]:true}));
    try{await updateDoc(doc(db,"certificates",cert.id),{available:!cert.available});}catch(e){console.error(e);}
    setToggling(p=>({...p,[cert.id]:false}));
  };

  const set    = k => e  => setForm(f=>({...f,[k]:e.target.value}));
  const setVal = (k,v)   => setForm(f=>({...f,[k]:v}));
  const isValid = form.name.trim();

  const totalAvail   = certs.filter(c=>c.available!==false).length;
  const totalUnavail = certs.filter(c=>c.available===false).length;

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar navMode={navMode} onNavigate={onNavigate} activePage="Certificates"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Manage Certificates</h1>
            <p style={s.headerSub}>Add and manage certificate types shown to residents</p>
          </div>
          <div style={s.headerRight}>
            <button style={s.addBtn} className="add-btn" onClick={openAdd}><PlusIcon/> Add Certificate</button>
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

        {/* Stat cards — 3 columns matching system pattern */}
        <div style={s.statGrid}>
          {[
            {label:"Total",       val:certs.length,  accent:"#1e3a5f", bg:"#eef3f9",  icon:"📋"},
            {label:"Available",   val:totalAvail,    accent:"#059669", bg:"#ecfdf5",  icon:"✅"},
            {label:"Unavailable", val:totalUnavail,  accent:"#dc2626", bg:"#fff5f5",  icon:"⚠️"},
          ].map((st,idx)=>(
            <div key={st.label} style={{...s.statCard,backgroundColor:st.bg,animationDelay:`${idx*60}ms`}} className="stat-anim">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                <div style={{width:36,height:36,borderRadius:10,backgroundColor:st.accent+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>{st.icon}</div>
                <div style={{fontSize:"clamp(26px,2.2vw,34px)",fontWeight:800,color:st.accent,lineHeight:1}}>{st.val}</div>
              </div>
              <div style={{fontSize:12,fontWeight:700,color:"#6a7a8a",marginTop:10,textTransform:"uppercase",letterSpacing:"0.05em"}}>{st.label}</div>
            </div>
          ))}
        </div>

        {/* Certificate cards grid */}
        <div style={s.grid}>
          {loading?(
            <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
          ):certs.length===0?(
            <div style={s.empty}>
              <div style={{fontSize:48,marginBottom:12}}>📋</div>
              <div style={s.emptyTitle}>No certificates yet</div>
              <div style={s.emptySub}>Click "Add Certificate" to create the first one. It will immediately appear in the resident Forms page.</div>
              <button style={{...s.addBtn,marginTop:18}} onClick={openAdd}><PlusIcon/> Add First Certificate</button>
            </div>
          ):certs.map((c,idx)=>(
            <div key={c.id}
              style={{...s.card, opacity:c.available===false?0.75:1, animationDelay:`${idx*50}ms`}}
              className="cert-card">
              {/* Accent top bar */}
              <div style={{height:5,backgroundColor:c.color||"#1e3a5f",borderRadius:"16px 16px 0 0"}}/>
              <div style={s.cardBody}>
                {/* Header row */}
                <div style={{display:"flex",alignItems:"flex-start",gap:12,marginBottom:10}}>
                  <div style={{width:46,height:46,borderRadius:12,backgroundColor:(c.color||"#1e3a5f")+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,flexShrink:0}}>
                    {c.icon||"📄"}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:3}}>
                      <div style={{fontSize:15,fontWeight:700,color:"#0f172a"}}>{c.name}</div>
                      {c.available===false
                        ?<span style={{fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:20,backgroundColor:"#fee2e2",color:"#dc2626"}}>Unavailable</span>
                        :<span style={{fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:20,backgroundColor:"#d1fae5",color:"#059669"}}>Available</span>}
                    </div>
                    <div style={{fontSize:12,color:"#7a8a9a",lineHeight:1.55,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>
                      {c.desc||"No description."}
                    </div>
                  </div>
                </div>

                {/* Meta chips */}
                <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
                  {c.processingDays>0&&<span style={s.metaChip}>🕐 {c.processingDays} day{c.processingDays!==1?"s":""}</span>}
                  <span style={s.metaChip}>{c.fee>0?`💰 ₱${c.fee}`:"💰 Free"}</span>
                </div>

                {/* Requirements */}
                {c.requirements&&(
                  <div style={{backgroundColor:"#f8fafc",borderRadius:10,padding:"9px 12px",marginBottom:10,border:"1px solid #f0f4f8"}}>
                    <div style={{fontSize:10,fontWeight:800,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>Requirements</div>
                    <div style={{fontSize:12,color:"#4a5a6a",lineHeight:1.6}}>{c.requirements}</div>
                  </div>
                )}

                {/* Actions */}
                <div style={{display:"flex",gap:8}}>
                  <button style={s.editBtn} className="edit-btn" onClick={()=>openEdit(c)}>
                    <EditIcon/> Edit
                  </button>
                  <button
                    style={{...s.toggleBtn,
                      backgroundColor:c.available===false?"#d1fae5":"#fee2e2",
                      color:c.available===false?"#059669":"#dc2626"}}
                    className="toggle-btn"
                    disabled={toggling[c.id]}
                    onClick={()=>toggleAvailable(c)}>
                    {toggling[c.id]?"…":c.available===false?"✓ Mark Available":"✕ Mark Unavailable"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modal&&(
        <div style={s.overlay} onClick={()=>setModal(false)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>{editTarget?"Edit Certificate":"Add New Certificate"}</div>
                <div style={{fontSize:13,color:"#8a9ab0"}}>{editTarget?"Update certificate details":"Residents will see this in their Forms page"}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>setModal(false)}><CloseIcon/></button>
            </div>

            {/* Live preview */}
            <div style={{display:"flex",alignItems:"center",gap:14,padding:"12px 24px",backgroundColor:"#f8fafc",borderBottom:"1px solid #eef3f7",flexShrink:0}}>
              <div style={{width:44,height:44,borderRadius:12,backgroundColor:(form.color||"#1e3a5f")+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>{form.icon}</div>
              <div>
                <div style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>{form.name||"Certificate Name"}</div>
                <div style={{fontSize:12,color:"#8a9ab0"}}>{form.available?"Available":"Unavailable"} · {form.processingDays||"?"} days · {form.fee?`₱${form.fee}`:"Free"}</div>
              </div>
              <div style={{flex:1}}/>
              <div style={{width:5,height:44,borderRadius:4,backgroundColor:form.color||"#1e3a5f"}}/>
            </div>

            <div style={s.modalBody}>
              <SectionLabel>Basic Info</SectionLabel>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <MF label="Certificate Name" required><input style={inp} className="modal-input" value={form.name} onChange={set("name")} placeholder="e.g. Barangay Clearance"/></MF>
                <MF label="Availability"><select style={inp} className="modal-input" value={form.available} onChange={e=>setVal("available",e.target.value==="true")}><option value="true">Available</option><option value="false">Unavailable</option></select></MF>
                <MF label="Processing Days"><input style={inp} className="modal-input" type="number" min="0" value={form.processingDays} onChange={set("processingDays")} placeholder="e.g. 3"/></MF>
                <MF label="Fee (₱)"><input style={inp} className="modal-input" type="number" min="0" value={form.fee} onChange={set("fee")} placeholder="0 = Free"/></MF>
              </div>
              <MF label="Description"><textarea style={ta} className="modal-input" value={form.desc} onChange={set("desc")} placeholder="Brief description shown to residents…"/></MF>

              <SectionLabel>Requirements</SectionLabel>
              <MF label="Requirements (one per line or comma-separated)"><textarea style={ta} className="modal-input" value={form.requirements} onChange={set("requirements")} placeholder="e.g. Valid ID, Cedula, Proof of Residency…"/></MF>

              <SectionLabel>Appearance</SectionLabel>
              <MF label="Icon">
                <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
                  {CERT_ICONS.map(ic=>(
                    <button key={ic} onClick={()=>setVal("icon",ic)}
                      style={{width:36,height:36,borderRadius:9,border:`2px solid ${form.icon===ic?"#1e3a5f":"#e2e8f0"}`,background:form.icon===ic?"#eef3f9":"#f8fafc",fontSize:19,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.15s"}}>
                      {ic}
                    </button>
                  ))}
                </div>
              </MF>
              <MF label="Color">
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  {COLORS.map(c=>(
                    <button key={c} onClick={()=>setVal("color",c)}
                      style={{width:32,height:32,borderRadius:9,backgroundColor:c,border:`3px solid ${form.color===c?"#0f172a":"transparent"}`,cursor:"pointer",outline:form.color===c?"3px solid #c8d8e8":"none",outlineOffset:2,transition:"all 0.15s"}}>
                    </button>
                  ))}
                </div>
              </MF>
            </div>

            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setModal(false)}>Cancel</button>
              <button style={{...s.primaryBtn,opacity:(!isValid||saving)?0.55:1}} disabled={!isValid||saving} onClick={handleSave}>
                {saving?"Saving…":editTarget?"Save Changes":"Add Certificate"}
              </button>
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
  addBtn:      {display:"flex",alignItems:"center",gap:6,padding:"9px 18px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap",height:38},
  iconBtn:     {width:38,height:38,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#4a5a6a",position:"relative",transition:"all 0.2s"},
  notifDot:    {position:"absolute",top:1,right:1,width:16,height:16,borderRadius:"50%",backgroundColor:"#dc2626",color:"#fff",fontSize:9,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"},
  avatar:      {width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  notifPanel:  {position:"absolute",top:"calc(100% + 8px)",right:0,width:306,maxHeight:360,overflowY:"auto",backgroundColor:"#fff",borderRadius:14,boxShadow:"0 8px 30px rgba(15,25,40,0.16)",zIndex:999,border:"1px solid #e8eff5"},
  notifHdr:    {padding:"12px 16px 10px",borderBottom:"1px solid #eef3f7",display:"flex",justifyContent:"space-between",alignItems:"center"},

  breadcrumb:  {display:"flex",alignItems:"center",gap:5,padding:"0 32px 10px",flexShrink:0},
  breadLink:   {fontSize:13,color:"#1e3a5f",fontWeight:500,cursor:"pointer"},
  breadSep:    {fontSize:13,color:"#b0bec8"},
  breadCur:    {fontSize:13,color:"#8a9ab0"},

  /* Stat cards — same pattern as ManageStaff/Announcements */
  statGrid:    {display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,padding:"0 32px 16px",flexShrink:0},
  statCard:    {borderRadius:16,padding:"16px 18px",display:"flex",flexDirection:"column",animation:"fadeUp 0.35s ease both",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"},

  /* Certificate card grid */
  grid:        {flex:1,overflowY:"auto",padding:"0 32px 24px",display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,alignContent:"start"},
  card:        {backgroundColor:"#fff",borderRadius:18,overflow:"hidden",boxShadow:"0 1px 6px rgba(30,58,95,0.07)",border:"1px solid #e8eff5",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",animation:"fadeUp 0.3s ease both"},
  cardBody:    {padding:"14px 18px 16px"},
  metaChip:    {fontSize:12,fontWeight:600,padding:"5px 13px",borderRadius:20,backgroundColor:"#f0f4f8",color:"#4a5a6a"},
  editBtn:     {display:"flex",alignItems:"center",gap:6,padding:"9px 18px",backgroundColor:"#eef3f9",border:"none",borderRadius:10,fontSize:13,fontWeight:600,color:"#1e3a5f",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"},
  toggleBtn:   {flex:1,padding:"9px 18px",border:"none",borderRadius:10,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"},

  empty:       {gridColumn:"1/-1",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"80px 20px",textAlign:"center"},
  emptyTitle:  {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#3a4a5a",marginBottom:8},
  emptySub:    {fontSize:"clamp(12px,0.9vw,14px)",color:"#8a9ab0",maxWidth:400,lineHeight:1.6},

  overlay:     {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  modal:       {backgroundColor:"#fff",borderRadius:22,width:"100%",maxWidth:540,maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  modalHdr:    {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  modalTitle:  {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#0f172a",marginBottom:2},
  closeBtn:    {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s",flexShrink:0},
  modalBody:   {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:12,flex:1},
  modalFooter: {display:"flex",gap:10,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0,justifyContent:"flex-end"},
  cancelBtn:   {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  primaryBtn:  {padding:"10px 24px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  .add-btn:hover   {background:#16304f!important;box-shadow:0 4px 14px rgba(30,58,95,0.28)!important;}
  .icon-btn:hover  {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .stat-anim       {animation:fadeUp 0.35s ease both;}
  .cert-card:hover {transform:translateY(-3px)!important;box-shadow:0 8px 24px rgba(30,58,95,0.12)!important;border-color:#c8d8e8!important;}
  .edit-btn:hover  {background:#dce8f0!important;}
  .toggle-btn:hover{opacity:0.8;}
  .modal-input:focus{border-color:#1e3a5f!important;background:#fff!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;