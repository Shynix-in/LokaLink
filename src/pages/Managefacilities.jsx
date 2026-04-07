import { useState, useEffect, useRef } from "react";
import { collection, onSnapshot, doc, updateDoc, addDoc, deleteDoc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "../firebase";
import Sidebar from "../components/Sidebar";

/* ── Icons ── */
const BellIcon  = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const PlusIcon  = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);
const CloseIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const EditIcon  = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>);
const TrashIcon = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>);
const SearchIcon= () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>);

const TAGS   = ["Events","Sports","Recreation","Meeting","Others"];
const AVAIL  = ["Daily","Weekdays","Weekends","Mon–Fri","By Request"];
const COLORS = [
  {color1:"#2a5a7a",color2:"#16384a"},{color1:"#3a6a8a",color2:"#1e4060"},
  {color1:"#4a7a9a",color2:"#2a5070"},{color1:"#3a6e60",color2:"#1e4840"},
  {color1:"#5a4a80",color2:"#362860"},{color1:"#7a4a3a",color2:"#4a2820"},
  {color1:"#2a6a4a",color2:"#164830"},{color1:"#6a3a6a",color2:"#421842"},
];

const TAG_COLORS = {
  Events:"#1e3a5f", Sports:"#059669", Recreation:"#0891b2",
  Meeting:"#8b5cf6", Others:"#d97706",
};

const EMPTY = {name:"",photoUrl:"",tag:"Events",capacity:"",available:"Daily",desc:"",rules:"",amenities:"",location:"",colorIdx:0};

const inp = {width:"100%",padding:"10px 13px",border:"1.5px solid #e2e8f0",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",outline:"none",boxSizing:"border-box",backgroundColor:"#f8fafc",color:"#0f172a",transition:"border-color 0.2s"};
const ta  = {...inp,resize:"vertical",minHeight:72};

const MF = ({label,required,children}) => (
  <div style={{display:"flex",flexDirection:"column",gap:5}}>
    <label style={{fontSize:10,fontWeight:700,color:"#5a6a7a",textTransform:"uppercase",letterSpacing:"0.07em"}}>
      {label}{required&&<span style={{color:"#e05252"}}> *</span>}
    </label>
    {children}
  </div>
);
const SectionLabel = ({children}) => (
  <div style={{fontSize:10,fontWeight:800,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.1em",paddingBottom:4,borderBottom:"1px solid #f0f4f8",marginBottom:2}}>{children}</div>
);

export default function ManageFacilities({ onNavigate, user = {} }) {
  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "ST";
  const navMode  = user._navMode || "staff";

  const [places,     setPlaces]     = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [modal,      setModal]      = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form,       setForm]       = useState(EMPTY);
  const [saving,     setSaving]     = useState(false);
  const [delConfirm, setDelConfirm] = useState(null);
  const [search,     setSearch]     = useState("");
  const [filterTag,  setFilterTag]  = useState("All");
  const imgRef = useRef();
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
    const unsub=onSnapshot(collection(db,"places"),snap=>{setPlaces(snap.docs.map(d=>({id:d.id,...d.data()})));setLoading(false);},()=>setLoading(false));
    return()=>unsub();
  },[]);

  const openAdd  = () => {setForm(EMPTY);setEditTarget(null);setModal(true);};
  const openEdit = p => {
    setForm({name:p.name,photoUrl:p.photoUrl||"",tag:p.tag||"Events",capacity:String(p.capacity||""),available:p.available||"Daily",desc:p.desc||"",rules:p.rules||"",amenities:p.amenities||"",location:p.location||"",colorIdx:Math.max(0,COLORS.findIndex(c=>c.color1===p.color1))});
    setEditTarget(p);setModal(true);
  };

  const handleSave=async()=>{
    setSaving(true);
    const color=COLORS[form.colorIdx]||COLORS[0];
    const data={...color,name:form.name.trim(),photoUrl:form.photoUrl||"",tag:form.tag,capacity:Number(form.capacity)||0,available:form.available,desc:form.desc.trim(),rules:form.rules.trim(),amenities:form.amenities.trim(),location:form.location.trim()};
    try{
      if(editTarget)await updateDoc(doc(db,"places",editTarget.id),data);
      else await addDoc(collection(db,"places"),{...data,createdAt:serverTimestamp()});
      setModal(false);
    }catch(err){console.error(err);alert("Failed to save: "+err.message);}
    setSaving(false);
  };

  const handleDelete=async id=>{
    try{await deleteDoc(doc(db,"places",id));}catch(e){console.error(e);}
    setDelConfirm(null);
  };

  const set    = k=>e=>setForm(f=>({...f,[k]:e.target.value}));
  const setVal = (k,v)=>setForm(f=>({...f,[k]:v}));

  const filtered=places.filter(p=>{
    const q=search.toLowerCase();
    return(!q||p.name?.toLowerCase().includes(q)||p.tag?.toLowerCase().includes(q))&&(filterTag==="All"||p.tag===filterTag);
  });

  const previewColor=COLORS[form.colorIdx]||COLORS[0];
  const isValid=form.name.trim().length>0&&String(form.capacity).trim().length>0;

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar navMode={navMode} onNavigate={onNavigate} activePage="Manage Facilities"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Manage Facilities</h1>
            <p style={s.headerSub}>Add and manage reservable facilities shown to residents</p>
          </div>
          <div style={s.headerRight}>
            <button style={s.addBtn} className="add-btn" onClick={openAdd}><PlusIcon/> Add Facility</button>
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

        {/* Toolbar — search only */}
        <div style={s.toolbar}>
          <div style={s.searchBox}>
            <SearchIcon/>
            <input style={s.searchInput} className="search-input" placeholder="Search facilities…" value={search} onChange={e=>setSearch(e.target.value)}/>
            {search&&<button style={{background:"none",border:"none",cursor:"pointer",color:"#9aabb8",padding:0,display:"flex"}} onClick={()=>setSearch("")}><CloseIcon/></button>}
          </div>
          <div style={{fontSize:12,color:"#9aabb8",fontWeight:500,whiteSpace:"nowrap",alignSelf:"center"}}>
            {filtered.length} facilit{filtered.length!==1?"ies":"y"}
          </div>
        </div>

        {/* Clickable stat cards as filters */}
        <div style={s.statGrid}>
          {[
            {key:"All",       label:"All",        icon:"🏛️"},
            {key:"Events",    label:"Events",     icon:"🎉"},
            {key:"Sports",    label:"Sports",     icon:"⚽"},
            {key:"Recreation",label:"Recreation", icon:"🌿"},
            {key:"Meeting",   label:"Meeting",    icon:"🤝"},
            {key:"Others",    label:"Others",     icon:"📌"},
          ].map((st,idx)=>{
            const count = st.key==="All" ? places.length : places.filter(p=>p.tag===st.key).length;
            const isActive = filterTag===st.key;
            const accent = "#1e3a5f";
            const bg = "#eef3f9";
            return (
              <button key={st.key} className="stat-card"
                style={{...s.statCard,
                  backgroundColor: isActive ? accent : "#fff",
                  border: isActive ? `2px solid ${accent}` : "1.5px solid #e8eff5",
                  boxShadow: isActive ? `0 6px 20px ${accent}28` : "0 1px 4px rgba(0,0,0,0.05)",
                  transform: isActive ? "translateY(-2px)" : "translateY(0)",
                  animationDelay:`${idx*40}ms`,
                }}
                onClick={()=>setFilterTag(st.key)}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{width:34,height:34,borderRadius:9,fontSize:16,
                    backgroundColor: isActive?"rgba(255,255,255,0.18)":bg,
                    display:"flex",alignItems:"center",justifyContent:"center"}}>
                    {st.icon}
                  </div>
                  <div style={{fontSize:"clamp(22px,1.8vw,28px)",fontWeight:800,lineHeight:1,
                    color: isActive?"#fff":accent}}>
                    {count}
                  </div>
                </div>
                <div style={{fontSize:"clamp(10px,0.8vw,11px)",fontWeight:700,marginTop:8,
                  textTransform:"uppercase",letterSpacing:"0.05em",
                  color: isActive?"rgba(255,255,255,0.9)":"#6a7a8a"}}>
                  {st.label}
                </div>
                {isActive&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:20,height:3,borderRadius:"3px 3px 0 0",backgroundColor:"rgba(255,255,255,0.45)"}}/>}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div style={s.grid}>
          {loading?(
            <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
          ):filtered.length===0?(
            <div style={s.empty}>
              <div style={{fontSize:48,marginBottom:12}}>{places.length===0?"🏗️":"🔍"}</div>
              <div style={s.emptyTitle}>{places.length===0?"No facilities added yet":"No facilities match your search"}</div>
              <div style={s.emptySub}>{places.length===0?"Click \"Add Facility\" to create the first reservable facility":"Try adjusting your search or filter"}</div>
              {places.length===0&&<button style={{...s.addBtn,marginTop:18}} onClick={openAdd}><PlusIcon/> Add First Facility</button>}
            </div>
          ):filtered.map((p,idx)=>(
            <div key={p.id} style={{...s.card,animationDelay:`${idx*50}ms`}} className="place-card">
              {/* Photo / gradient banner */}
              <div style={{background:`linear-gradient(135deg,${p.color1||"#2a5a7a"},${p.color2||"#16384a"})`,height:220,borderRadius:"18px 18px 0 0",position:"relative",overflow:"hidden"}}>
                {p.photoUrl
                  ?<img src={p.photoUrl} alt={p.name} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
                  :<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:72}}>🏛️</div>
                }
                {/* Tag badge on image */}
                <div style={{position:"absolute",top:10,left:12}}>
                  <span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:"rgba(0,0,0,0.45)",color:"#fff",backdropFilter:"blur(4px)"}}>{p.tag}</span>
                </div>
                {/* Action buttons — appear on hover */}
                <div style={s.cardActions} className="card-actions">
                  <button style={s.cardActionBtn} className="card-action-btn" onClick={()=>openEdit(p)}><EditIcon/></button>
                  <button style={{...s.cardActionBtn,color:"#e05252"}} className="card-action-btn" onClick={()=>setDelConfirm(p.id)}><TrashIcon/></button>
                </div>
              </div>

              {/* Card body */}
              <div style={s.cardBody}>
                <div style={{fontSize:16,fontWeight:700,color:"#0f172a",marginBottom:2}}>{p.name}</div>
                <div style={{fontSize:12,color:"#7a8a9a",lineHeight:1.5,marginBottom:8,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>
                  {p.desc||"No description provided."}
                </div>

                {/* Meta row */}
                <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:p.location?5:8}}>
                  <span style={s.metaChip}>👥 {p.capacity} pax</span>
                  <span style={s.metaChip}>🗓️ {p.available}</span>
                </div>
                {p.location&&<div style={{display:"flex",alignItems:"center",gap:5,fontSize:12,color:"#7a8a9a",marginBottom:6}}>
                  <span>📍</span><span>{p.location}</span>
                </div>}

                {/* Amenity chips */}
                {p.amenities&&(
                  <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:8}}>
                    {p.amenities.split(",").map(a=>a.trim()).filter(Boolean).map((a,i)=>(
                      <span key={i} style={{fontSize:11,padding:"3px 9px",borderRadius:20,backgroundColor:"#eef3f9",color:"#1e3a5f",fontWeight:600}}>{a}</span>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div style={{display:"flex",gap:8,borderTop:"1px solid #f0f4f8",paddingTop:8}}>
                  <button style={s.editBtn} className="edit-btn" onClick={()=>openEdit(p)}><EditIcon/> Edit</button>
                  <button style={s.deleteBtn} className="delete-btn" onClick={()=>setDelConfirm(p.id)}><TrashIcon/> Delete</button>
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
                <div style={s.modalTitle}>{editTarget?"Edit Facility":"Add New Facility"}</div>
                <div style={{fontSize:13,color:"#8a9ab0"}}>{editTarget?"Update facility details":"Create a new reservable facility"}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>setModal(false)}><CloseIcon/></button>
            </div>
            {/* Preview banner */}
            <div style={{position:"relative",height:80,flexShrink:0,overflow:"hidden",background:`linear-gradient(135deg,${previewColor.color1},${previewColor.color2})`}}>
              {form.photoUrl&&<img src={form.photoUrl} alt="preview" style={{width:"100%",height:"100%",objectFit:"cover",opacity:0.85}}/>}
              <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.6),transparent)",display:"flex",alignItems:"flex-end",padding:"10px 16px"}}>
                <div style={{color:"#fff"}}>
                  <div style={{fontWeight:700,fontSize:14}}>{form.name||"Facility Name"}</div>
                  <div style={{fontSize:12,opacity:0.85}}>{form.tag} · Max {form.capacity||"?"} pax · {form.available}</div>
                </div>
              </div>
            </div>
            <div style={s.modalBody}>
              <SectionLabel>Basic Info</SectionLabel>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <MF label="Facility Name" required><input style={inp} className="modal-input" value={form.name} onChange={set("name")} placeholder="e.g. Barangay Hall"/></MF>
                <MF label="Category"><select style={inp} className="modal-input" value={form.tag} onChange={set("tag")}>{TAGS.map(t=><option key={t}>{t}</option>)}</select></MF>
                <MF label="Capacity (pax)" required><input style={inp} className="modal-input" type="number" min="1" value={form.capacity} onChange={set("capacity")} placeholder="e.g. 80"/></MF>
                <MF label="Availability"><select style={inp} className="modal-input" value={form.available} onChange={set("available")}>{AVAIL.map(a=><option key={a}>{a}</option>)}</select></MF>
              </div>
              <MF label="Description"><textarea style={ta} className="modal-input" value={form.desc} onChange={set("desc")} placeholder="Brief description shown to residents…"/></MF>

              <SectionLabel>Location</SectionLabel>
              <MF label="Location / Address"><input style={inp} className="modal-input" value={form.location} onChange={set("location")} placeholder="e.g. Purok 3, near chapel"/></MF>

              <SectionLabel>Amenities & Rules</SectionLabel>
              <MF label="Amenities (comma-separated)"><input style={inp} className="modal-input" value={form.amenities} onChange={set("amenities")} placeholder="e.g. Tables, Chairs, PA System"/></MF>
              <MF label="Rules & Reminders"><textarea style={ta} className="modal-input" value={form.rules} onChange={set("rules")} placeholder="e.g. No alcohol, clean after use…"/></MF>

              <SectionLabel>Appearance</SectionLabel>
              <MF label="Facility Photo">
                <div style={{border:"2px dashed #c0d0dc",borderRadius:12,overflow:"hidden",cursor:"pointer",minHeight:90,position:"relative",backgroundColor:"#f8fafc"}} className="upload-box" onClick={()=>imgRef.current?.click()}>
                  {form.photoUrl?(
                    <>
                      <img src={form.photoUrl} alt="facility" style={{width:"100%",height:110,objectFit:"cover",display:"block"}}/>
                      <button style={{position:"absolute",top:8,right:8,padding:"3px 10px",backgroundColor:"rgba(220,38,38,0.9)",color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}} onClick={e=>{e.stopPropagation();setVal("photoUrl","");}}>Remove</button>
                    </>
                  ):(
                    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"22px 16px",textAlign:"center",gap:6}}>
                      <span style={{fontSize:28}}>📷</span>
                      <span style={{fontSize:13,color:"#8a9ab0",fontWeight:500}}>Click to upload a facility photo</span>
                      <span style={{fontSize:11,color:"#b0bec8"}}>JPG, PNG — max 2MB</span>
                    </div>
                  )}
                  <input ref={imgRef} type="file" accept="image/*" style={{display:"none"}} onChange={e=>{const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024){alert("Max 2MB");return;}const r=new FileReader();r.onload=ev=>setVal("photoUrl",ev.target.result);r.readAsDataURL(file);}}/>
                </div>
              </MF>
              <MF label="Banner Color">
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  {COLORS.map((c,i)=>(
                    <button key={i} onClick={()=>setVal("colorIdx",i)} style={{width:32,height:32,borderRadius:9,background:`linear-gradient(135deg,${c.color1},${c.color2})`,border:`3px solid ${form.colorIdx===i?"#0f172a":"transparent"}`,cursor:"pointer",outline:form.colorIdx===i?"3px solid #c8d8e8":"none",outlineOffset:2,transition:"all 0.15s"}}/>
                  ))}
                </div>
              </MF>
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setModal(false)}>Cancel</button>
              <button style={{...s.primaryBtn,opacity:(!isValid||saving)?0.55:1}} disabled={!isValid||saving} onClick={handleSave}>
                {saving?"Saving…":editTarget?"Save Changes":"Add Facility"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {delConfirm&&(
        <div style={s.overlay} onClick={()=>setDelConfirm(null)}>
          <div style={{...s.modal,maxWidth:380}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div><div style={s.modalTitle}>Delete Facility</div><div style={{fontSize:13,color:"#8a9ab0"}}>This cannot be undone</div></div>
              <button style={s.closeBtn} onClick={()=>setDelConfirm(null)}><CloseIcon/></button>
            </div>
            <div style={{padding:"18px 24px",color:"#4a5a6a",fontSize:14,lineHeight:1.6}}>
              Are you sure you want to delete <strong style={{color:"#0f172a"}}>{places.find(p=>p.id===delConfirm)?.name}</strong>? Residents will no longer see this facility.
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setDelConfirm(null)}>Cancel</button>
              <button style={{...s.primaryBtn,backgroundColor:"#dc2626"}} onClick={()=>handleDelete(delConfirm)}>Delete Facility</button>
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

  toolbar:     {display:"flex",alignItems:"center",gap:10,padding:"0 32px 12px",flexShrink:0},
  searchBox:   {display:"flex",alignItems:"center",gap:10,backgroundColor:"#fff",borderRadius:12,padding:"10px 16px",border:"1.5px solid #e2eaf0",flex:1,maxWidth:340},
  searchInput: {flex:1,border:"none",outline:"none",fontSize:13,color:"#0f172a",backgroundColor:"transparent",fontFamily:"'DM Sans',sans-serif",minWidth:0},
  statGrid:    {display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:12,padding:"0 32px 16px",flexShrink:0},
  statCard:    {position:"relative",borderRadius:14,padding:"12px 14px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"left",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",overflow:"hidden",display:"flex",flexDirection:"column",border:"1.5px solid #e8eff5",animation:"fadeUp 0.3s ease both"},

  grid:        {flex:1,overflowY:"auto",padding:"0 32px 24px",display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,320px))",gap:12,alignContent:"start"},
  card:        {backgroundColor:"#fff",borderRadius:18,overflow:"hidden",boxShadow:"0 1px 6px rgba(30,58,95,0.07)",border:"1px solid #e8eff5",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",animation:"fadeUp 0.3s ease both"},
  cardActions: {position:"absolute",top:8,right:10,display:"flex",gap:6,opacity:0,transition:"opacity 0.2s"},
  cardActionBtn:{width:30,height:30,borderRadius:8,border:"none",background:"rgba(255,255,255,0.92)",color:"#1e3a5f",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"},
  cardBody:    {padding:"12px 16px 14px"},
  metaChip:    {fontSize:11,fontWeight:600,padding:"4px 10px",borderRadius:20,backgroundColor:"#f0f4f8",color:"#4a5a6a"},
  editBtn:     {display:"flex",alignItems:"center",gap:5,padding:"7px 14px",backgroundColor:"#eef3f9",border:"none",borderRadius:8,fontSize:12,fontWeight:600,color:"#1e3a5f",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"},
  deleteBtn:   {display:"flex",alignItems:"center",gap:5,padding:"7px 14px",backgroundColor:"#fff5f5",border:"none",borderRadius:8,fontSize:12,fontWeight:600,color:"#dc2626",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"},

  empty:       {gridColumn:"1/-1",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"80px 20px",textAlign:"center"},
  emptyTitle:  {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#3a4a5a",marginBottom:8},
  emptySub:    {fontSize:"clamp(12px,0.9vw,14px)",color:"#8a9ab0",maxWidth:360,lineHeight:1.6},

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
  .add-btn:hover     {background:#16304f!important;box-shadow:0 4px 14px rgba(30,58,95,0.28)!important;}
  .icon-btn:hover    {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .stat-card:hover   {transform:translateY(-3px)!important;}
  .search-input::placeholder{color:#b0bec8;}
  .place-card:hover  {transform:translateY(-3px)!important;box-shadow:0 8px 24px rgba(30,58,95,0.13)!important;border-color:#c8d8e8!important;}
  .place-card:hover .card-actions{opacity:1!important;}
  .card-action-btn:hover{background:white!important;box-shadow:0 2px 8px rgba(0,0,0,0.15)!important;}
  .edit-btn:hover    {background:#dce8f0!important;}
  .delete-btn:hover  {background:#fee2e2!important;}
  .upload-box:hover  {border-color:#1e3a5f!important;}
  .modal-input:focus {border-color:#1e3a5f!important;background:#fff!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;