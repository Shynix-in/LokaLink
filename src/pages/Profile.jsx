import { useState, useRef, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import { doc, getDoc, updateDoc, addDoc, collection, query, where, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

/* ── Icons ── */
const BellIcon        = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const UserIcon        = () => (<svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>);
const EditIcon        = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>);
const CameraIcon      = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>);
const CloseIcon       = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const ShieldIcon      = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>);
const CheckShieldIcon = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>);
const UploadIcon      = () => (<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>);

/* ── Shared input ── */
const inp = { padding:"10px 13px", backgroundColor:"#f8fafc", border:"1.5px solid #e2e8f0", borderRadius:10, fontSize:13, color:"#0f172a", outline:"none", width:"100%", boxSizing:"border-box", fontFamily:"'DM Sans',sans-serif", transition:"all 0.2s" };

const MField  = ({label,required,children}) => (
  <div style={{display:"flex",flexDirection:"column",gap:5}}>
    <label style={{fontSize:10,fontWeight:700,color:"#5a6a7a",textTransform:"uppercase",letterSpacing:"0.07em"}}>
      {label}
      {!required && (
        <span style={{color:"#a0aec0", fontWeight:500}}> (Optional)</span>
      )}
    </label>
    {children}
  </div>
);
const MInput  = ({value,onChange,placeholder,type="text",max,min}) => (<input style={inp} className="profile-input" type={type} value={value} onChange={onChange} placeholder={placeholder} max={max} min={min}/>);
const MSelect = ({value,onChange,children}) => (<select style={inp} className="profile-input" value={value} onChange={onChange}>{children}</select>);

const Field = ({label,value}) => (
  <div style={{display:"flex",flexDirection:"column",gap:5}}>
    <div style={{fontSize:11,fontWeight:700,color:"#a0aec0",letterSpacing:"0.08em",textTransform:"uppercase"}}>{label}</div>
    <div style={{fontSize:14,fontWeight:value?500:400,paddingBottom:12,borderBottom:"1px solid #f0f4f8",color:value?"#0f172a":"#c0ccd8"}}>{value||"Not set"}</div>
  </div>
);

/* ── Modal shell ── */
const ov = {
  overlay:    {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:20},
  box:        {backgroundColor:"#fff",borderRadius:22,width:"100%",maxWidth:560,maxHeight:"90vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  hdr:        {display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"20px 24px 14px",borderBottom:"1px solid #eef3f7",flexShrink:0},
  hdrTitle:   {fontSize:17,fontWeight:700,color:"#0f172a",marginBottom:2},
  hdrSub:     {fontSize:13,color:"#8a9ab0"},
  closeBtn:   {width:34,height:34,borderRadius:"50%",background:"#f0f4f8",border:"none",color:"#5a6a7a",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0,transition:"all 0.2s"},
  body:       {overflowY:"auto",padding:"18px 24px",display:"flex",flexDirection:"column",gap:14,flex:1},
  footer:     {display:"flex",gap:10,padding:"14px 24px",borderTop:"1px solid #eef3f7",flexShrink:0,justifyContent:"flex-end"},
  cancelBtn:  {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"},
  confirmBtn: {padding:"10px 24px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
};

/* ── Verify Modal ── */
function VerifyModal({onClose,onVerified,user={}}) {
  const [front,setFront]=useState(null);const [back,setBack]=useState(null);const [selfie,setSelfie]=useState(null);
  const [done,setDone]=useState(false);const [saving,setSaving]=useState(false);
  const fr=useRef();const br=useRef();const sr=useRef();

  const compressToBase64=(file,maxWidth=900,quality=0.65)=>new Promise((res,rej)=>{
    const reader=new FileReader();reader.onload=e=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas");let w=img.width,h=img.height;if(w>maxWidth){h=Math.round(h*maxWidth/w);w=maxWidth;}canvas.width=w;canvas.height=h;canvas.getContext("2d").drawImage(img,0,0,w,h);res(canvas.toDataURL("image/jpeg",quality));};img.onerror=rej;img.src=e.target.result;};reader.onerror=rej;reader.readAsDataURL(file);
  });

  const hf=setter=>async e=>{const file=e.target.files[0];if(!file)return;if(file.size>10*1024*1024){alert("Max 10MB");return;}setter(file);};

  const handleSubmit=async()=>{
    if(!front||!back||!selfie)return;setSaving(true);
    try{
      const[frontB64,backB64,selfieB64]=await Promise.all([compressToBase64(front),compressToBase64(back),compressToBase64(selfie)]);
      await addDoc(collection(db,"verificationRequests"),{userId:user.uid||"",firstName:user.firstName||"",lastName:user.lastName||"",email:user.email||"",frontId:frontB64,backId:backB64,selfieId:selfieB64,status:"pending",submittedAt:serverTimestamp()});
      if(user.uid)await updateDoc(doc(db,"users",user.uid),{verificationStatus:"pending"});
      onVerified();setDone(true);
    }catch(e){alert("Upload failed: "+e.message);}
    setSaving(false);
  };

  const UBox=({file,r,setter,label})=>(
    <div onClick={()=>r.current.click()} style={{border:`1.5px dashed ${file?"#1e3a5f":"#c0d0dc"}`,borderRadius:12,padding:"16px 14px",display:"flex",flexDirection:"column",alignItems:"center",gap:8,cursor:"pointer",backgroundColor:file?"#eef3f9":"#f8fafc",transition:"all 0.2s"}} className="upload-drop">
      <input type="file" accept="image/*" ref={r} style={{display:"none"}} onChange={hf(setter)}/>
      {file?<><div style={{fontSize:13,fontWeight:600,color:"#1e3a5f"}}>✓ {file.name}</div><div style={{fontSize:11,color:"#7a8a9a"}}>Click to change</div></>:<><UploadIcon/><div style={{fontSize:13,color:"#8a9ab0",textAlign:"center"}}>{label}</div></>}
    </div>
  );

  return (
    <div style={ov.overlay} onClick={onClose}>
      <div style={ov.box} onClick={e=>e.stopPropagation()}>
        {done?(
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:14,padding:"44px 36px",textAlign:"center"}}>
            <div style={{fontSize:54}}>✅</div>
            <h3 style={{fontSize:20,fontWeight:700,color:"#0f172a",margin:0}}>Submitted for Review!</h3>
            <p style={{fontSize:14,color:"#6a7a8a",lineHeight:1.7,maxWidth:340}}>Your documents have been submitted. You will be notified once the verification is approved or rejected.</p>
            <button style={ov.confirmBtn} className="modal-confirm-btn" onClick={onClose}>Done</button>
          </div>
        ):(
          <>
            <div style={ov.hdr}><div><div style={ov.hdrTitle}>Verify Your Account</div><div style={ov.hdrSub}>Upload a valid government-issued ID</div></div><button style={ov.closeBtn} className="modal-close-btn" onClick={onClose}><CloseIcon/></button></div>
            <div style={ov.body}>
              <div style={{display:"flex",gap:10,backgroundColor:"#eff6ff",borderRadius:12,padding:"12px 14px",alignItems:"flex-start"}}>
                <span style={{fontSize:18}}>ℹ️</span>
                <span style={{fontSize:13,color:"#1e40af",lineHeight:1.5}}>Accepted: PhilSys, Driver's License, Passport, SSS, GSIS, Voter's ID, Postal ID.</span>
              </div>
              <MField label="Front of ID" required><UBox file={front} r={fr} setter={setFront} label="Click to upload front of your ID"/></MField>
              <MField label="Back of ID" required><UBox file={back} r={br} setter={setBack} label="Click to upload back of your ID"/></MField>
              <MField label="Selfie holding your ID" required><UBox file={selfie} r={sr} setter={setSelfie} label="Click to upload a selfie with your ID"/></MField>
            </div>
            <div style={ov.footer}>
              <button style={ov.cancelBtn} className="modal-cancel-btn" onClick={onClose}>Cancel</button>
              <button style={{...ov.confirmBtn,opacity:(front&&back&&selfie&&!saving)?1:0.5}} className="modal-confirm-btn" onClick={handleSubmit} disabled={saving}>{saving?"Uploading…":"Submit for Verification"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function PhotoModal({currentPhoto,onClose,onSave}){
  const [preview,setPreview]=useState(currentPhoto);const ref=useRef();
  return(
    <div style={ov.overlay} onClick={onClose}><div style={{...ov.box,maxWidth:400}} onClick={e=>e.stopPropagation()}>
      <div style={ov.hdr}><div style={ov.hdrTitle}>Change Profile Photo</div><button style={ov.closeBtn} className="modal-close-btn" onClick={onClose}><CloseIcon/></button></div>
      <div style={{...ov.body,alignItems:"center",gap:16}}>
        <div style={{width:110,height:110,borderRadius:"50%",backgroundColor:"#eef3f9",border:"3px solid #c8d8e8",overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center",color:"#1e3a5f"}}>
          {preview?<img src={preview} alt="preview" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<UserIcon/>}
        </div>
        <input type="file" accept="image/*" ref={ref} style={{display:"none"}} onChange={e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=ev=>setPreview(ev.target.result);r.readAsDataURL(f);}}/>
        <button style={{...ov.cancelBtn,padding:"9px 22px"}} className="modal-cancel-btn" onClick={()=>ref.current.click()}>Choose Photo</button>
        <p style={{fontSize:12,color:"#9aabb8",textAlign:"center",margin:0}}>JPG or PNG. Max 5MB.</p>
      </div>
      <div style={ov.footer}><button style={ov.cancelBtn} className="modal-cancel-btn" onClick={onClose}>Cancel</button><button style={ov.confirmBtn} className="modal-confirm-btn" onClick={()=>{onSave(preview);onClose();}}>Save Photo</button></div>
    </div></div>
  );
}

function EditBasicModal({data,onClose,onSave}){
  const [f,setF]=useState({...data});const set=k=>e=>setF({...f,[k]:e.target.value});
  return(
    <div style={ov.overlay} onClick={onClose}><div style={ov.box} onClick={e=>e.stopPropagation()}>
      <div style={ov.hdr}><div><div style={ov.hdrTitle}>Edit Basic Information</div><div style={ov.hdrSub}>Update your personal details</div></div><button style={ov.closeBtn} className="modal-close-btn" onClick={onClose}><CloseIcon/></button></div>
      <div style={ov.body}><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <MField label="Full Name" required><MInput value={f.name} onChange={set("name")} placeholder="Full Name"/></MField>
        <MField label="Email Address" required><MInput value={f.email} onChange={set("email")} placeholder="Email" type="email"/></MField>
        <MField label="Phone Number"><MInput value={f.phone} onChange={set("phone")} placeholder="0900-0000-000"/></MField>
        <MField label="Date of Birth"><MInput value={f.birthday} onChange={set("birthday")} type="date" max={new Date().toISOString().split("T")[0]}/></MField>
        <MField label="Gender"><MSelect value={f.gender} onChange={set("gender")}><option value="">Select</option><option>Male</option><option>Female</option><option>Prefer not to say</option></MSelect></MField>
        <MField label="Civil Status"><MSelect value={f.civil} onChange={set("civil")}><option value="">Select</option><option>Single</option><option>Married</option><option>Widowed</option><option>Separated</option></MSelect></MField>
      </div></div>
      <div style={ov.footer}><button style={ov.cancelBtn} className="modal-cancel-btn" onClick={onClose}>Cancel</button><button style={ov.confirmBtn} className="modal-confirm-btn" onClick={()=>{onSave(f);onClose();}}>Save Changes</button></div>
    </div></div>
  );
}

function EditAddressModal({data,onClose,onSave}){
  const [f,setF]=useState({...data});const set=k=>e=>setF({...f,[k]:e.target.value});
  return(
    <div style={ov.overlay} onClick={onClose}><div style={ov.box} onClick={e=>e.stopPropagation()}>
      <div style={ov.hdr}><div><div style={ov.hdrTitle}>Edit Address</div><div style={ov.hdrSub}>Update your residential address</div></div><button style={ov.closeBtn} className="modal-close-btn" onClick={onClose}><CloseIcon/></button></div>
      <div style={ov.body}>
        <MField label="Street / Purok" required><MInput value={f.street} onChange={set("street")} placeholder="House No. / Street / Subd / Village"/></MField>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
          <MField label="Barangay" required><MInput value={f.barangay} onChange={set("barangay")} placeholder="Barangay name"/></MField>
          <MField label="City / Municipal" required><MInput value={f.city} onChange={set("city")} placeholder="City or municipality"/></MField>
          <MField label="Province" required><MInput value={f.province} onChange={set("province")} placeholder="Province"/></MField>
          <MField label="ZIP Code"><MInput value={f.zip} onChange={set("zip")} placeholder="e.g. 6000"/></MField>
        </div>
      </div>
      <div style={ov.footer}><button style={ov.cancelBtn} className="modal-cancel-btn" onClick={onClose}>Cancel</button><button style={ov.confirmBtn} className="modal-confirm-btn" onClick={()=>{onSave(f);onClose();}}>Save Changes</button></div>
    </div></div>
  );
}

/* ══════════════════════════════════════
   MAIN
══════════════════════════════════════ */
export default function Profile({ onNavigate, user = {} }) {
  const [basic,setBasicState] = useState({
    name:     user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||""),
    email:    user.email||"", phone:user.phone||"", birthday:user.birthday||"",
    gender:   user.gender||"", civil:user.civilStatus||"",
  });
  const [addr,setAddrState] = useState({
    street:user.street||"", barangay:user.barangay||"", city:user.city||"",
    province:user.province||"", zip:user.zip||"",
  });
  const [photo,setPhotoState]    = useState(user.photoUrl||null);
  const [verified,setVerified]   = useState(user.verified||false);
  const [verificationStatus,setVerificationStatus] = useState(user.verificationStatus||"");
  const [modal,setModal]         = useState(null);
  const [stats,setStats]         = useState({transactions:0,reservations:0,pending:0});
  const [notifications,setNotifications] = useState([]);
  const [showNotifs,setShowNotifs]       = useState(false);
  const [seenBroadcasts,setSeenBroadcasts] = useState(()=>{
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
    getDoc(doc(db,"users",user.uid)).then(snap=>{
      if(!snap.exists())return;const d=snap.data();
      setBasicState({name:d.firstName&&d.lastName?`${d.firstName} ${d.lastName}`:"",email:d.email||"",phone:d.phone||"",birthday:d.birthday||"",gender:d.gender||"",civil:d.civilStatus||""});
      setAddrState({street:d.street||"",barangay:d.barangay||"",city:d.city||"",province:d.province||"",zip:d.zip||""});
      if(d.photoUrl)setPhotoState(d.photoUrl);
      if(d.verified)setVerified(true);
      if(d.verificationStatus)setVerificationStatus(d.verificationStatus);
    }).catch(()=>{});
  },[user.uid]);

  useEffect(()=>{
    if(!user.uid)return;
    const u1=onSnapshot(query(collection(db,"formRequests"),where("userId","==",user.uid)),snap=>{const docs=snap.docs.map(d=>d.data());setStats(prev=>({...prev,transactions:docs.length,pending:docs.filter(d=>d.status==="Pending"||d.status==="For Review").length}));},()=>{});
    const u2=onSnapshot(query(collection(db,"reservations"),where("userId","==",user.uid)),snap=>setStats(prev=>({...prev,reservations:snap.docs.length})),()=>{});
    return()=>{u1();u2();};
  },[user.uid]);

  const setBasic=async f=>{setBasicState(f);if(!user.uid)return;const[firstName,...rest]=(f.name||"").trim().split(" ");const lastName=rest.join(" ");try{await updateDoc(doc(db,"users",user.uid),{firstName,lastName,email:f.email,phone:f.phone,birthday:f.birthday,gender:f.gender,civilStatus:f.civil});}catch(e){console.error(e);}};
  const setAddr=async f=>{setAddrState(f);if(!user.uid)return;try{await updateDoc(doc(db,"users",user.uid),{street:f.street,barangay:f.barangay,city:f.city,province:f.province,zip:f.zip});}catch(e){console.error(e);}};
  const setPhoto=async url=>{setPhotoState(url);if(!user.uid||!url)return;try{await updateDoc(doc(db,"users",user.uid),{photoUrl:url});}catch(e){console.error(e);}};

  const initials = basic.name?basic.name.split(" ").map(w=>w[0]).slice(0,2).join(""):"?";

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="Profile"
        userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")}
        userEmail={user.email||""}/>

      <div style={s.main}>

        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>My Profile</h1>
            <p style={s.headerSub}>Manage your personal information and account details</p>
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
        <div style={s.content}>

          {/* Left */}
          <div style={s.leftCol}>

            {/* Avatar card */}
            <div style={s.avatarCard}>
              <div style={s.avatarWrap}>
                <div style={s.avatarCircle}>
                  {photo?<img src={photo} alt="profile" style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"50%"}}/>:<UserIcon/>}
                </div>
                <button style={s.camBtn} className="cam-btn" onClick={()=>setModal("photo")}><CameraIcon/></button>
              </div>
              <div style={s.profName}>{basic.name||"Resident"}</div>
              <div style={s.profEmail}>{basic.email}</div>

              {/* Verification status */}
              {verified?(
                <div style={{...s.verifyBadge,color:"#059669",backgroundColor:"#ecfdf5"}}><CheckShieldIcon/> Account Verified</div>
              ):verificationStatus==="pending"?(
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                  <div style={{...s.verifyBadge,color:"#d97706",backgroundColor:"#fffbeb"}}><ShieldIcon/> Verification Pending</div>
                  <div style={{fontSize:11,color:"#92400e",textAlign:"center",lineHeight:1.4}}>Under review · 1–3 business days</div>
                </div>
              ):verificationStatus==="rejected"?(
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,width:"100%"}}>
                  <div style={{...s.verifyBadge,color:"#dc2626",backgroundColor:"#fff5f5"}}><ShieldIcon/> Verification Rejected</div>
                  <div style={{fontSize:11,color:"#991b1b",textAlign:"center",lineHeight:1.4}}>Please resubmit with valid documents.</div>
                  <button style={s.verifyBtn} className="verify-btn" onClick={()=>setModal("verify")}>Resubmit Documents</button>
                </div>
              ):(
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,width:"100%"}}>
                  <div style={{...s.verifyBadge,color:"#d97706",backgroundColor:"#fffbeb"}}><ShieldIcon/> Not Verified</div>
                  <button style={s.verifyBtn} className="verify-btn" onClick={()=>setModal("verify")}>Verify Account</button>
                </div>
              )}
            </div>

            {/* Stats card */}
            <div style={s.statsCard}>
              {[[stats.transactions,"Cert. Requests"],[stats.reservations,"Reservations"],[stats.pending,"Pending"]].map(([n,l],i,arr)=>(
                <div key={l}>
                  <div style={{display:"flex",flexDirection:"column",alignItems:"center",padding:"12px 0"}}>
                    <div style={{fontSize:"clamp(22px,2vw,28px)",fontWeight:800,color:"#1e3a5f",lineHeight:1}}>{n}</div>
                    <div style={{fontSize:11,color:"#7a8a9a",marginTop:3,fontWeight:500}}>{l}</div>
                  </div>
                  {i<arr.length-1&&<div style={{height:1,backgroundColor:"#f0f4f8",margin:"0 16px"}}/>}
                </div>
              ))}
            </div>
          </div>

          {/* Right */}
          <div style={s.rightCol}>
            <div style={s.infoCard}>
              <div style={s.cardHdr}>
                <div style={s.cardTitle}>Basic Information</div>
                <button style={s.editBtn} className="edit-btn" onClick={()=>setModal("basic")}><EditIcon/> Edit</button>
              </div>
              <div style={s.fieldsGrid}>
                <Field label="Full Name"     value={basic.name}/>
                <Field label="Email Address" value={basic.email}/>
                <Field label="Phone Number"  value={basic.phone}/>
                <Field label="Date of Birth" value={basic.birthday}/>
                <Field label="Gender"        value={basic.gender}/>
                <Field label="Civil Status"  value={basic.civil}/>
              </div>
            </div>
            <div style={s.infoCard}>
              <div style={s.cardHdr}>
                <div style={s.cardTitle}>Address</div>
                <button style={s.editBtn} className="edit-btn" onClick={()=>setModal("address")}><EditIcon/> Edit</button>
              </div>
              <div style={s.fieldsGrid}>
                <Field label="Street / Purok"  value={addr.street}/>
                <Field label="Barangay"         value={addr.barangay}/>
                <Field label="City / Municipal" value={addr.city}/>
                <Field label="Province"         value={addr.province}/>
                <Field label="ZIP Code"         value={addr.zip}/>
              </div>
            </div>
          </div>
        </div>
      </div>

      {modal==="verify"  &&<VerifyModal    onClose={()=>setModal(null)} onVerified={()=>setVerificationStatus("pending")} user={{uid:user.uid,firstName:user.firstName,lastName:user.lastName,email:user.email}}/>}
      {modal==="photo"   &&<PhotoModal     currentPhoto={photo} onClose={()=>setModal(null)} onSave={setPhoto}/>}
      {modal==="basic"   &&<EditBasicModal data={basic} onClose={()=>setModal(null)} onSave={setBasic}/>}
      {modal==="address" &&<EditAddressModal data={addr} onClose={()=>setModal(null)} onSave={setAddr}/>}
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
  breadLink:   {fontSize:13,color:"#1e3a5f",fontWeight:500},
  breadSep:    {fontSize:13,color:"#b0bec8"},
  breadCur:    {fontSize:13,color:"#8a9ab0"},

  content:     {display:"flex",gap:18,padding:"0 32px 24px",flex:1,minHeight:0,overflow:"hidden"},
  leftCol:     {display:"flex",flexDirection:"column",gap:14,width:280,flexShrink:0,overflowY:"auto"},
  rightCol:    {flex:1,display:"flex",flexDirection:"column",gap:14,minWidth:0,overflowY:"auto"},

  /* Avatar card */
  avatarCard:  {backgroundColor:"#fff",borderRadius:16,padding:"28px 22px 22px",display:"flex",flexDirection:"column",alignItems:"center",boxShadow:"0 1px 6px rgba(30,58,95,0.07)",flexShrink:0},
  avatarWrap:  {position:"relative",width:110,height:110,margin:"0 auto 16px"},
  avatarCircle:{width:"100%",height:"100%",borderRadius:"50%",backgroundColor:"#eef3f9",border:"3px solid #c8d8e8",color:"#1e3a5f",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"},
  camBtn:      {position:"absolute",bottom:2,right:2,width:32,height:32,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",border:"2.5px solid #fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",transition:"all 0.2s"},
  profName:    {fontSize:16,fontWeight:700,color:"#0f172a",textAlign:"center",lineHeight:1.4,marginBottom:4},
  profEmail:   {fontSize:12,color:"#8a9ab0",textAlign:"center",marginBottom:12},
  verifyBadge: {display:"flex",alignItems:"center",gap:5,fontSize:11,fontWeight:700,padding:"5px 14px",borderRadius:20,marginBottom:8},
  verifyBtn:   {width:"100%",padding:"9px 0",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},

  /* Stats card */
  statsCard:   {backgroundColor:"#fff",borderRadius:16,padding:"6px 0",boxShadow:"0 1px 6px rgba(30,58,95,0.07)"},

  /* Info cards */
  infoCard:    {backgroundColor:"#fff",borderRadius:16,padding:"22px 24px",boxShadow:"0 1px 6px rgba(30,58,95,0.07)"},
  cardHdr:     {display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18,flexShrink:0},
  cardTitle:   {fontSize:16,fontWeight:700,color:"#0f172a"},
  editBtn:     {display:"flex",alignItems:"center",gap:5,padding:"7px 16px",backgroundColor:"#eef3f9",border:"none",borderRadius:50,fontSize:12,fontWeight:600,color:"#1e3a5f",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"},
  fieldsGrid:  {display:"grid",gridTemplateColumns:"1fr 1fr",gap:"18px 40px",flex:1,alignContent:"start"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  input[type="date"]{cursor:pointer;color-scheme:light;}
  input[type="date"]::-webkit-calendar-picker-indicator{cursor:pointer;opacity:0.6;filter:invert(20%) sepia(50%) saturate(500%) hue-rotate(190deg);}
  .icon-btn:hover        {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .edit-btn:hover        {background:#dce8f0!important;}
  .verify-btn:hover      {background:#16304f!important;}
  .cam-btn:hover         {background:#16304f!important;}
  .modal-confirm-btn:hover{background:#16304f!important;}
  .modal-cancel-btn:hover {background:#e2e8f0!important;}
  .modal-close-btn:hover  {background:#e2e8f0!important;}
  .profile-input:focus   {border-color:#1e3a5f!important;background:#fff!important;}
  .upload-drop:hover     {border-color:#1e3a5f!important;background:#eef3f9!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;