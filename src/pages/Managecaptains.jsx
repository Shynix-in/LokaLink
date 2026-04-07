import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { collection, onSnapshot, doc, updateDoc, setDoc, query, orderBy, where, serverTimestamp } from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { db, auth } from "../firebase";
import { sendCredentialsEmail } from "../utils/resendEmail";

/* ── Icons ── */
const PlusIcon   = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>);
const EditIcon   = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>);
const CloseIcon  = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const SearchIcon = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>);
const UsersIcon  = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>);

const formatDate = ts => {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
};

const EMPTY_CAPTAIN = {firstName:"",lastName:"",email:"",phone:"",employeeId:"",role:"admin"};
const EMPTY_EDIT    = {firstName:"",lastName:"",phone:"",employeeId:"",role:"admin"};

const inp = {width:"100%",padding:"10px 13px",border:"1.5px solid #e2e8f0",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",outline:"none",boxSizing:"border-box",backgroundColor:"#f8fafc",color:"#0f172a",transition:"border-color 0.2s"};

export default function ManageCaptains({ onNavigate, user = {} }) {
  const initials = user.firstName&&user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "SA";

  const [captains,    setCaptains]    = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState("");
  const [addModal,    setAddModal]    = useState(false);
  const [editTarget,  setEditTarget]  = useState(null);
  const [form,        setForm]        = useState(EMPTY_CAPTAIN);
  const [editForm,    setEditForm]    = useState(EMPTY_EDIT);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");

  useEffect(()=>{
    const unsub=onSnapshot(collection(db,"users"),snap=>{
      const all=snap.docs.map(d=>({id:d.id,...d.data()}));
      setCaptains(all.filter(u=>u.role==="admin"));
      setLoading(false);
    },()=>setLoading(false));
    return()=>unsub();
  },[]);

  const filtered=captains.filter(s=>{
    const q=search.toLowerCase();
    return !q||(`${s.firstName} ${s.lastName}`).toLowerCase().includes(q)||(s.email||"").toLowerCase().includes(q);
  });

  const set  = f=>e=>setForm(p=>({...p,[f]:e.target.value}));
  const setE = f=>e=>setEditForm(p=>({...p,[f]:e.target.value}));

  const generateTempPassword=()=>{
    const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!";
    return Array.from({length:10},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
  };

  const handleAdd=async()=>{
    setError("");
    if(!form.firstName.trim()||!form.lastName.trim()||!form.email.trim()){setError("First name, last name, and email are required.");return;}
    setSaving(true);
    const tempPassword=generateTempPassword();
    try{
      const cred=await createUserWithEmailAndPassword(auth,form.email.trim(),tempPassword);
      await setDoc(doc(db,"users",cred.user.uid),{
        uid:cred.user.uid,
        firstName:form.firstName.trim(),
        lastName:form.lastName.trim(),
        email:form.email.trim(),
        phone:form.phone.trim(),
        employeeId:form.employeeId.trim(),
        role:"admin",
        verified:true,
        mustChangePassword:true,
        createdAt:serverTimestamp(),
      });
      await sendCredentialsEmail({
        toEmail: form.email.trim(),
        toName:  `${form.firstName.trim()} ${form.lastName.trim()}`,
        tempPassword,
        role: "admin",
      });
      setAddModal(false); setForm(EMPTY_CAPTAIN);
    }catch(err){setError(err.message.replace("Firebase:","").replace(/\(.*\)/,"").trim());}
    setSaving(false);
  };

  const handleEdit=async()=>{
    setError("");
    if(!editForm.firstName.trim()||!editForm.lastName.trim()){setError("First and last name are required.");return;}
    setSaving(true);
    try{
      await updateDoc(doc(db,"users",editTarget.id),{
        firstName:editForm.firstName.trim(),
        lastName:editForm.lastName.trim(),
        phone:editForm.phone.trim(),
        employeeId:editForm.employeeId.trim(),
      });
      setEditTarget(null);
    }catch(err){setError(err.message);}
    setSaving(false);
  };

  const openEdit=m=>{setEditForm({firstName:m.firstName||"",lastName:m.lastName||"",phone:m.phone||"",employeeId:m.employeeId||"",role:m.role||"admin"});setError("");setEditTarget(m);};

  return (
    <div style={s.page}>
      <style>{css}</style>
      <Sidebar navMode="superadmin" onNavigate={onNavigate} activePage="managecaptains"
        userName={user.firstName?`${user.firstName} ${user.lastName}`:""}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Manage Captains</h1>
            <p style={s.headerSub}>View, add and edit Barangay Captain accounts</p>
          </div>
          <div style={s.headerRight}>
            <button style={s.addBtn} className="add-btn" onClick={()=>{setForm(EMPTY_CAPTAIN);setError("");setAddModal(true);}}>
              <PlusIcon/> Add Captain
            </button>
            <div style={s.avatar}>{initials}</div>
          </div>
        </div>

        {/* Stat cards */}
        <div style={s.statGrid}>
          {[
            {label:"Total Captains", val:captains.length,                          accent:"#1e3a5f", bg:"#eef3f9", icon:"👥"},
            {label:"Verified",       val:captains.filter(c=>c.verified).length,    accent:"#059669", bg:"#ecfdf5", icon:"✅"},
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

        {/* Search */}
        <div style={s.searchWrap}>
          <div style={s.searchBox}>
            <SearchIcon/>
            <input style={s.searchInput} className="search-input"
              placeholder="Search by name or email…"
              value={search} onChange={e=>setSearch(e.target.value)}/>
            {search&&<button style={{background:"none",border:"none",cursor:"pointer",color:"#9aabb8",padding:0,display:"flex",alignItems:"center"}} onClick={()=>setSearch("")}><CloseIcon/></button>}
          </div>
          <div style={{fontSize:12,color:"#9aabb8",fontWeight:500,whiteSpace:"nowrap",alignSelf:"center"}}>
            {filtered.length} captain{filtered.length!==1?"s":""}
          </div>
        </div>

        {/* Table */}
        <div style={s.tableWrap}>
          {loading?(
            <div style={s.empty}><div style={{fontSize:32,marginBottom:8}}>⏳</div><div style={s.emptyTitle}>Loading…</div></div>
          ):filtered.length===0?(
            <div style={s.empty}>
              <div style={{fontSize:44,marginBottom:10}}>👥</div>
              <div style={s.emptyTitle}>{captains.length===0?"No captain accounts yet":"No captains found"}</div>
              <div style={s.emptySub}>{captains.length===0?"Add your first captain using the button above":"Try adjusting your search"}</div>
            </div>
          ):(
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:"0 3px",padding:"8px 6px"}}>
              <thead>
                <tr>{["Name","Email","Phone","Employee ID","Role","Date Added",""].map(h=>(
                  <th key={h} style={s.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {filtered.map(member=>(
                  <tr key={member.id} className="captain-row">
                    <td style={s.td}>
                      <div style={{display:"flex",alignItems:"center",gap:10}}>
                        <div style={{width:36,height:36,borderRadius:"50%",backgroundColor:"#1e3a5f18",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13,flexShrink:0}}>
                          {(member.firstName||"?")[0]}{(member.lastName||"")[0]}
                        </div>
                        <div style={{fontWeight:700,fontSize:13,color:"#0f172a"}}>{member.firstName} {member.lastName}</div>
                      </div>
                    </td>
                    <td style={{...s.td,fontSize:12,color:"#5a6a7a"}}>{member.email||"—"}</td>
                    <td style={{...s.td,fontSize:12,color:"#5a6a7a"}}>{member.phone||"—"}</td>
                    <td style={{...s.td,fontSize:12,color:"#5a6a7a"}}>{member.employeeId||"—"}</td>
                    <td style={s.td}>
                      <span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:"#eef3f9",color:"#1e3a5f",textTransform:"capitalize"}}>
                        {member.role==="admin"?"Barangay Captain":member.role||"Admin"}
                      </span>
                    </td>
                    <td style={{...s.td,fontSize:12,color:"#9aabb8",whiteSpace:"nowrap"}}>{formatDate(member.createdAt)}</td>
                    <td style={s.td}>
                      <button style={s.editBtn} className="edit-btn" onClick={()=>openEdit(member)}>
                        <EditIcon/> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add Captain Modal */}
      {addModal&&(
        <div style={s.overlay} onClick={()=>setAddModal(false)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>Add New Captain</div>
                <div style={s.modalSub}>Create a Barangay Captain account</div>
              </div>
              <button style={s.closeBtn} onClick={()=>setAddModal(false)}><CloseIcon/></button>
            </div>
            <div style={s.modalBody}>
              {error&&<div style={s.errorBox}>⚠️ {error}</div>}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div><div style={s.label}>First Name <span style={{color:"#e05252"}}>*</span></div><input style={inp} className="modal-input" value={form.firstName} onChange={set("firstName")} placeholder="Juan"/></div>
                <div><div style={s.label}>Last Name <span style={{color:"#e05252"}}>*</span></div><input style={inp} className="modal-input" value={form.lastName} onChange={set("lastName")} placeholder="Dela Cruz"/></div>
              </div>
              <div><div style={s.label}>Email Address <span style={{color:"#e05252"}}>*</span></div><input style={inp} className="modal-input" type="email" value={form.email} onChange={set("email")} placeholder="captain@barangay.com"/></div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div><div style={s.label}>Phone Number</div><input style={inp} className="modal-input" value={form.phone} onChange={set("phone")} placeholder="09XX-XXX-XXXX"/></div>
                <div><div style={s.label}>Employee ID</div><input style={inp} className="modal-input" value={form.employeeId} onChange={set("employeeId")} placeholder="e.g. EMP-0001"/></div>
              </div>
              <div style={{backgroundColor:"#eff6ff",borderRadius:10,padding:"12px 14px",fontSize:13,color:"#1e40af",lineHeight:1.6}}>
                🔐 A secure temporary password will be <strong>automatically generated</strong> and sent to the captain's email. They'll be required to change it on first login.
              </div>
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setAddModal(false)}>Cancel</button>
              <button style={{...s.primaryBtn,opacity:saving?0.6:1}} disabled={saving} onClick={handleAdd}>
                {saving?"Creating…":<><PlusIcon/> Add Captain</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Captain Modal */}
      {editTarget&&(
        <div style={s.overlay} onClick={()=>setEditTarget(null)}>
          <div style={s.modal} onClick={e=>e.stopPropagation()}>
            <div style={s.modalHdr}>
              <div>
                <div style={s.modalTitle}>Edit Captain</div>
                <div style={s.modalSub}>{editTarget.email}</div>
              </div>
              <button style={s.closeBtn} onClick={()=>setEditTarget(null)}><CloseIcon/></button>
            </div>
            <div style={s.modalBody}>
              {error&&<div style={s.errorBox}>⚠️ {error}</div>}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div><div style={s.label}>First Name <span style={{color:"#e05252"}}>*</span></div><input style={inp} className="modal-input" value={editForm.firstName} onChange={setE("firstName")}/></div>
                <div><div style={s.label}>Last Name <span style={{color:"#e05252"}}>*</span></div><input style={inp} className="modal-input" value={editForm.lastName} onChange={setE("lastName")}/></div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div><div style={s.label}>Phone Number</div><input style={inp} className="modal-input" value={editForm.phone} onChange={setE("phone")} placeholder="09XX-XXX-XXXX"/></div>
                <div><div style={s.label}>Employee ID</div><input style={inp} className="modal-input" value={editForm.employeeId} onChange={setE("employeeId")} placeholder="e.g. EMP-0001"/></div>
              </div>
              <div style={{backgroundColor:"#fffbeb",borderRadius:10,padding:"10px 14px",fontSize:13,color:"#92400e"}}>
                ⚠️ Email and password can only be changed by the captain from their own profile.
              </div>
            </div>
            <div style={s.modalFooter}>
              <button style={s.cancelBtn} onClick={()=>setEditTarget(null)}>Cancel</button>
              <button style={{...s.primaryBtn,opacity:saving?0.6:1}} disabled={saving} onClick={handleEdit}>
                {saving?"Saving…":"Save Changes"}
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
  avatar:      {width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  statGrid:    {display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:12,padding:"0 32px 14px",maxWidth:500,flexShrink:0},
  statCard:    {borderRadius:16,padding:"16px 18px",display:"flex",flexDirection:"column",animation:"fadeUp 0.35s ease both",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"},
  searchWrap:  {display:"flex",gap:12,alignItems:"center",padding:"0 32px 12px",flexShrink:0},
  searchBox:   {flex:1,display:"flex",alignItems:"center",gap:10,backgroundColor:"#fff",borderRadius:12,padding:"10px 16px",border:"1.5px solid #e2eaf0",transition:"border-color 0.2s"},
  searchInput: {flex:1,border:"none",outline:"none",fontSize:13,color:"#0f172a",backgroundColor:"transparent",fontFamily:"'DM Sans',sans-serif",minWidth:0},
  tableWrap:   {flex:1,overflowY:"auto",margin:"0 32px 20px",backgroundColor:"#fff",borderRadius:16,boxShadow:"0 1px 6px rgba(30,58,95,0.06)",border:"1px solid #e8eff5"},
  th:          {fontSize:10,fontWeight:700,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.08em",padding:"12px 14px 10px",textAlign:"left",whiteSpace:"nowrap",backgroundColor:"#f8fafc",borderBottom:"1px solid #f0f4f8"},
  td:          {padding:"11px 14px",borderBottom:"1px solid #f5f7fa",verticalAlign:"middle",backgroundColor:"#fff"},
  editBtn:     {display:"flex",alignItems:"center",gap:5,padding:"5px 12px",backgroundColor:"#eef3f9",color:"#1e3a5f",border:"none",borderRadius:8,fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s",whiteSpace:"nowrap"},
  empty:       {display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"60px 20px",textAlign:"center"},
  emptyTitle:  {fontSize:"clamp(15px,1.2vw,18px)",fontWeight:700,color:"#3a4a5a",marginBottom:6},
  emptySub:    {fontSize:"clamp(12px,0.9vw,14px)",color:"#8a9ab0",maxWidth:340,lineHeight:1.6},
  overlay:     {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20},
  modal:       {backgroundColor:"#fff",borderRadius:22,width:"100%",maxWidth:520,maxHeight:"90vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  modalHdr:    {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  modalTitle:  {fontSize:"clamp(16px,1.3vw,20px)",fontWeight:700,color:"#0f172a",marginBottom:2},
  modalSub:    {fontSize:13,color:"#8a9ab0"},
  closeBtn:    {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0},
  modalBody:   {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:14,flex:1},
  modalFooter: {display:"flex",gap:10,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0,justifyContent:"flex-end"},
  label:       {fontSize:11,fontWeight:700,color:"#5a6a7a",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:5},
  primaryBtn:  {display:"flex",alignItems:"center",gap:6,padding:"10px 24px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
  cancelBtn:   {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  errorBox:    {backgroundColor:"#fee2e2",border:"1px solid #fca5a5",borderRadius:10,padding:"10px 14px",fontSize:13,color:"#991b1b",fontWeight:500},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
  .stat-anim  {animation:fadeUp 0.35s ease both;}
  .add-btn:hover   {background:#16304f!important;box-shadow:0 4px 14px rgba(30,58,95,0.28)!important;}
  .edit-btn:hover  {background:#dce8f0!important;}
  .search-input::placeholder{color:#b0bec8;}
  .captain-row td{transition:background 0.15s;}
  .captain-row:hover td{background:#f5f8fc!important;}
  .modal-input:focus{border-color:#1e3a5f!important;background:#fff!important;}
  table tr th:first-child{border-radius:10px 0 0 0;}
  table tr th:last-child {border-radius:0 10px 0 0;}
  table tr td:first-child{border-radius:10px 0 0 10px;}
  table tr td:last-child {border-radius:0 10px 10px 0;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;