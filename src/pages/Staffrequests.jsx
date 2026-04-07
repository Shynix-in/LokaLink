import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, doc, updateDoc, addDoc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon   = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const SearchIcon = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>);
const PlusIcon   = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);
const CloseIcon  = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const ArrowIcon  = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>);

const CERT_COLORS = ["#1e3a5f","#8b5cf6","#f59e0b","#059669","#dc2626","#0891b2","#d97706","#7c3aed"];
const getTypeColor = (type, certTypes) => {
  const idx = certTypes.findIndex(c => c.name === type);
  return idx >= 0 ? CERT_COLORS[idx % CERT_COLORS.length] : "#6a7a8a";
};

const STATUS_STYLE = {
  Pending:      { bg:"#fef3c7", color:"#92400e" },
  Processing:   { bg:"#dbeafe", color:"#1e40af" },
  "For Review": { bg:"#e0f2fe", color:"#0369a1" },
  "For Pickup": { bg:"#d1fae5", color:"#065f46" },
  Rejected:     { bg:"#fee2e2", color:"#991b1b" },
  Approved:     { bg:"#d1fae5", color:"#065f46" },
};

/* Stat card configs — these ARE the filters, matching Announcements/CaptainApproval pattern */
const STAT_CONFIG = [
  { key:"All",        label:"All",        icon:"📋" },
  { key:"Pending",    label:"Pending",    icon:"⏳" },
  { key:"For Review", label:"For Review", icon:"🔍" },
  { key:"Approved",   label:"Approved",   icon:"✅" },
  { key:"Rejected",   label:"Rejected",   icon:"❌" },
];

const EMPTY_FORM = { residentName:"", type:"", purpose:"", address:"", contact:"", notes:"", status:"Pending" };

function formatDate(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"});
}

const inp = { width:"100%", padding:"10px 13px", border:"1.5px solid #e2e8f0", borderRadius:10, fontSize:13, fontFamily:"'DM Sans',sans-serif", outline:"none", boxSizing:"border-box", backgroundColor:"#f8fafc", color:"#0f172a", transition:"border-color 0.2s" };

const MF = ({label,required,children}) => (
  <div style={{display:"flex",flexDirection:"column",gap:5}}>
    <label style={{fontSize:10,fontWeight:700,color:"#5a6a7a",textTransform:"uppercase",letterSpacing:"0.07em"}}>
      {label}{required&&<span style={{color:"#e05252"}}> *</span>}
    </label>
    {children}
  </div>
);

export default function StaffRequests({ onNavigate, user = {} }) {
  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "ST";
  const navMode  = user._navMode || "staff";

  const [requests,     setRequests]     = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterType,   setFilterType]   = useState("All");
  const [selected,     setSelected]     = useState(null);
  const [editTarget,   setEditTarget]   = useState(null);
  const [formData,     setFormData]     = useState(EMPTY_FORM);
  const [updating,     setUpdating]     = useState({});
  const [rejectNote,   setRejectNote]   = useState("");
  const [saving,       setSaving]       = useState(false);
  const [certTypes,    setCertTypes]    = useState([]);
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
    const u1=onSnapshot(collection(db,"formRequests"),snap=>{
      const docs=snap.docs.map(d=>({id:d.id,...d.data()}));
      docs.sort((a,b)=>{
        const aPending=a.status==="Pending"?0:1;
        const bPending=b.status==="Pending"?0:1;
        if(aPending!==bPending)return aPending-bPending;
        const ta=(a.submittedAt||a.createdAt)?.toDate?.()?.getTime()||0;
        const tb=(b.submittedAt||b.createdAt)?.toDate?.()?.getTime()||0;
        return tb-ta;
      });
      setRequests(docs);setLoading(false);
    },()=>setLoading(false));
    const u2=onSnapshot(collection(db,"certificates"),snap=>{setCertTypes(snap.docs.map(d=>({id:d.id,...d.data()})).filter(c=>c.available!==false));});
    return()=>{u1();u2();};
  },[]);

  const openAdd=()=>{setFormData({...EMPTY_FORM,type:certTypes[0]?.name||""});setEditTarget("new");};
  const openEdit=req=>{setFormData({residentName:req.residentName||"",type:req.type||certTypes[0]?.name||"",purpose:req.purpose||"",address:req.address||"",contact:req.contact||"",notes:req.notes||"",status:req.status||"Pending"});setEditTarget(req);setSelected(null);};

  const handleSave=async()=>{
    setSaving(true);
    try{
      if(editTarget==="new")await addDoc(collection(db,"formRequests"),{...formData,submittedAt:serverTimestamp()});
      else await updateDoc(doc(db,"formRequests",editTarget.id),formData);
    }catch(e){console.error(e);}
    setSaving(false);setEditTarget(null);
  };

  const updateStatus=async(id,newStatus,note="")=>{
    setUpdating(p=>({...p,[id]:true}));
    try{
      const payload={status:newStatus};
      if(newStatus==="Rejected"&&note)payload.rejectionNote=note;
      await updateDoc(doc(db,"formRequests",id),payload);
      const reqDoc=requests.find(r=>r.id===id);
      try{await addDoc(collection(db,"notifications"),{userId:reqDoc?.userId||"",title:newStatus==="For Review"?"Request Sent for Approval":newStatus==="Approved"?"✅ Request Approved!":newStatus==="Rejected"?"❌ Request Rejected":newStatus==="For Pickup"?"📦 Ready for Pickup":`Status: ${newStatus}`,message:newStatus==="For Review"?"Your request was forwarded to the Barangay Captain.":newStatus==="Approved"?"Approved by the Barangay Captain.":newStatus==="Rejected"?(note?`Reason: ${note}`:"Your request was rejected."):newStatus==="For Pickup"?"Your document is ready for pickup at the barangay hall.":"Your request status has been updated.",status:newStatus,read:false,createdAt:serverTimestamp()});}catch(_){}
    }catch(e){console.error(e);}
    if(selected?.id===id)setSelected(p=>({...p,status:newStatus}));
    setUpdating(p=>({...p,[id]:false}));
  };

  const set=k=>e=>setFormData(f=>({...f,[k]:e.target.value}));

  const countFor = (key) => key==="All" ? requests.length : requests.filter(r=>r.status===key).length;

  const filtered=requests.filter(r=>{
    const q=search.toLowerCase();
    return(!q||r.residentName?.toLowerCase().includes(q)||r.id?.toLowerCase().includes(q))&&
      (filterStatus==="All"||r.status===filterStatus)&&
      (filterType==="All"||r.type===filterType);
  });

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>

      <Sidebar navMode={navMode} onNavigate={onNavigate} activePage="Form Request"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Form Requests</h1>
            <p style={s.headerSub}>Review, add, and process certificate requests</p>
          </div>
          <div style={s.headerRight}>
            <button style={s.addBtn} className="add-btn" onClick={openAdd}><PlusIcon/> Add Request</button>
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

        {/* Breadcrumb */}
        <div style={s.breadcrumb}>
          <span style={s.breadLink}>Staff</span><span style={s.breadSep}>›</span><span style={s.breadCur}>Form Requests</span>
        </div>

        {/* Clickable stat cards — these ARE the filters */}
        <div style={s.statGrid}>
          {STAT_CONFIG.map((st,idx)=>{
            const count = countFor(st.key);
            const isActive = filterStatus===st.key;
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
                onClick={()=>setFilterStatus(st.key)}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{width:36,height:36,borderRadius:10,fontSize:17,
                    backgroundColor: isActive?"rgba(255,255,255,0.18)":bg,
                    display:"flex",alignItems:"center",justifyContent:"center"}}>
                    {st.icon}
                  </div>
                  <div style={{fontSize:"clamp(24px,2vw,32px)",fontWeight:800,lineHeight:1,
                    color: isActive?"#fff":accent}}>
                    {count}
                  </div>
                </div>
                <div style={{fontSize:"clamp(11px,0.85vw,12px)",fontWeight:700,marginTop:10,textAlign:"left",
                  textTransform:"uppercase",letterSpacing:"0.05em",
                  color: isActive?"rgba(255,255,255,0.9)":"#6a7a8a"}}>
                  {st.label}
                </div>
                {isActive&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:24,height:3,borderRadius:"3px 3px 0 0",backgroundColor:"rgba(255,255,255,0.45)"}}/>}
              </button>
            );
          })}
        </div>

        {/* Toolbar */}
        <div style={s.toolbar}>
          <div style={s.searchBox}>
            <SearchIcon/>
            <input style={s.searchInput} className="search-input"
              placeholder="Search by resident name or request ID…"
              value={search} onChange={e=>setSearch(e.target.value)}/>
            {search&&<button style={{background:"none",border:"none",cursor:"pointer",color:"#9aabb8",padding:0,display:"flex"}} onClick={()=>setSearch("")}><CloseIcon/></button>}
          </div>
          <select style={s.select} value={filterType} onChange={e=>setFilterType(e.target.value)}>
            <option value="All">All Types</option>
            {certTypes.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <div style={{fontSize:12,color:"#9aabb8",fontWeight:500,whiteSpace:"nowrap",alignSelf:"center"}}>
            {filtered.length} result{filtered.length!==1?"s":""}
          </div>
        </div>

        {/* List header */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 32px 8px",flexShrink:0}}>
          <span style={{fontSize:14,fontWeight:700,color:"#0f172a"}}>
            {STAT_CONFIG.find(s=>s.key===filterStatus)?.label||"All"} Requests
          </span>
        </div>

        {/* Table */}
        <div style={s.tableWrap}>
          {loading?(
            <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
          ):filtered.length===0?(
            <div style={s.empty}>
              <div style={{fontSize:44,marginBottom:10}}>📭</div>
              <div style={s.emptyTitle}>No requests found</div>
              <div style={s.emptySub}>{requests.length===0?"Requests appear here once residents submit forms, or add one manually above":"Try adjusting your search or filter"}</div>
            </div>
          ):(
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 3px",padding:"8px 6px"}}>
              <thead>
                <tr>{["Ref #","Resident Name","Type","Purpose","Delivery","Date Submitted","Status",""].map(h=>(
                  <th key={h} style={s.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {filtered.map((req,idx)=>{
                  const st=STATUS_STYLE[req.status]||{bg:"#f1f5f9",color:"#64748b"};
                  return (
                    <tr key={req.id} className="req-row"
                      style={{animationDelay:`${idx*30}ms`}}
                      onClick={()=>{setSelected(req);setRejectNote("");}}>
                      <td style={{...s.td,fontSize:12,color:"#6a7a8a"}}>{req.referenceNo||req.id.slice(0,8).toUpperCase()}</td>
                      <td style={s.td}>
                        <div style={{display:"flex",alignItems:"center",gap:8}}>
                          <div style={{width:30,height:30,borderRadius:"50%",backgroundColor:"#1e3a5f18",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,flexShrink:0}}>
                            {(req.residentName||"?")[0]}
                          </div>
                          <span style={{fontWeight:700,fontSize:13,color:"#0f172a"}}>{req.residentName||"—"}</span>
                        </div>
                      </td>
                      <td style={{...s.td,fontSize:12,color:"#6a7a8a"}}>{req.type||"—"}</td>
                      <td style={{...s.td,maxWidth:180,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontSize:12,color:"#6a7a8a"}}>{req.purpose||"—"}</td>
                      <td style={{...s.td,fontSize:12,color:"#6a7a8a"}}>{req.deliveryMethod||"—"}</td>
                      <td style={{...s.td,fontSize:12,color:"#6a7a8a",whiteSpace:"nowrap"}}>{formatDate(req.submittedAt)}</td>
                      <td style={s.td}><span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:st.bg,color:st.color,whiteSpace:"nowrap"}}>{req.status}</span></td>
                      <td style={s.td}><span style={{color:"#b0bec8",display:"flex",alignItems:"center"}}><ArrowIcon/></span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* View Modal */}
      {selected&&(
        <div style={s.overlay} onClick={()=>{setSelected(null);setRejectNote("");}}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>Request Details</div>
                <div style={{fontSize:12,color:"#9aabb8",fontFamily:"monospace",marginTop:2}}>{selected.referenceNo||selected.id.slice(0,8).toUpperCase()}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>{setSelected(null);setRejectNote("");}}><CloseIcon/></button>
            </div>
            <div style={s.modalBody}>
              {/* Status banner */}
              {(()=>{const st=STATUS_STYLE[selected.status]||{bg:"#f1f5f9",color:"#64748b"};return(
                <div style={{backgroundColor:st.bg,borderRadius:12,padding:"10px 16px",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                  <span style={{fontSize:12,fontWeight:700,padding:"3px 12px",borderRadius:20,backgroundColor:st.color+"22",color:st.color}}>{selected.status}</span>
                  <span style={{fontSize:13,color:"#4a5a6a",fontWeight:500}}>
                    {selected.status==="Pending"&&"Awaiting staff review"}
                    {selected.status==="For Review"&&"Awaiting Captain's approval"}
                    {selected.status==="Approved"&&"Approved by Barangay Captain"}
                    {selected.status==="For Pickup"&&"Ready — resident can pick up"}
                    {selected.status==="Rejected"&&"Request has been rejected"}
                  </span>
                </div>
              );})()}

              {/* Rejection reason */}
              {selected.status==="Rejected"&&selected.rejectionNote&&(
                <div style={{backgroundColor:"#fff5f5",borderRadius:12,padding:"12px 16px",border:"1px solid #fecaca"}}>
                  <div style={{fontSize:10,fontWeight:800,color:"#dc2626",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>❌ Rejection Reason</div>
                  <div style={{fontSize:13,color:"#7f1d1d",lineHeight:1.6}}>{selected.rejectionNote}</div>
                </div>
              )}

              {/* ── Personal Information ── */}
              <div style={s.sectionLabel}>Personal Information</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {[
                  ["Reference No.",   selected.referenceNo||selected.id.slice(0,8).toUpperCase()],
                  ["Request Type",    selected.type],
                  ["Full Name",       selected.residentName||([selected.firstName,selected.middleName,selected.lastName].filter(Boolean).join(" "))||null],
                  ["Date Submitted",  formatDate(selected.submittedAt||selected.createdAt)],
                  ["Contact No.",     selected.contact],
                  ["Birthday",        selected.birthday],
                  ["Place of Birth",  selected.placeOfBirth],
                  ["Gender",          selected.gender],
                  ["Civil Status",    selected.civilStatus],
                  ["Height",          selected.height],
                  ["Weight",          selected.weight],
                  ["Precinct No.",    selected.precinctNo],
                ].filter(([,v])=>v).map(([label,val])=>(
                  <div key={label} style={s.detailRow}>
                    <div style={s.detailLabel}>{label}</div>
                    <div style={s.detailVal}>{val}</div>
                  </div>
                ))}
                {[
                  ["Address",         selected.address],
                  ["Purpose",         selected.purpose],
                ].filter(([,v])=>v).map(([label,val])=>(
                  <div key={label} style={{...s.detailRow,gridColumn:"1/-1"}}>
                    <div style={s.detailLabel}>{label}</div>
                    <div style={s.detailVal}>{val}</div>
                  </div>
                ))}
              </div>

              {/* ── Indigency-specific fields ── */}
              {(selected.patientName||selected.yearsOfStay||selected.relationship||selected.businessName)&&(
                <>
                  <div style={s.sectionLabel}>Additional Details</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {[
                      ["Patient Name",      selected.patientName],
                      ["Years of Stay",     selected.yearsOfStay],
                      ["Relationship",      selected.relationship],
                      ["Business Name",     selected.businessName],
                      ["Business Address",  selected.businessAddress],
                    ].filter(([,v])=>v).map(([label,val])=>(
                      <div key={label} style={{...s.detailRow,gridColumn:["Business Address"].includes(label)?"1/-1":"auto"}}>
                        <div style={s.detailLabel}>{label}</div>
                        <div style={s.detailVal}>{val}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ── Emergency Contact ── */}
              {(selected.guardianName||selected.guardianAddress||selected.guardianContact)&&(
                <>
                  <div style={s.sectionLabel}>Emergency Contact</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {[
                      ["Guardian Name",    selected.guardianName],
                      ["Contact No.",      selected.guardianContact],
                      ["Relationship",     selected.guardianRelationship||selected.relationship],
                    ].filter(([,v])=>v).map(([label,val])=>(
                      <div key={label} style={s.detailRow}>
                        <div style={s.detailLabel}>{label}</div>
                        <div style={s.detailVal}>{val}</div>
                      </div>
                    ))}
                    {selected.guardianAddress&&(
                      <div style={{...s.detailRow,gridColumn:"1/-1"}}>
                        <div style={s.detailLabel}>Guardian Address</div>
                        <div style={s.detailVal}>{selected.guardianAddress}</div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* ── Delivery ── */}
              {selected.deliveryMethod&&(
                <>
                  <div style={s.sectionLabel}>Delivery Method</div>
                  <div style={s.detailRow}>
                    <div style={s.detailLabel}>Method</div>
                    <div style={s.detailVal}>{selected.deliveryMethod==="For Delivery"?"🚚 For Delivery":"📦 For Pickup"}</div>
                  </div>
                </>
              )}

              {/* ── Notes ── */}
              {selected.notes&&(
                <>
                  <div style={s.sectionLabel}>Notes</div>
                  <div style={{...s.detailRow}}>
                    <div style={s.detailVal}>{selected.notes}</div>
                  </div>
                </>
              )}

              {/* ── Uploaded Documents ── */}
              {(selected.applicantPhoto||selected.govId1||selected.govId2||selected.validId||selected.proofOfResidency||selected.cedula||selected.barangayClearance)&&(
                <>
                  <div style={s.sectionLabel}>Uploaded Documents</div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
                    {[
                      ["Photo",              selected.applicantPhoto],
                      ["Gov ID #1",          selected.govId1],
                      ["Gov ID #2",          selected.govId2],
                      ["Valid ID",           selected.validId],
                      ["Proof of Residency", selected.proofOfResidency],
                      ["Cedula",             selected.cedula],
                      ["Brgy Clearance",     selected.barangayClearance],
                    ].filter(([,v])=>v).map(([label,src])=>(
                      <div key={label} style={{display:"flex",flexDirection:"column",gap:4}}>
                        <div style={{fontSize:10,fontWeight:700,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.06em"}}>{label}</div>
                        <img src={src} alt={label} style={{width:"100%",height:90,objectFit:"cover",borderRadius:8,border:"1.5px solid #e2eaf0",cursor:"zoom-in"}}
                          onClick={()=>window.open(src,"_blank")}/>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ── Rejection textarea (for pending/for review) ── */}
              {(selected.status==="Pending"||selected.status==="For Review")&&(
                <div style={{borderTop:"1px solid #f0f4f8",paddingTop:14}}>
                  <div style={{fontSize:10,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}>
                    Rejection Reason <span style={{color:"#dc2626"}}>(required to reject)</span>
                  </div>
                  <textarea style={{...inp,resize:"vertical",minHeight:72}} className="modal-input"
                    placeholder="State the reason for rejection…" value={rejectNote} onChange={e=>setRejectNote(e.target.value)}/>
                </div>
              )}
            </div>

            <div style={s.modalFooter}>
              {selected.status==="Pending"&&(
                <>
                  <button style={s.approveBtn} disabled={updating[selected.id]}
                    onClick={async()=>{await updateStatus(selected.id,"For Review");setSelected(p=>({...p,status:"For Review"}));}}>
                    ⚙️ Send for Captain's Approval
                  </button>
                  <button style={{...s.rejectBtn,opacity:!rejectNote.trim()?0.45:1}} disabled={updating[selected.id]||!rejectNote.trim()}
                    onClick={async()=>{await updateStatus(selected.id,"Rejected",rejectNote);setSelected(p=>({...p,status:"Rejected",rejectionNote:rejectNote}));setRejectNote("");}}>
                    ✕ Reject
                  </button>
                </>
              )}
              {selected.status==="For Review"&&(
                <>
                  <button style={{...s.rejectBtn,opacity:!rejectNote.trim()?0.45:1}} disabled={updating[selected.id]||!rejectNote.trim()}
                    onClick={async()=>{await updateStatus(selected.id,"Rejected",rejectNote);setSelected(p=>({...p,status:"Rejected",rejectionNote:rejectNote}));setRejectNote("");}}>
                    ✕ Reject
                  </button>
                  <div style={{display:"flex",alignItems:"center",gap:6,fontSize:13,color:"#0369a1",fontWeight:600}}>⏳ Awaiting Captain's Approval</div>
                </>
              )}
              {(selected.status==="Approved"||selected.status==="For Pickup"||selected.status==="Rejected")&&(
                <div style={{fontSize:13,color:"#6a7a8a",fontWeight:500}}>
                  {selected.status==="Approved"&&"✅ Approved by Barangay Captain"}
                  {selected.status==="For Pickup"&&"📦 Ready for resident pickup"}
                  {selected.status==="Rejected"&&"❌ Request has been rejected"}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {editTarget!==null&&(
        <div style={s.overlay} onClick={()=>setEditTarget(null)}>
          <div style={{...s.modal,maxWidth:540}} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>{editTarget==="new"?"Add New Request":"Edit Request"}</div>
                <div style={{fontSize:13,color:"#8a9ab0"}}>{editTarget==="new"?"Manually create a certificate request":"Update request details"}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>setEditTarget(null)}><CloseIcon/></button>
            </div>
            <div style={{...s.modalBody,gap:14}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <MF label="Resident Name" required><input style={inp} className="modal-input" value={formData.residentName} onChange={set("residentName")} placeholder="Full name"/></MF>
                <MF label="Request Type" required><select style={inp} className="modal-input" value={formData.type} onChange={set("type")}>{certTypes.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select></MF>
                <MF label="Purpose" required><input style={inp} className="modal-input" value={formData.purpose} onChange={set("purpose")} placeholder="Purpose of request"/></MF>
                <MF label="Contact No."><input style={inp} className="modal-input" value={formData.contact} onChange={set("contact")} placeholder="09XX-XXX-XXXX"/></MF>
              </div>
              <MF label="Address"><input style={inp} className="modal-input" value={formData.address} onChange={set("address")} placeholder="Full address"/></MF>
              <MF label="Status" required>
                <select style={inp} className="modal-input" value={formData.status} onChange={set("status")}>
                  <option value="Pending">Pending</option>
                  <option value="Processing">Processing</option>
                  <option value="For Pickup">For Pickup</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </MF>
              <MF label="Notes"><textarea style={{...inp,resize:"vertical",minHeight:72}} className="modal-input" value={formData.notes} onChange={set("notes")} placeholder="Additional notes…"/></MF>
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setEditTarget(null)}>Cancel</button>
              <button style={{...s.approveBtn,opacity:(saving||!formData.residentName||!formData.purpose)?0.5:1}} disabled={saving||!formData.residentName||!formData.purpose} onClick={handleSave}>
                {saving?"Saving…":editTarget==="new"?"Add Request":"Save Changes"}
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
  breadLink:   {fontSize:13,color:"#1e3a5f",fontWeight:500},
  breadSep:    {fontSize:13,color:"#b0bec8"},
  breadCur:    {fontSize:13,color:"#8a9ab0"},

  /* Stat grid — 6 cards, same as Announcements/CaptainApproval pattern */
  statGrid:    {display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12,padding:"0 32px 14px",flexShrink:0},
  statCard:    {position:"relative",borderRadius:16,padding:"14px 16px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"left",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",overflow:"hidden",display:"flex",flexDirection:"column",border:"1.5px solid #e8eff5",animation:"fadeUp 0.3s ease both"},

  toolbar:     {display:"flex",gap:10,padding:"0 32px 10px",flexShrink:0,alignItems:"center"},
  searchBox:   {flex:1,display:"flex",alignItems:"center",gap:10,backgroundColor:"#fff",borderRadius:12,padding:"10px 16px",border:"1.5px solid #e2eaf0",transition:"border-color 0.2s"},
  searchInput: {flex:1,border:"none",outline:"none",fontSize:13,color:"#0f172a",backgroundColor:"transparent",fontFamily:"'DM Sans',sans-serif",minWidth:0},
  select:      {padding:"10px 14px",border:"1.5px solid #e2eaf0",borderRadius:12,fontSize:13,color:"#3a4a5a",backgroundColor:"#fff",cursor:"pointer",outline:"none",fontFamily:"'DM Sans',sans-serif",fontWeight:500},

  tableWrap:   {flex:1,overflowY:"auto",margin:"0 32px 20px",backgroundColor:"#fff",borderRadius:16,boxShadow:"0 1px 6px rgba(30,58,95,0.06)",border:"1px solid #e8eff5"},
  th:          {fontSize:10,fontWeight:700,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.08em",padding:"13px 14px 11px",textAlign:"left",whiteSpace:"nowrap",backgroundColor:"#f8fafc",borderBottom:"1px solid #f0f4f8"},
  td:          {padding:"12px 14px",borderBottom:"1px solid #f5f7fa",verticalAlign:"middle",backgroundColor:"#fff"},
  empty:       {display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"60px 20px",textAlign:"center"},
  emptyTitle:  {fontSize:"clamp(15px,1.2vw,18px)",fontWeight:700,color:"#3a4a5a",marginBottom:6},
  emptySub:    {fontSize:"clamp(12px,0.9vw,14px)",color:"#8a9ab0",maxWidth:360,lineHeight:1.6},

  overlay:     {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  modal:       {backgroundColor:"#fff",borderRadius:22,width:"100%",maxWidth:520,maxHeight:"90vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  modalHdr:    {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  modalTitle:  {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#0f172a",marginBottom:2},
  closeBtn:    {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s",flexShrink:0},
  modalBody:   {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:12,flex:1},
  detailRow:   {backgroundColor:"#f8fafc",borderRadius:10,padding:"10px 13px"},
  detailLabel: {fontSize:10,fontWeight:800,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3},
  detailVal:   {fontSize:13,color:"#0f172a",fontWeight:500,lineHeight:1.5},
  sectionLabel:{fontSize:10,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.09em",paddingBottom:4,borderBottom:"1px solid #eef3f7",marginTop:4},
  modalFooter: {display:"flex",gap:10,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0,flexWrap:"wrap",alignItems:"center"},
  cancelBtn:   {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  approveBtn:  {display:"flex",alignItems:"center",gap:6,padding:"10px 20px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
  rejectBtn:   {display:"flex",alignItems:"center",gap:6,padding:"10px 20px",backgroundColor:"#dc2626",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  .add-btn:hover    {background:#16304f!important;box-shadow:0 4px 14px rgba(30,58,95,0.28)!important;}
  .icon-btn:hover   {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .stat-card:hover  {transform:translateY(-3px)!important;}
  .search-input::placeholder{color:#b0bec8;}
  .req-row{cursor:pointer;animation:fadeUp 0.25s ease both;}
  .req-row td{transition:background 0.15s;}
  .req-row:hover td{background:#f5f8fc!important;}
  .modal-input:focus{border-color:#1e3a5f!important;background:#fff!important;}
  .approve-btn:hover{background:#16304f!important;}
  .reject-btn:hover {background:#b91c1c!important;}
  table tr th:first-child{border-radius:10px 0 0 0;}
  table tr th:last-child {border-radius:0 10px 0 0;}
  table tr td:first-child{border-radius:10px 0 0 10px;}
  table tr td:last-child {border-radius:0 10px 10px 0;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;