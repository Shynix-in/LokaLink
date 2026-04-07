import { useState, useRef, useEffect } from "react";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import Sidebar from "../components/Sidebar";

/* ── Icons ── */
const BellIcon    = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const ChevronLeft = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>);
const UploadIcon  = () => (<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>);
const TrashIcon   = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>);

const compressToBase64 = (file, maxWidth=900, quality=0.65) => new Promise((res,rej)=>{
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let w=img.width, h=img.height;
      if(w>maxWidth){ h=Math.round(h*maxWidth/w); w=maxWidth; }
      canvas.width=w; canvas.height=h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      res(canvas.toDataURL("image/jpeg",quality));
    };
    img.onerror=rej; img.src=e.target.result;
  };
  reader.onerror=rej; reader.readAsDataURL(file);
});

const generateRefNo = () => `F-${Math.floor(100000 + Math.random() * 900000)}`;

const Field = ({label, required, error, children}) => (
  <div className={error?"field-error":""} style={{display:"flex",flexDirection:"column",gap:5}}>
    <label style={{fontSize:11,fontWeight:700,color:error?"#e05252":"#5a6a7a",textTransform:"uppercase",letterSpacing:"0.06em",display:"flex",alignItems:"center",gap:6}}>
      {label}
      {!required&&<span style={{fontSize:10,fontWeight:500,color:"#b0bec8",textTransform:"none",letterSpacing:0,fontStyle:"italic"}}>Optional</span>}
    </label>
    {children}
    {error&&<span style={{fontSize:11,color:"#e05252",fontWeight:500,marginTop:1}}>This field is required</span>}
  </div>
);

const Inp = ({placeholder,type="text",value,onChange,error,max}) => (
  <input
    style={{padding:"10px 13px",backgroundColor:error?"#fff5f5":"#f8fafc",border:`1.5px solid ${error?"#e05252":"#e2e8f0"}`,borderRadius:10,fontSize:13,color:"#0f172a",outline:"none",width:"100%",boxSizing:"border-box",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"}}
    className="form-input" placeholder={placeholder} type={type} value={value} onChange={onChange} max={max}/>
);

function ImageUploadBox({label, required, hint, preview, onFile, onClear, error}) {
  const ref = useRef();
  return (
    <Field label={label} required={required} error={error}>
      {preview ? (
        <div style={{position:"relative",borderRadius:10,overflow:"hidden",border:`1.5px solid ${error?"#e05252":"#c8dcea"}`}}>
          <img src={preview} alt="preview" style={{width:"100%",maxHeight:130,objectFit:"cover",display:"block"}}/>
          <button style={{position:"absolute",top:6,right:6,width:28,height:28,borderRadius:"50%",backgroundColor:"rgba(220,38,38,0.85)",border:"none",color:"#fff",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}
            onClick={e=>{e.preventDefault();onClear();}}><TrashIcon/></button>
          <div style={{position:"absolute",bottom:0,left:0,right:0,background:"rgba(30,58,95,0.55)",color:"#fff",fontSize:11,fontWeight:600,padding:"4px 10px",textAlign:"center"}}>✓ Uploaded — click 🗑 to change</div>
        </div>
      ):(
        <div style={{border:`1.5px dashed ${error?"#e05252":"#d0dae5"}`,borderRadius:10,padding:"20px 16px",display:"flex",flexDirection:"column",alignItems:"center",gap:8,cursor:"pointer",backgroundColor:error?"#fff5f5":"#f8fafc",transition:"all 0.2s",minHeight:90,justifyContent:"center"}}
          className="upload-box" onClick={()=>ref.current.click()}>
          <UploadIcon/>
          <span style={{fontSize:12,color:error?"#e05252":"#9aabb8",textAlign:"center",lineHeight:1.5}}>
            {hint||"Click to upload"}<br/><span style={{fontSize:11,color:"#b0bec8"}}>JPG, PNG — up to 10MB</span>
          </span>
        </div>
      )}
      <input ref={ref} type="file" accept="image/*" style={{display:"none"}}
        onChange={async e=>{const file=e.target.files[0];if(!file)return;if(file.size>10*1024*1024){alert("File too large — max 10MB");return;}onFile(file);e.target.value="";}}/>
    </Field>
  );
}

const SectionTitle = ({icon,children}) => (
  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
    {icon&&<span style={{fontSize:16}}>{icon}</span>}
    <div style={{fontSize:13,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.06em"}}>{children}</div>
  </div>
);

const REQUIRED = ["firstName","lastName","address","birthday","placeOfBirth","precinctNo","contact","purpose","height","weight","guardianName","guardianAddress","guardianContact","relationship"];

const getInitialForm = (user = {}) => ({
  firstName: user.firstName || "", lastName: user.lastName || "", middleName: "",
  address: user.street ? `${user.street}, ${user.barangay || ""}` : "",
  birthday: "", placeOfBirth: "", precinctNo: "",
  contact: user.phone || "", purpose: "",
  gender: "Male / Lalake", civilStatus: "Single",
  height: "", weight: "",
  guardianName: "", guardianAddress: "", guardianContact: "", relationship: "",
  userId: user.uid || "",
});

export default function FormClearance({ onNavigate, user={} }) {
  const initials = user.firstName&&user.lastName?`${user.firstName[0]}${user.lastName[0]}`:"?";
  const scrollRef = useRef();

  const [shipping,     setShipping]     = useState("");
  const [submitted,    setSubmitted]    = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [refNo,        setRefNo]        = useState("");
  const [errors,       setErrors]       = useState({});
  const [photoFile,    setPhotoFile]    = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [id1File,      setId1File]      = useState(null);
  const [id1Preview,   setId1Preview]   = useState(null);
  const [id2File,      setId2File]      = useState(null);
  const [id2Preview,   setId2Preview]   = useState(null);
  const [draftLoaded,  setDraftLoaded]  = useState(false);
  const [form, setForm] = useState(() => getInitialForm(user));

  const DRAFT_KEY = useRef(`draft_clearance_${user.uid||"guest"}`).current;

  useEffect(()=>{
    try{
      const saved = localStorage.getItem(DRAFT_KEY) || localStorage.getItem(`draft_clearance_guest`);
      if(saved){ const {form:f,shipping:sh}=JSON.parse(saved); if(f)setForm(p=>({...p,...f})); if(sh)setShipping(sh); setDraftLoaded(true); }
    }catch(_){}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const saveDraft = () => { try{ localStorage.setItem(DRAFT_KEY,JSON.stringify({form,shipping})); onNavigate("forms"); }catch(e){console.error(e);} };
  const clearDraft = () => { try{ localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(`draft_clearance_guest`); }catch(_){} };
  const handleClearDraft = () => { clearDraft(); setForm(getInitialForm(user)); setShipping(""); setErrors({}); setPhotoFile(null); setPhotoPreview(null); setId1File(null); setId1Preview(null); setId2File(null); setId2Preview(null); setDraftLoaded(false); };

  const set = k => e => { setForm(p=>({...p,[k]:e.target.value})); if(errors[k])setErrors(p=>({...p,[k]:false})); };
  const sel = (err) => ({padding:"10px 13px",backgroundColor:err?"#fff5f5":"#f8fafc",border:`1.5px solid ${err?"#e05252":"#e2e8f0"}`,borderRadius:10,fontSize:13,color:"#0f172a",outline:"none",width:"100%",boxSizing:"border-box",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"});

  const handleSubmit = async () => {
    const errs={};
    REQUIRED.forEach(k=>{if(!form[k]?.trim())errs[k]=true;});
    if(!photoFile) errs.photo=true;
    if(!id1File)   errs.id1=true;
    if(!shipping)  errs.shipping=true;
    if(Object.keys(errs).length>0){ setErrors(errs); setTimeout(()=>{const el=document.querySelector(".field-error");if(el)el.scrollIntoView({behavior:"smooth",block:"center"});},50); return; }
    setSubmitting(true);
    try{
      const referenceNo = generateRefNo();
      const [photoB64,id1B64,id2B64] = await Promise.all([
        compressToBase64(photoFile), compressToBase64(id1File),
        id2File?compressToBase64(id2File):Promise.resolve(null),
      ]);
      await addDoc(collection(db,"formRequests"),{
        ...form, type:"Barangay Clearance", status:"Pending",
        residentName:`${form.firstName} ${form.lastName}`.trim(),
        deliveryMethod:shipping==="deliver"?"For Delivery":"For Pickup",
        submittedAt:serverTimestamp(), referenceNo,
        applicantPhoto:photoB64, govId1:id1B64,
        ...(id2B64&&{govId2:id2B64}),
      });
      setRefNo(referenceNo); setSubmitted(true); clearDraft();
    }catch(e){console.error(e);alert("Submission failed: "+e.message);setSubmitting(false);}
  };

  if(submitted) return (
    <div style={s.page}>
      <Sidebar onNavigate={onNavigate} activePage="Forms" userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")} userEmail={user.email||""}/>
      <div style={s.main}>
        <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:14,padding:40,textAlign:"center"}}>
          <div style={{fontSize:52}}>✅</div>
          <h2 style={{fontSize:24,fontWeight:800,color:"#0f172a",margin:0}}>Application Submitted!</h2>
          <p style={{fontSize:14,color:"#6a7a8a",maxWidth:420,lineHeight:1.7,margin:0}}>Your Barangay Clearance application has been received. You'll be notified once it's ready.</p>
          <div style={{backgroundColor:"#eef3f9",border:"1.5px solid #c8d8ea",borderRadius:14,padding:"14px 32px",display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
            <span style={{fontSize:11,fontWeight:700,color:"#7a8a9a",textTransform:"uppercase",letterSpacing:"0.08em"}}>Reference Number</span>
            <span style={{fontSize:24,fontWeight:800,color:"#1e3a5f",letterSpacing:"0.08em",fontFamily:"monospace"}}>{refNo}</span>
          </div>
          <p style={{fontSize:12,color:"#9aabb8",margin:0}}>Please keep this reference number for tracking purposes.</p>
          <button style={{...s.submitBtn,width:"auto",padding:"11px 32px",marginTop:4}} onClick={()=>onNavigate("forms")}>← Back to Forms</button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={s.page}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="Forms" userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")} userEmail={user.email||""}/>
      <div style={s.main}>
        <div style={s.header}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <button style={s.backBtn} className="back-btn" onClick={()=>onNavigate("forms")}><ChevronLeft/></button>
            <div>
              <h1 style={s.headerTitle}>Barangay Clearance ID Form</h1>
              <p style={s.headerSub}>Confirms residency and good standing within the barangay</p>
            </div>
          </div>
          <div style={s.headerRight}>
            <button style={s.iconBtn} className="icon-btn"><BellIcon/></button>
            <div style={s.avatar}>{initials}</div>
          </div>
        </div>
        <div style={s.breadcrumb}>
          <span style={s.breadLink} onClick={()=>onNavigate("forms")}>Forms</span>
          <span style={s.breadSep}>›</span>
          <span style={s.breadCur}>Clearance ID Application</span>
        </div>
        <div style={s.scrollArea} ref={scrollRef}>
          <div style={s.formCard}>
            {draftLoaded&&(
              <div style={{backgroundColor:"#fffbeb",border:"1px solid #fde68a",borderRadius:10,padding:"9px 14px",fontSize:12,color:"#92400e",display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                <span>📝 Draft loaded — your previously saved progress has been restored.</span>
                <button style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:"#d97706",fontWeight:600,fontFamily:"'DM Sans',sans-serif",padding:0}} onClick={handleClearDraft}>Clear draft</button>
              </div>
            )}
            <div style={s.section}>
              <SectionTitle icon="👤">Personal Information</SectionTitle>
              <div style={s.dividerThin}/>
              <div style={s.row3}>
                <Field label="First Name / Pangalan" required error={errors.firstName}><Inp placeholder="First Name" value={form.firstName} onChange={set("firstName")} error={errors.firstName}/></Field>
                <Field label="Middle Name"><Inp placeholder="Middle Name" value={form.middleName} onChange={set("middleName")}/></Field>
                <Field label="Surname / Apelyido" required error={errors.lastName}><Inp placeholder="Surname" value={form.lastName} onChange={set("lastName")} error={errors.lastName}/></Field>
              </div>
              <div style={s.row2}>
                <Field label="Address / Tirahan" required error={errors.address}><Inp placeholder="No. of House / Street / Subd / Village" value={form.address} onChange={set("address")} error={errors.address}/></Field>
                <Field label="Birthday / Kaarawan" required error={errors.birthday}><Inp type="date" value={form.birthday} onChange={set("birthday")} max={new Date().toISOString().split("T")[0]} error={errors.birthday}/></Field>
              </div>
              <div style={s.row2}>
                <Field label="Place of Birth / Lugar ng Kapanganakan" required error={errors.placeOfBirth}><Inp placeholder="e.g. Quezon City" value={form.placeOfBirth} onChange={set("placeOfBirth")} error={errors.placeOfBirth}/></Field>
                <Field label="Precinct Number" required error={errors.precinctNo}><Inp placeholder="Precinct No." value={form.precinctNo} onChange={set("precinctNo")} error={errors.precinctNo}/></Field>
              </div>
              <div style={s.row2}>
                <Field label="Contact Number" required error={errors.contact}><Inp placeholder="0900-0000-000" value={form.contact} onChange={set("contact")} error={errors.contact}/></Field>
                <Field label="Purpose" required error={errors.purpose}><Inp placeholder="State purpose" value={form.purpose} onChange={set("purpose")} error={errors.purpose}/></Field>
              </div>
              <div style={s.row2}>
                <Field label="Gender / Kasarian" required><select style={sel(false)} className="form-input" value={form.gender} onChange={set("gender")}><option>Male / Lalake</option><option>Female / Babae</option></select></Field>
                <Field label="Civil Status / Katayuan" required><select style={sel(false)} className="form-input" value={form.civilStatus} onChange={set("civilStatus")}><option>Single</option><option>Married</option><option>Widowed</option><option>Separated</option></select></Field>
              </div>
              <div style={s.row2}>
                <Field label="Height" required error={errors.height}><Inp placeholder="e.g. 5'6" value={form.height} onChange={set("height")} error={errors.height}/></Field>
                <Field label="Weight" required error={errors.weight}><Inp placeholder="e.g. 65kg" value={form.weight} onChange={set("weight")} error={errors.weight}/></Field>
              </div>
            </div>
            <div style={s.divider}/>
            <div style={s.section}>
              <SectionTitle icon="🚨">Contact Person in Case of Emergency</SectionTitle>
              <div style={s.dividerThin}/>
              <Field label="Name of Parents/Guardian" required error={errors.guardianName}><Inp placeholder="Full Name" value={form.guardianName} onChange={set("guardianName")} error={errors.guardianName}/></Field>
              <Field label="Address / Tirahan" required error={errors.guardianAddress}><Inp placeholder="No. of House / Street / Subd / Village" value={form.guardianAddress} onChange={set("guardianAddress")} error={errors.guardianAddress}/></Field>
              <div style={s.row2}>
                <Field label="Contact Number" required error={errors.guardianContact}><Inp placeholder="0900-0000-000" value={form.guardianContact} onChange={set("guardianContact")} error={errors.guardianContact}/></Field>
                <Field label="Relationship" required error={errors.relationship}><Inp placeholder="e.g. Father, Mother" value={form.relationship} onChange={set("relationship")} error={errors.relationship}/></Field>
              </div>
            </div>
            <div style={s.divider}/>
            <div style={s.section}>
              <SectionTitle icon="📎">Upload Documents</SectionTitle>
              <div style={s.dividerThin}/>
              <div style={{backgroundColor:"#eef6fb",borderRadius:10,padding:"10px 14px",fontSize:12,color:"#1e3a5f",lineHeight:1.6,marginBottom:4}}>ℹ️ Images are automatically compressed before upload. Max 10MB per file. JPG or PNG only.</div>
              <div style={s.row3}>
                <ImageUploadBox label="Your Photo" required hint="Upload a clear photo of yourself" preview={photoPreview} error={errors.photo} onFile={f=>{setPhotoFile(f);setPhotoPreview(URL.createObjectURL(f));setErrors(p=>({...p,photo:false}));}} onClear={()=>{setPhotoFile(null);setPhotoPreview(null);}}/>
                <ImageUploadBox label="Government ID #1" required hint="PhilSys, Driver's License, Passport, etc." preview={id1Preview} error={errors.id1} onFile={f=>{setId1File(f);setId1Preview(URL.createObjectURL(f));setErrors(p=>({...p,id1:false}));}} onClear={()=>{setId1File(null);setId1Preview(null);}}/>
                <ImageUploadBox label="Government ID #2" hint="Second ID (optional but recommended)" preview={id2Preview} onFile={f=>{setId2File(f);setId2Preview(URL.createObjectURL(f));}} onClear={()=>{setId2File(null);setId2Preview(null);}}/>
              </div>
            </div>
            <div style={s.divider}/>
            <div style={s.section}>
              <SectionTitle icon="🚚">Delivery Method</SectionTitle>
              <div style={s.dividerThin}/>
              {errors.shipping&&<div style={{fontSize:11,color:"#e05252",fontWeight:500,marginBottom:6}}>Please select a delivery method</div>}
              <div style={{display:"flex",gap:12}}>
                {[{val:"pickup",title:"Pick Up",fee:null,desc:"Claim within 24 hours after submission. Available 8am–5pm at the barangay hall."},{val:"deliver",title:"For Delivery",fee:"₱50",desc:"Cut off for delivery is 5:00 PM. No delivery Saturday and Sunday."}].map(opt=>(
                  <label key={opt.val} style={{...s.shippingCard,borderColor:errors.shipping&&!shipping?"#e05252":shipping===opt.val?"#1e3a5f":"#e2e8f0",backgroundColor:shipping===opt.val?"#eef3f9":"#fff",boxShadow:shipping===opt.val?"0 0 0 2px #1e3a5f":"none"}} className="shipping-card">
                    <input type="radio" name="shipping" value={opt.val} checked={shipping===opt.val} onChange={()=>{setShipping(opt.val);setErrors(p=>({...p,shipping:false}));}} style={{accentColor:"#1e3a5f",flexShrink:0,marginTop:2}}/>
                    <div>
                      <div style={{fontSize:13,fontWeight:700,color:"#0f172a",marginBottom:3}}>{opt.title}{opt.fee&&<span style={{marginLeft:7,fontSize:12,fontWeight:700,color:"#d97706",backgroundColor:"#fef3c7",padding:"2px 8px",borderRadius:20}}>{opt.fee} fee</span>}</div>
                      <div style={{fontSize:12,color:"#6a7a8a",lineHeight:1.55}}>{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginTop:8,paddingTop:20,borderTop:"1px solid #f0f4f8"}}>
              <button style={{padding:"11px 22px",backgroundColor:"transparent",color:"#9aabb8",border:"1.5px solid #e2e8f0",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap"}} className="cancel-btn" onClick={()=>onNavigate("forms")}>Cancel</button>
              <div style={{display:"flex",gap:8}}>
                <button style={{padding:"11px 22px",backgroundColor:"#fff",color:"#1e3a5f",border:"1.5px solid #1e3a5f",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap"}} className="draft-btn" disabled={submitting} onClick={saveDraft}>Save as Draft</button>
                <button style={{padding:"11px 22px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",opacity:submitting?0.7:1,whiteSpace:"nowrap"}} className="submit-btn" disabled={submitting} onClick={handleSubmit}>{submitting?"Submitting…":"Submit Application"}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  page:{display:"flex",height:"100vh",fontFamily:"'DM Sans',sans-serif",backgroundColor:"#f0f4f8",overflow:"hidden"},
  main:{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0},
  header:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"20px 32px 10px",flexShrink:0},
  headerTitle:{fontSize:"clamp(20px,1.8vw,26px)",fontWeight:800,color:"#0f172a",margin:"0 0 3px",letterSpacing:"-0.4px"},
  headerSub:{fontSize:"clamp(12px,0.9vw,13px)",color:"#7a8a9a",margin:0},
  headerRight:{display:"flex",alignItems:"center",gap:10,flexShrink:0},
  backBtn:{width:34,height:34,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#1e3a5f",transition:"all 0.2s",flexShrink:0},
  iconBtn:{width:38,height:38,borderRadius:"50%",border:"1.5px solid #dce8f0",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",color:"#4a5a6a",transition:"all 0.2s"},
  avatar:{width:38,height:38,borderRadius:"50%",backgroundColor:"#1e3a5f",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700},
  breadcrumb:{display:"flex",alignItems:"center",gap:5,padding:"0 32px 10px",flexShrink:0},
  breadLink:{fontSize:13,color:"#1e3a5f",fontWeight:500,cursor:"pointer"},
  breadSep:{fontSize:13,color:"#b0bec8"},
  breadCur:{fontSize:13,color:"#8a9ab0"},
  scrollArea:{flex:1,overflowY:"auto",padding:"0 32px 24px"},
  formCard:{backgroundColor:"#fff",borderRadius:18,padding:"24px 28px",display:"flex",flexDirection:"column",gap:0,boxShadow:"0 1px 6px rgba(30,58,95,0.07)",border:"1px solid #e8eff5",maxWidth:860,margin:"0 auto",width:"100%"},
  section:{display:"flex",flexDirection:"column",gap:12,paddingBottom:20},
  divider:{height:1,backgroundColor:"#f0f4f8",margin:"4px 0 20px"},
  dividerThin:{height:1,backgroundColor:"#f0f4f8",marginBottom:12},
  row2:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12},
  row3:{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12},
  shippingCard:{display:"flex",gap:10,alignItems:"flex-start",flex:1,padding:"12px 16px",borderRadius:12,border:"1.5px solid #e2e8f0",cursor:"pointer",transition:"all 0.2s",backgroundColor:"#fff"},
  submitBtn:{marginTop:8,padding:"12px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",width:"100%",letterSpacing:"0.02em"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  input[type="date"]{cursor:pointer;color-scheme:light;}
  input[type="date"]::-webkit-calendar-picker-indicator{cursor:pointer;opacity:0.6;filter:invert(20%) sepia(50%) saturate(500%) hue-rotate(190deg);}
  .form-input:focus{border-color:#1e3a5f!important;background:#fff!important;box-shadow:0 0 0 3px rgba(30,58,95,0.07);}
  .submit-btn:hover:not(:disabled){background:#16304f!important;transform:translateY(-1px);box-shadow:0 6px 18px rgba(30,58,95,0.28);}
  .draft-btn:hover:not(:disabled){background:#eef3f9!important;transform:translateY(-1px);}
  .cancel-btn:hover{color:#5a6a7a!important;border-color:#c8d4de!important;}
  .back-btn:hover{background:#f0f6ff!important;border-color:#1e3a5f!important;}
  .icon-btn:hover{border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .upload-box:hover{border-color:#1e3a5f!important;background:#eef6fa!important;}
  .shipping-card:hover{border-color:#1e3a5f!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;