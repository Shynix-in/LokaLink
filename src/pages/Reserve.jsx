import { useState, useEffect } from "react";
import { collection, onSnapshot, addDoc, serverTimestamp, query, where, updateDoc, doc } from "firebase/firestore";
import { db } from "../firebase";
import Sidebar from "../components/Sidebar";

/* ── Icons ── */
const BellIcon     = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>);
const SearchIcon   = () => (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>);
const CalendarIcon = () => (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>);
const UsersIcon    = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>);
const CloseIcon    = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>);
const PinIcon      = () => (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>);

const TAG_COLOR = {Sports:"#059669",Events:"#1e3a5f",Recreation:"#0891b2",Meeting:"#8b5cf6",Others:"#d97706"};

const generateRefNo = () => `R-${Math.floor(100000 + Math.random() * 900000)}`;

const FacilityImage = ({color1,color2,photoUrl}) => (
  <div style={{width:"100%",height:180,borderRadius:"18px 18px 0 0",background:`linear-gradient(140deg,${color1||"#1e3a5f"} 0%,${color2||"#0d2137"} 100%)`,flexShrink:0,overflow:"hidden"}}>
    {photoUrl
      ?<img src={photoUrl} alt="facility" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>
      :<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:60,opacity:0.25,color:"#fff"}}>🏛️</div>}
  </div>
);

const timeSlots = ["7:00 AM","8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM"];
const minp = {padding:"10px 13px",backgroundColor:"#f8fafc",border:"1.5px solid #e2e8f0",borderRadius:10,fontSize:13,color:"#0f172a",outline:"none",width:"100%",boxSizing:"border-box",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"};

const MField = ({ label, required, optional, error, children }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
    <label style={{ fontSize: 10, fontWeight: 700, color: "#5a6a7a", textTransform: "uppercase", letterSpacing: "0.07em" }}>
      {label}{" "}
      {optional && <span style={{ color: "#9aabb8", fontWeight: 400, fontSize: 9 }}>(Optional)</span>}
      {/* removed red asterisk for required */}
    </label>
    {children}
    {error && <span style={{ fontSize: 11, color: "#e05252" }}>{error}</span>}
  </div>
);
const MInput = ({value,onChange,placeholder,type="text",error}) => (
  <input style={{...minp,borderColor:error?"#e05252":"#e2e8f0",backgroundColor:error?"#fff5f5":"#f8fafc"}} className="modal-input" type={type} value={value} onChange={onChange} placeholder={placeholder}/>
);

const STEPS = [{id:1,label:"Facility",icon:"🏛️"},{id:2,label:"Your Info",icon:"👤"},{id:3,label:"Schedule",icon:"📅"},{id:4,label:"Details",icon:"📝"},{id:5,label:"Confirm",icon:"✅"}];

function StepBar({current}) {
  return (
    <div style={{display:"flex",alignItems:"center",padding:"14px 22px 0",flexShrink:0}}>
      {STEPS.map((st,i)=>(
        <div key={st.id} style={{display:"flex",alignItems:"center",flex:i<STEPS.length-1?1:"none"}}>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <div style={{width:30,height:30,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,transition:"all 0.25s",backgroundColor:current>st.id?"#059669":current===st.id?"#1e3a5f":"#e8eff5",color:current>=st.id?"#fff":"#9aabb8"}}>
              {current>st.id?"✓":st.icon}
            </div>
            <div style={{fontSize:9,fontWeight:700,color:current===st.id?"#1e3a5f":current>st.id?"#059669":"#b0bec8",textTransform:"uppercase",letterSpacing:"0.05em",whiteSpace:"nowrap"}}>{st.label}</div>
          </div>
          {i<STEPS.length-1&&<div style={{flex:1,height:2,margin:"0 4px",marginBottom:16,borderRadius:2,backgroundColor:current>st.id?"#059669":"#e8eff5",transition:"background 0.3s"}}/>}
        </div>
      ))}
    </div>
  );
}

function ReservationModal({facility,onClose,user={}}) {
  const [step,   setStep]   = useState(1);
  const [form,   setForm]   = useState({name:`${user.firstName||""} ${user.lastName||""}`.trim(),contact:user.phone||"",date:"",timeFrom:"",timeTo:"",pax:"",purpose:"",notes:""});
  const [errors, setErrors] = useState({});
  const [done,   setDone]   = useState(false);
  const [saving, setSaving] = useState(false);
  const [refNo,  setRefNo]  = useState("");

  const set = f => e => { setForm(p=>({...p,[f]:e.target.value})); setErrors(p=>({...p,[f]:undefined})); };
  const todayStr = new Date().toISOString().split("T")[0];

  const toMins = t => {
    if(!t)return 0;
    const [time,period]=t.split(" ");let [h,m]=time.split(":").map(Number);
    if(period==="PM"&&h!==12)h+=12;if(period==="AM"&&h===12)h=0;return h*60+m;
  };

  const validateStep = () => {
    const e={};
    if(step===2){if(!form.name.trim())e.name="Required";if(!form.contact.trim())e.contact="Required";}
    if(step===3){
      if(!form.date)e.date="Required";else if(form.date<todayStr)e.date="Cannot book a past date";
      if(!form.timeFrom)e.timeFrom="Required";if(!form.timeTo)e.timeTo="Required";
      else if(form.timeFrom&&form.timeTo&&toMins(form.timeTo)<=toMins(form.timeFrom))e.timeTo="End time must be after start time";
    }
    if(step===4){if(!form.purpose.trim())e.purpose="Required";}
    setErrors(e);return Object.keys(e).length===0;
  };

  const next = () => { if(validateStep())setStep(p=>p+1); };
  const back = () => { setErrors({});setStep(p=>p-1); };

  const submit = async () => {
    setSaving(true);
    try{
      const referenceNo = generateRefNo();
      await addDoc(collection(db,"reservations"),{
        residentName:form.name.trim(), contact:form.contact.trim(),
        facility:facility.name, facilityId:facility.id||"",
        date:form.date, timeFrom:form.timeFrom, timeTo:form.timeTo,
        dateTime:`${form.date} ${form.timeFrom} – ${form.timeTo}`,
        guests:form.pax||"0", purpose:form.purpose.trim(), notes:form.notes.trim(),
        status:"Pending", userId:user.uid||"",
        submittedBy:`${user.firstName||""} ${user.lastName||""}`.trim(),
        createdAt:serverTimestamp(), referenceNo,
      });
      setRefNo(referenceNo);
      setDone(true);
    }catch(err){console.error(err);alert("Failed to submit: "+err.message);}
    setSaving(false);
  };

  return (
    <div style={ov.overlay} onClick={onClose}>
      <div style={ov.box} onClick={e=>e.stopPropagation()}>

        <div style={{background:`linear-gradient(135deg,${facility.color1||"#1e3a5f"},${facility.color2||"#0d2137"})`,padding:"16px 22px",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0,borderRadius:"22px 22px 0 0"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:40,height:40,borderRadius:10,backgroundColor:"rgba(255,255,255,0.18)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}}>🏛️</div>
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"#fff"}}>{facility.name}</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.72)"}}>Max {facility.capacity} pax · {facility.available}</div>
            </div>
          </div>
          <button style={ov.closeBtn} className="modal-close-btn" onClick={onClose}><CloseIcon/></button>
        </div>

        {done ? (
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:12,padding:"36px 32px",textAlign:"center"}}>
            <div style={{fontSize:52}}>✅</div>
            <h3 style={{fontSize:19,fontWeight:700,color:"#0f172a",margin:0}}>Reservation Submitted!</h3>
            <p style={{fontSize:13,color:"#6a7a8a",lineHeight:1.7,maxWidth:360,margin:0}}>
              Your booking for <strong>{facility.name}</strong> on <strong>{form.date}</strong> from <strong>{form.timeFrom}</strong> to <strong>{form.timeTo}</strong> has been received. You'll be notified once it's approved.
            </p>
            <div style={{backgroundColor:"#eef3f9",border:"1.5px solid #c8d8ea",borderRadius:14,padding:"12px 32px",display:"flex",flexDirection:"column",alignItems:"center",gap:4,width:"100%",maxWidth:260}}>
              <span style={{fontSize:11,fontWeight:700,color:"#7a8a9a",textTransform:"uppercase",letterSpacing:"0.08em"}}>Reference Number</span>
              <span style={{fontSize:22,fontWeight:800,color:"#1e3a5f",letterSpacing:"0.08em",fontFamily:"monospace"}}>{refNo}</span>
            </div>
            <p style={{fontSize:12,color:"#9aabb8",margin:0}}>Please keep this reference number for tracking purposes.</p>
            <button style={{...ov.confirmBtn,marginTop:4,padding:"11px 32px",flex:"none"}} className="modal-confirm-btn" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <StepBar current={step}/>
            <div style={{overflowY:"auto",padding:"18px 22px 14px",display:"flex",flexDirection:"column",gap:14,flex:1}}>

              {step===1&&(
                <>
                  <div style={{fontSize:13,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2}}>Facility Overview</div>
                  {(facility.desc||facility.rules)&&(
                    <div style={{display:"flex",flexDirection:"column",gap:8}}>
                      {facility.desc&&<div style={{fontSize:13,color:"#4a5a6a",lineHeight:1.65,backgroundColor:"#f8fafc",borderRadius:10,padding:"12px 14px"}}>{facility.desc}</div>}
                      {facility.rules&&<div style={{fontSize:12,color:"#7a8a9a",backgroundColor:"#f0f4f8",borderRadius:10,padding:"10px 14px"}}>📋 {facility.rules}</div>}
                    </div>
                  )}
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                    {[["Max Capacity",`${facility.capacity} pax`],["Availability",facility.available],["Location",facility.location||"—"],["Tag",facility.tag||"—"]].map(([l,v])=>(
                      <div key={l} style={{backgroundColor:"#f8fafc",borderRadius:10,padding:"10px 14px"}}>
                        <div style={{fontSize:10,fontWeight:800,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3}}>{l}</div>
                        <div style={{fontSize:13,fontWeight:600,color:"#0f172a"}}>{v}</div>
                      </div>
                    ))}
                  </div>
                  {facility.amenities&&(
                    <div>
                      <div style={{fontSize:10,fontWeight:800,color:"#a0aec0",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}>Amenities</div>
                      <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                        {facility.amenities.split(",").map(a=>a.trim()).filter(Boolean).map((a,i)=>(
                          <span key={i} style={{fontSize:12,padding:"4px 10px",borderRadius:20,backgroundColor:"#eef3f9",color:"#1e3a5f",fontWeight:600}}>{a}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {step===2 && (
                <>
                  <div style={{fontSize:13,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2}}>Your Information</div>
                  <MField label="Full Name" required error={errors.name}>
                    <MInput value={form.name} onChange={set("name")} placeholder="Juan Dela Cruz" error={errors.name}/>
                  </MField>
                  <MField label="Contact Number" optional error={errors.contact}>
                    <MInput value={form.contact} onChange={set("contact")} placeholder="0900-0000-000" error={errors.contact}/>
                  </MField>
                </>
              )}

              {step===3 && (
                <>
                  <div style={{fontSize:13,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2}}>Schedule</div>
                  <MField label="Date of Reservation" required error={errors.date}>
                    <MInput type="date" value={form.date} onChange={set("date")} error={errors.date} min={todayStr}/>
                  </MField>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    <MField label="Time From" required error={errors.timeFrom}>
                      <select style={{...minp,borderColor:errors.timeFrom?"#e05252":"#e2e8f0"}} value={form.timeFrom} onChange={set("timeFrom")}>
                        <option value="">Select time</option>{timeSlots.map(t=><option key={t}>{t}</option>)}
                      </select>
                    </MField>
                    <MField label="Time To" required error={errors.timeTo}>
                      <select style={{...minp,borderColor:errors.timeTo?"#e05252":"#e2e8f0"}} value={form.timeTo} onChange={set("timeTo")}>
                        <option value="">Select time</option>{timeSlots.map(t=><option key={t}>{t}</option>)}
                      </select>
                    </MField>
                  </div>
                  <MField label="Expected Attendees" optional>
                    <MInput type="number" value={form.pax} onChange={set("pax")} placeholder={`Max ${facility.capacity} pax`}/>
                  </MField>
                </>
              )}

              {step===4&&(
                <>
                  <div style={{fontSize:13,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2}}>Details</div>
                  <MField label="Purpose of Reservation" required error={errors.purpose}>
                    <textarea style={{...minp,minHeight:90,resize:"vertical",borderColor:errors.purpose?"#e05252":"#e2e8f0"}} value={form.purpose} onChange={set("purpose")} placeholder="e.g. Birthday party, sports tournament…"/>
                  </MField>
                  <MField label="Additional Notes" optional>
                    <textarea style={{...minp,minHeight:72,resize:"vertical"}} value={form.notes} onChange={set("notes")} placeholder="Any special setup or equipment requests…"/>
                  </MField>
                </>
              )}

              {step===5&&(
                <>
                  <div style={{fontSize:13,fontWeight:800,color:"#1e3a5f",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2}}>Review Your Booking</div>
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {[
                      ["Facility",  facility.name],
                      ["Name",      form.name],
                      ["Contact",   form.contact],
                      ["Date",      form.date],
                      ["Time",      `${form.timeFrom} – ${form.timeTo}`],
                      ["Attendees", form.pax?`${form.pax} pax`:"Not specified"],
                      ["Purpose",   form.purpose],
                      ...(form.notes?[["Notes",form.notes]]:[]),
                    ].map(([label,val])=>(
                      <div key={label} style={{display:"flex",gap:12,backgroundColor:"#f8fafc",borderRadius:10,padding:"10px 14px"}}>
                        <div style={{fontSize:11,fontWeight:700,color:"#9aabb8",textTransform:"uppercase",letterSpacing:"0.06em",width:70,flexShrink:0,paddingTop:1}}>{label}</div>
                        <div style={{fontSize:13,color:"#0f172a",fontWeight:500,flex:1,lineHeight:1.5}}>{val}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{backgroundColor:"#fffbeb",borderRadius:10,padding:"10px 14px",fontSize:12,color:"#92400e",lineHeight:1.6}}>
                    ⚠️ Please review all details before confirming. Your reservation will be submitted for staff approval.
                  </div>
                </>
              )}
            </div>

            <div style={{display:"flex",gap:10,padding:"14px 22px",borderTop:"1px solid #eef3f7",flexShrink:0}}>
              {step===1
                ?<button style={ov.cancelBtn} className="modal-cancel-btn" onClick={onClose}>Cancel</button>
                :<button style={ov.cancelBtn} className="modal-cancel-btn" onClick={back}>← Back</button>}
              <div style={{display:"flex",gap:8,marginLeft:"auto"}}>
                {step>1&&step<5&&(
                  <button style={{padding:"10px 18px",backgroundColor:"#fff",color:"#1e3a5f",border:"1.5px solid #1e3a5f",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap"}}
                    className="modal-draft-btn" disabled={saving}
                    onClick={async()=>{
                      try{
                        await addDoc(collection(db,"reservations"),{
                          residentName:form.name.trim(), contact:form.contact.trim(),
                          facility:facility.name, facilityId:facility.id||"",
                          date:form.date, timeFrom:form.timeFrom, timeTo:form.timeTo,
                          dateTime:form.date&&form.timeFrom?`${form.date} ${form.timeFrom}${form.timeTo?" – "+form.timeTo:""}`:"",
                          guests:form.pax||"0", purpose:form.purpose.trim(), notes:form.notes.trim(),
                          status:"Draft", userId:user.uid||"",
                          submittedBy:`${user.firstName||""} ${user.lastName||""}`.trim(),
                          createdAt:serverTimestamp(),
                        });
                        onClose();
                      }catch(err){console.error(err);}
                    }}>
                    Save as Draft
                  </button>
                )}
                {step<5
                  ?<button style={ov.confirmBtn} className="modal-confirm-btn" onClick={next}>Next →</button>
                  :<button style={{...ov.confirmBtn,opacity:saving?0.6:1}} className="modal-confirm-btn" disabled={saving} onClick={submit}>
                    {saving?"Submitting…":"Confirm Reservation ✓"}
                  </button>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const ov = {
  overlay:   {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:20},
  box:       {backgroundColor:"#fff",borderRadius:22,width:"100%",maxWidth:540,maxHeight:"92vh",display:"flex",flexDirection:"column",overflow:"hidden",boxShadow:"0 24px 64px rgba(15,25,40,0.28)"},
  closeBtn:  {width:34,height:34,borderRadius:"50%",background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0,transition:"all 0.2s"},
  cancelBtn: {padding:"10px 20px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",whiteSpace:"nowrap"},
  confirmBtn:{padding:"10px 20px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",whiteSpace:"nowrap"},
};

export default function Reserve({ onNavigate, user = {} }) {
  const [showGate,      setShowGate]      = useState(false);
  const [search,        setSearch]        = useState("");
  const [activeFilter,  setActiveFilter]  = useState("All");
  const [selected,      setSelected]      = useState(null);
  const [places,        setPlaces]        = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs,    setShowNotifs]    = useState(false);
  const [seenBroadcasts,setSeenBroadcasts]= useState(()=>{
    try{return new Set(JSON.parse(localStorage.getItem("seenBroadcasts")||"[]"));}catch{return new Set();}
  });

  const initials = user.firstName&&user.lastName?`${user.firstName[0]}${user.lastName[0]}`:"?";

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
    const unsub=onSnapshot(collection(db,"places"),snap=>{setPlaces(snap.docs.map(d=>({id:d.id,...d.data()})));},err=>console.warn(err));
    return unsub;
  },[]);

  const filtered = places.filter(f=>f.name.toLowerCase().includes(search.toLowerCase())&&(activeFilter==="All"||f.tag===activeFilter));

  return (
    <div style={s.page} onClick={()=>setShowNotifs(false)}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="Reserve"
        userName={user.firstName&&user.lastName?`${user.firstName} ${user.lastName}`:(user.fullName||"")}
        userEmail={user.email||""}/>

      <div style={s.main}>
        <div style={s.header}>
          <div>
            <h1 style={s.headerTitle}>Book a Facility</h1>
            <p style={s.headerSub}>Reserve barangay facilities for your events and activities</p>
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

        <div style={s.toolbar}>
          <div style={s.searchBox}>
            <SearchIcon/>
            <input style={s.searchInput} className="search-input" placeholder="Search facilities…" value={search} onChange={e=>setSearch(e.target.value)}/>
          </div>
          <div style={{fontSize:12,color:"#9aabb8",fontWeight:500,alignSelf:"center",whiteSpace:"nowrap"}}>{filtered.length} facilit{filtered.length!==1?"ies":"y"}</div>
        </div>

        <div style={s.statGrid}>
          {[{key:"All",label:"All",icon:"🏛️"},{key:"Events",label:"Events",icon:"🎉"},{key:"Sports",label:"Sports",icon:"⚽"},{key:"Recreation",label:"Recreation",icon:"🌿"},{key:"Meeting",label:"Meeting",icon:"🤝"},{key:"Others",label:"Others",icon:"📌"}].map((st,idx)=>{
            const count=st.key==="All"?places.length:places.filter(p=>p.tag===st.key).length;
            const isActive=activeFilter===st.key;
            const accent="#1e3a5f";
            return (
              <button key={st.key} className="stat-card" style={{...s.statCard,backgroundColor:isActive?accent:"#fff",border:isActive?`2px solid ${accent}`:"1.5px solid #e8eff5",boxShadow:isActive?`0 6px 20px ${accent}28`:"0 1px 4px rgba(0,0,0,0.05)",transform:isActive?"translateY(-2px)":"translateY(0)",animationDelay:`${idx*40}ms`}} onClick={()=>setActiveFilter(st.key)}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",width:"100%"}}>
                  <div style={{width:34,height:34,borderRadius:9,fontSize:16,backgroundColor:isActive?"rgba(255,255,255,0.18)":"#eef3f9",display:"flex",alignItems:"center",justifyContent:"center"}}>{st.icon}</div>
                  <div style={{fontSize:"clamp(22px,1.8vw,28px)",fontWeight:800,lineHeight:1,color:isActive?"#fff":accent}}>{count}</div>
                </div>
                <div style={{fontSize:"clamp(10px,0.78vw,11px)",fontWeight:700,marginTop:8,textTransform:"uppercase",letterSpacing:"0.05em",color:isActive?"rgba(255,255,255,0.9)":"#6a7a8a"}}>{st.label}</div>
                {isActive&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:20,height:3,borderRadius:"3px 3px 0 0",backgroundColor:"rgba(255,255,255,0.45)"}}/>}
              </button>
            );
          })}
        </div>

        <div style={s.grid}>
          {filtered.map((f,idx)=>{
            const tagAccent=TAG_COLOR[f.tag]||"#1e3a5f";
            return (
              <button key={f.id} style={{...s.card,animationDelay:`${idx*50}ms`}} className="facility-card"
                onClick={()=>{if(!user.verified){setShowGate(true);return;}setSelected(f);}}>
                <FacilityImage color1={f.color1} color2={f.color2} photoUrl={f.photoUrl}/>
                <div style={s.cardBody}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8,marginBottom:4}}>
                    <div style={{fontSize:16,fontWeight:700,color:"#0f172a",lineHeight:1.3,flex:1}}>{f.name}</div>
                    <span style={{fontSize:11,fontWeight:700,padding:"3px 10px",borderRadius:20,backgroundColor:tagAccent+"15",color:tagAccent,whiteSpace:"nowrap",flexShrink:0}}>{f.tag}</span>
                  </div>
                  {f.desc&&<div style={{fontSize:12,color:"#7a8a9a",lineHeight:1.55,marginBottom:8,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{f.desc}</div>}
                  <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:f.amenities?6:0}}>
                    <span style={s.metaChip}><UsersIcon/> Up to {f.capacity} pax</span>
                    <span style={s.metaChip}><CalendarIcon/> {f.available}</span>
                    {f.location&&<span style={s.metaChip}><PinIcon/> {f.location}</span>}
                  </div>
                  {f.amenities&&(
                    <div style={{display:"flex",flexWrap:"wrap",gap:5,marginTop:6}}>
                      {f.amenities.split(",").map(a=>a.trim()).filter(Boolean).map((a,i)=>(
                        <span key={i} style={{fontSize:11,padding:"2px 8px",borderRadius:20,backgroundColor:"#eef3f9",color:"#1e3a5f",fontWeight:600}}>{a}</span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
          {!filtered.length&&(
            <div style={{gridColumn:"1/-1",textAlign:"center",color:"#9aabb8",padding:"60px 20px"}}>
              <div style={{fontSize:40,marginBottom:10}}>{places.length===0?"🏗️":"🔍"}</div>
              <div style={{fontSize:16,fontWeight:600,marginBottom:6}}>{places.length===0?"No facilities yet":"No facilities match your search"}</div>
              <div style={{fontSize:13}}>{places.length===0?"The barangay staff will add them soon.":"Try adjusting your search or filter."}</div>
            </div>
          )}
        </div>
      </div>

      {selected&&<ReservationModal facility={selected} onClose={()=>setSelected(null)} user={user}/>}

      {showGate&&(
        <div style={{position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,padding:20}} onClick={()=>setShowGate(false)}>
          <div style={{backgroundColor:"#fff",borderRadius:22,padding:"36px 32px",width:"100%",maxWidth:400,textAlign:"center",boxShadow:"0 24px 64px rgba(15,25,40,0.28)",display:"flex",flexDirection:"column",alignItems:"center",gap:14,fontFamily:"'DM Sans',sans-serif"}} onClick={e=>e.stopPropagation()}>
            <div style={{width:68,height:68,borderRadius:"50%",backgroundColor:"#fef3c7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:30}}>🔒</div>
            <div style={{fontSize:20,fontWeight:700,color:"#0f172a"}}>Account Not Verified</div>
            <p style={{fontSize:14,color:"#6a7a8a",lineHeight:1.7,margin:0}}>You need to verify your account before booking facilities. Please submit a valid government-issued ID from your profile.</p>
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
  toolbar:     {display:"flex",alignItems:"center",gap:12,padding:"0 32px 12px",flexShrink:0},
  searchBox:   {display:"flex",alignItems:"center",gap:10,backgroundColor:"#fff",borderRadius:12,padding:"10px 16px",border:"1.5px solid #e2eaf0",flex:1,maxWidth:340},
  searchInput: {flex:1,border:"none",outline:"none",fontSize:13,color:"#0f172a",backgroundColor:"transparent",fontFamily:"'DM Sans',sans-serif",minWidth:0},
  statGrid:    {display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:12,padding:"0 32px 16px",flexShrink:0},
  statCard:    {position:"relative",borderRadius:14,padding:"12px 14px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"left",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",overflow:"hidden",display:"flex",flexDirection:"column",border:"1.5px solid #e8eff5",animation:"fadeUp 0.3s ease both"},
  grid:        {display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,320px))",gap:12,padding:"0 32px 24px",overflowY:"auto",flex:1,alignContent:"start"},
  card:        {backgroundColor:"#fff",borderRadius:18,overflow:"hidden",display:"flex",flexDirection:"column",transition:"all 0.22s cubic-bezier(.34,1.56,.64,1)",cursor:"pointer",border:"1px solid #e8eff5",boxShadow:"0 1px 6px rgba(30,58,95,0.07)",textAlign:"left",fontFamily:"'DM Sans',sans-serif",padding:0,animation:"fadeUp 0.3s ease both"},
  cardBody:    {padding:"12px 16px 14px",display:"flex",flexDirection:"column",flex:1},
  metaChip:    {display:"flex",alignItems:"center",gap:5,fontSize:12,color:"#6a7a8a",fontWeight:500},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  input[type="date"]{cursor:pointer;color-scheme:light;}
  input[type="date"]::-webkit-calendar-picker-indicator{cursor:pointer;opacity:0.6;filter:invert(20%) sepia(50%) saturate(500%) hue-rotate(190deg);}
  .icon-btn:hover      {border-color:#1e3a5f!important;background:#f0f6ff!important;}
  .stat-card:hover     {transform:translateY(-3px)!important;}
  .search-input:focus  {border-color:#1e3a5f!important;}
  .facility-card:hover {transform:translateY(-3px)!important;box-shadow:0 8px 24px rgba(30,58,95,0.13)!important;border-color:#c8d8e8!important;}
  .modal-input:focus   {border-color:#1e3a5f!important;background:#fff!important;}
  .modal-close-btn:hover{background:rgba(255,255,255,0.35)!important;}
  .modal-draft-btn:hover:not(:disabled){background:#eef3f9!important;transform:translateY(-1px);}
  .modal-confirm-btn:hover{background:#16304f!important;}
  .modal-cancel-btn:hover {background:#e2e8f0!important;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-thumb{background:#d0dae5;border-radius:10px;}
  *{box-sizing:border-box;}
`;