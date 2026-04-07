import { useState } from "react";
import { signInWithEmailAndPassword, signOut, sendPasswordResetEmail, updatePassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

/* ── Icons ── */
const EyeIcon = ({open}) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {open
      ?(<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>)
      :(<><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></>)}
  </svg>
);
const LokaLinkLogo = () => (
  <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
    <circle cx="18" cy="18" r="6" stroke="#1e3a5f" strokeWidth="2" fill="none"/>
    <circle cx="18" cy="6" r="3" fill="#1e3a5f"/><circle cx="18" cy="30" r="3" fill="#1e3a5f"/>
    <circle cx="6" cy="18" r="3" fill="#1e3a5f"/><circle cx="30" cy="18" r="3" fill="#1e3a5f"/>
    <line x1="18" y1="9" x2="18" y2="12" stroke="#1e3a5f" strokeWidth="2"/>
    <line x1="18" y1="24" x2="18" y2="27" stroke="#1e3a5f" strokeWidth="2"/>
    <line x1="9" y1="18" x2="12" y2="18" stroke="#1e3a5f" strokeWidth="2"/>
    <line x1="24" y1="18" x2="27" y2="18" stroke="#1e3a5f" strokeWidth="2"/>
  </svg>
);
const LokaLinkLogoWhite = () => (
  <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
    <circle cx="18" cy="18" r="6" stroke="#fff" strokeWidth="2" fill="none"/>
    <circle cx="18" cy="6" r="3" fill="#fff"/><circle cx="18" cy="30" r="3" fill="#fff"/>
    <circle cx="6" cy="18" r="3" fill="#fff"/><circle cx="30" cy="18" r="3" fill="#fff"/>
    <line x1="18" y1="9" x2="18" y2="12" stroke="#fff" strokeWidth="2"/>
    <line x1="18" y1="24" x2="18" y2="27" stroke="#fff" strokeWidth="2"/>
    <line x1="9" y1="18" x2="12" y2="18" stroke="#fff" strokeWidth="2"/>
    <line x1="24" y1="18" x2="27" y2="18" stroke="#fff" strokeWidth="2"/>
  </svg>
);
const GoogleFill = () => (
  <svg width="20" height="20" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

function friendlyError(code) {
  switch(code){
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":     return "Incorrect email or password.";
    case "auth/too-many-requests":      return "Too many attempts. Please wait a moment.";
    case "auth/user-disabled":          return "This account has been disabled. Contact the barangay office.";
    case "auth/network-request-failed": return "Network error. Check your internet connection.";
    default:                            return "Sign-in failed. Please try again.";
  }
}

/* ── Shared input style ── */
const inp = {padding:"12px 16px",backgroundColor:"#f8fafc",border:"1.5px solid #e2e8f0",borderRadius:12,fontSize:14,color:"#0f172a",outline:"none",width:"100%",boxSizing:"border-box",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif"};

export default function LogIn({ onNavigate, onLogin }) {
  const [showPass,        setShowPass]        = useState(false);
  const [remember,        setRemember]        = useState(false);
  const [form,            setForm]            = useState({email:"",password:""});
  const [errors,          setErrors]          = useState({});
  const [loading,         setLoading]         = useState(false);
  const [firebaseErr,     setFirebaseErr]     = useState("");
  const [forgotModal,     setForgotModal]     = useState(false);
  const [changePassModal, setChangePassModal] = useState(false);
  const [pendingUser,     setPendingUser]     = useState(null);
  const [newPass,         setNewPass]         = useState("");
  const [newPassConfirm,  setNewPassConfirm]  = useState("");
  const [showNewPass,     setShowNewPass]     = useState(false);
  const [showNewPassConf, setShowNewPassConf] = useState(false);
  const [changingPass,    setChangingPass]    = useState(false);
  const [changePassErr,   setChangePassErr]   = useState("");
  const [resetEmail,      setResetEmail]      = useState("");
  const [resetStatus,     setResetStatus]     = useState("");
  const [resetErr,        setResetErr]        = useState("");

  const validate=()=>{const e={};if(!form.email.includes("@"))e.email="Enter a valid email.";if(!form.password)e.password="Password is required.";return e;};

  const handleChangePassword=async()=>{
    setChangePassErr("");
    if(newPass.length<8){setChangePassErr("Password must be at least 8 characters.");return;}
    if(newPass!==newPassConfirm){setChangePassErr("Passwords don't match.");return;}
    setChangingPass(true);
    try{
      await updatePassword(auth.currentUser,newPass);
      await updateDoc(doc(db,"users",pendingUser.uid),{mustChangePassword:false});
      setChangePassModal(false);onLogin(pendingUser);
    }catch(e){setChangePassErr(e.code==="auth/weak-password"?"Password is too weak.":e.code==="auth/requires-recent-login"?"Session expired. Please log in again.":"Failed to update password.");}
    setChangingPass(false);
  };

  const handleGoogleLogin=async()=>{
    setFirebaseErr("");setLoading(true);
    try{
      const provider=new GoogleAuthProvider();const result=await signInWithPopup(auth,provider);const uid=result.user.uid;
      const snap=await getDoc(doc(db,"users",uid));
      if(!snap.exists()){
        await import("firebase/firestore").then(async({setDoc,serverTimestamp})=>{
          const {doc:fDoc}=await import("firebase/firestore");const {db:fDb}=await import("../firebase");
          const names=(result.user.displayName||"").split(" ");
          await setDoc(fDoc(fDb,"users",uid),{uid,firstName:names[0]||"",lastName:names.slice(1).join(" ")||"",email:result.user.email||"",role:"user",verified:false,phone:"",birthday:"",gender:"",civilStatus:"",street:"",barangay:"",city:"",province:"",zip:"",photoUrl:result.user.photoURL||"",createdAt:serverTimestamp()});
        });
        const snap2=await getDoc(doc(db,"users",uid));const userData={uid,...snap2.data()};
        onLogin({...userData,initials:`${userData.firstName?.[0]??""}${userData.lastName?.[0]??""}`.toUpperCase()});
      }else{const userData={uid,...snap.data()};onLogin({...userData,initials:`${userData.firstName?.[0]??""}${userData.lastName?.[0]??""}`.toUpperCase()});}
    }catch(err){if(err.code!=="auth/popup-closed-by-user")setFirebaseErr("Google sign-in failed. Please try again.");}
    setLoading(false);
  };

  const handleForgot=async()=>{
    if(!resetEmail.includes("@")){setResetErr("Enter a valid email address.");return;}
    setResetStatus("sending");setResetErr("");
    try{await sendPasswordResetEmail(auth,resetEmail.trim());setResetStatus("sent");}
    catch(err){setResetErr(err.code==="auth/user-not-found"?"No account found with this email.":err.code==="auth/invalid-email"?"Please enter a valid email address.":"Something went wrong. Please try again.");setResetStatus("error");}
  };

  const handleSubmit=async()=>{
    const e=validate();setErrors(e);setFirebaseErr("");
    if(Object.keys(e).length>0)return;
    setLoading(true);
    try{
      const credential=await signInWithEmailAndPassword(auth,form.email,form.password);const uid=credential.user.uid;
      const snap=await getDoc(doc(db,"users",uid));
      if(!snap.exists()){await signOut(auth);setFirebaseErr("Account not registered. Contact the barangay office.");setLoading(false);return;}
      const userData={uid,...snap.data()};const initials=`${userData.firstName?.[0]??""}${userData.lastName?.[0]??""}`.toUpperCase();
      if(userData.mustChangePassword){setPendingUser({...userData,initials});setChangePassModal(true);}
      else onLogin({...userData,initials});
    }catch(err){setFirebaseErr(friendlyError(err.code));}
    setLoading(false);
  };

  const handleKey=ev=>{if(ev.key==="Enter")handleSubmit();};
  const handleChange=field=>ev=>{setForm({...form,[field]:ev.target.value});setErrors({...errors,[field]:undefined});setFirebaseErr("");};

  const strengthLevel=p=>p.length<6?0:p.length<8?1:p.length<10?2:p.length<12?3:4;
  const strengthColor=l=>["#e2e8f0","#ef4444","#f97316","#eab308","#22c55e"][l];
  const strengthLabel=l=>["","Too short","Weak","Fair","Good","Strong"][l];

  return (
    <div style={s.page}>
      <style>{css}</style>

      {/* LEFT — form panel */}
      <div style={s.left}>
        {/* Logo top-left */}
        <div style={s.logoRow}>
          <LokaLinkLogo/>
          <span style={s.logoText}>LokaLink</span>
        </div>

        <div style={s.formBox}>
          <div style={{marginBottom:4}}>
            <h1 style={s.title}>Welcome back</h1>
            <p style={s.subtitle}>Sign in to your barangay account</p>
          </div>

          {/* Google */}
          <button style={s.googleBtn} className="google-btn" onClick={handleGoogleLogin} disabled={loading}>
            <GoogleFill/>
            <span style={{fontSize:14,fontWeight:600,color:"#3a4a5a"}}>Continue with Google</span>
          </button>

          {/* Divider */}
          <div style={s.divider}>
            <div style={s.divLine}/>
            <span style={s.divText}>or sign in with email</span>
            <div style={s.divLine}/>
          </div>

          {/* Error banner */}
          {firebaseErr&&(
            <div style={s.errorBanner}>
              <span style={{fontSize:15,flexShrink:0}}>⚠️</span>
              <span>{firebaseErr}</span>
            </div>
          )}

          {/* Email */}
          <div style={s.field}>
            <label style={s.label}>Email Address <span style={{color:"#e05252"}}></span></label>
            <input style={{...inp,borderColor:errors.email?"#e05252":"#e2e8f0",backgroundColor:errors.email?"#fff5f5":"#f8fafc"}}
              className="form-input" placeholder="juan@gmail.com"
              value={form.email} onChange={handleChange("email")} onKeyDown={handleKey} autoComplete="email"/>
            {errors.email&&<span style={s.err}>{errors.email}</span>}
          </div>

          {/* Password */}
          <div style={s.field}>
            <label style={s.label}>Password <span style={{color:"#e05252"}}></span></label>
            <div style={{position:"relative",display:"flex",alignItems:"center"}}>
              <input style={{...inp,paddingRight:46,borderColor:errors.password?"#e05252":"#e2e8f0",backgroundColor:errors.password?"#fff5f5":"#f8fafc"}}
                className="form-input" type={showPass?"text":"password"} placeholder="••••••••"
                value={form.password} onChange={handleChange("password")} onKeyDown={handleKey} autoComplete="current-password"/>
              <button style={s.eyeBtn} onClick={()=>setShowPass(p=>!p)} tabIndex={-1}><EyeIcon open={showPass}/></button>
            </div>
            {errors.password&&<span style={s.err}>{errors.password}</span>}
          </div>

          {/* Remember + forgot */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <label style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer"}}>
              <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} style={{accentColor:"#1e3a5f",width:16,height:16}}/>
              <span style={{fontSize:13,color:"#5a6a7a",fontWeight:500}}>Keep me signed in</span>
            </label>
            <button style={s.forgotBtn} className="forgot-btn"
              onClick={()=>{setForgotModal(true);setResetEmail(form.email);setResetStatus("");setResetErr("");}}>
              Forgot password?
            </button>
          </div>

          {/* Submit */}
          <button style={{...s.submitBtn,opacity:loading?0.7:1,cursor:loading?"not-allowed":"pointer"}}
            className="submit-btn" onClick={handleSubmit} disabled={loading}>
            {loading?"Signing in…":"Sign In →"}
          </button>

          <p style={{fontSize:13,color:"#9aabb8",textAlign:"center",margin:0}}>
            Don't have an account?{" "}
            <span style={{color:"#1e3a5f",fontWeight:700,cursor:"pointer"}} onClick={()=>onNavigate("signup")}>Create one</span>
          </p>
        </div>
      </div>

      {/* RIGHT — decorative */}
      <div style={s.right}>
        <div style={{position:"relative",zIndex:2}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:40}}>
            <LokaLinkLogoWhite/>
            <span style={{fontSize:22,fontWeight:800,color:"#fff",letterSpacing:"-0.3px"}}>LokaLink</span>
          </div>
          <h2 style={s.rightTitle}>Your barangay,<br/>at your fingertips.</h2>
          <p style={s.rightSub}>Access clearances, book facilities, and stay informed — all in one place.</p>
          <div style={{display:"flex",flexDirection:"column",gap:14,marginTop:32}}>
            {["Apply for official documents online","Reserve barangay facilities easily","Get real-time announcements","Track your transaction status"].map(f=>(
              <div key={f} style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:24,height:24,borderRadius:"50%",backgroundColor:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:13}}>✓</div>
                <span style={{fontSize:14,color:"rgba(255,255,255,0.85)",fontWeight:500}}>{f}</span>
              </div>
            ))}
          </div>
        </div>
        {/* Decorative circles */}
        <div style={{position:"absolute",bottom:-100,left:-100,width:380,height:380,borderRadius:"50%",background:"rgba(255,255,255,0.04)",pointerEvents:"none"}}/>
        <div style={{position:"absolute",top:-50,right:-50,width:240,height:240,borderRadius:"50%",background:"rgba(255,255,255,0.05)",pointerEvents:"none"}}/>
        <div style={{position:"absolute",bottom:80,right:-80,width:200,height:200,borderRadius:"50%",background:"rgba(255,255,255,0.03)",pointerEvents:"none"}}/>
      </div>

      {/* ── Force Change Password Modal ── */}
      {changePassModal&&(
        <div style={s.overlay}>
          <div style={s.modalBox}>
            <div style={{textAlign:"center",marginBottom:4}}>
              <div style={{width:64,height:64,borderRadius:"50%",backgroundColor:"#fef3c7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,margin:"0 auto 14px"}}>🔐</div>
              <h2 style={{fontSize:20,fontWeight:700,color:"#0f172a",margin:"0 0 6px"}}>Set Your Password</h2>
              <p style={{fontSize:13,color:"#6a7a8a",margin:0,lineHeight:1.6}}>
                Welcome, <strong>{pendingUser?.firstName}</strong>! For security, set a new password before continuing.
              </p>
            </div>
            {changePassErr&&<div style={s.errorBanner}>⚠️ {changePassErr}</div>}
            <div style={s.field}>
              <label style={s.label}>New Password <span style={{color:"#e05252"}}></span></label>
              <div style={{position:"relative",display:"flex",alignItems:"center"}}>
                <input style={{...inp,paddingRight:46}} className="form-input" type={showNewPass?"text":"password"} placeholder="Min. 8 characters" value={newPass} onChange={e=>{setNewPass(e.target.value);setChangePassErr("");}}/>
                <button style={s.eyeBtn} onClick={()=>setShowNewPass(p=>!p)} tabIndex={-1}><EyeIcon open={showNewPass}/></button>
              </div>
            </div>
            <div style={s.field}>
              <label style={s.label}>Confirm Password <span style={{color:"#e05252"}}></span></label>
              <div style={{position:"relative",display:"flex",alignItems:"center"}}>
                <input style={{...inp,paddingRight:46}} className="form-input" type={showNewPassConf?"text":"password"} placeholder="Re-enter your password" value={newPassConfirm} onChange={e=>{setNewPassConfirm(e.target.value);setChangePassErr("");}} onKeyDown={e=>e.key==="Enter"&&handleChangePassword()}/>
                <button style={s.eyeBtn} onClick={()=>setShowNewPassConf(p=>!p)} tabIndex={-1}><EyeIcon open={showNewPassConf}/></button>
              </div>
            </div>
            {newPass.length>0&&(
              <div>
                <div style={{display:"flex",gap:4,marginBottom:4}}>
                  {[1,2,3,4].map(i=><div key={i} style={{flex:1,height:4,borderRadius:4,transition:"all 0.3s",backgroundColor:strengthLevel(newPass)>=i?strengthColor(strengthLevel(newPass)):"#e2e8f0"}}/>)}
                </div>
                <div style={{fontSize:11,color:"#8a9ab0"}}>{strengthLabel(strengthLevel(newPass))}</div>
              </div>
            )}
            <button style={{...s.submitBtn,opacity:changingPass?0.7:1,cursor:changingPass?"not-allowed":"pointer",marginTop:4}} className="submit-btn" onClick={handleChangePassword} disabled={changingPass}>
              {changingPass?"Updating…":"Set Password & Continue →"}
            </button>
          </div>
        </div>
      )}

      {/* ── Forgot Password Modal ── */}
      {forgotModal&&(
        <div style={s.overlay} onClick={()=>setForgotModal(false)}>
          <div style={s.modalBox} onClick={e=>e.stopPropagation()}>
            {resetStatus==="sent"?(
              <>
                <div style={{textAlign:"center"}}>
                  <div style={{width:64,height:64,borderRadius:"50%",backgroundColor:"#d1fae5",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,margin:"0 auto 14px"}}>✅</div>
                  <h2 style={{fontSize:20,fontWeight:700,color:"#0f172a",margin:"0 0 8px"}}>Check your email</h2>
                  <p style={{fontSize:13,color:"#6a7a8a",lineHeight:1.6,margin:0}}>We sent a reset link to<br/><strong style={{color:"#1e3a5f"}}>{resetEmail}</strong></p>
                </div>
                <p style={{fontSize:12,color:"#9aabb8",textAlign:"center",margin:0}}>Didn't receive it? Check your spam folder.</p>
                <button style={{...s.submitBtn}} className="submit-btn" onClick={()=>setForgotModal(false)}>Done</button>
              </>
            ):(
              <>
                <div style={{textAlign:"center"}}>
                  <div style={{width:64,height:64,borderRadius:"50%",backgroundColor:"#eef3f9",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,margin:"0 auto 14px"}}>🔑</div>
                  <h2 style={{fontSize:20,fontWeight:700,color:"#0f172a",margin:"0 0 8px"}}>Forgot password?</h2>
                  <p style={{fontSize:13,color:"#6a7a8a",lineHeight:1.6,margin:0}}>Enter your email and we'll send you a reset link</p>
                </div>
                {resetErr&&<div style={s.errorBanner}>⚠️ {resetErr}</div>}
                <div style={s.field}>
                  <label style={s.label}>Email Address <span style={{color:"#e05252"}}></span></label>
                  <input style={inp} className="form-input" type="email" placeholder="juan@gmail.com" value={resetEmail} onChange={e=>{setResetEmail(e.target.value);setResetErr("");}} onKeyDown={e=>e.key==="Enter"&&handleForgot()} autoFocus/>
                </div>
                <button style={{...s.submitBtn,opacity:resetStatus==="sending"?0.7:1,cursor:resetStatus==="sending"?"not-allowed":"pointer"}} className="submit-btn" onClick={handleForgot} disabled={resetStatus==="sending"}>
                  {resetStatus==="sending"?"Sending…":"Send Reset Link"}
                </button>
                <button style={{fontSize:13,color:"#9aabb8",background:"none",border:"none",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"center"}} onClick={()=>setForgotModal(false)}>← Back to login</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  page:       {display:"flex",minHeight:"100vh",fontFamily:"'DM Sans',sans-serif"},

  /* Left panel */
  left:       {flex:1,backgroundColor:"#fff",display:"flex",flexDirection:"column",justifyContent:"center",padding:"48px 72px",position:"relative"},
  logoRow:    {display:"flex",alignItems:"center",gap:10,position:"absolute",top:36,left:48},
  logoText:   {fontSize:18,fontWeight:800,color:"#1e3a5f",letterSpacing:"-0.3px"},

  formBox:    {width:"100%",maxWidth:420,display:"flex",flexDirection:"column",gap:20,marginLeft:"auto",marginRight:"auto"},
  title:      {fontSize:"clamp(26px,2.5vw,34px)",fontWeight:800,color:"#0f172a",margin:"0 0 6px",letterSpacing:"-0.5px"},
  subtitle:   {fontSize:15,color:"#7a8a9a",margin:0},

  googleBtn:  {display:"flex",alignItems:"center",justifyContent:"center",gap:10,padding:"12px 20px",border:"1.5px solid #e2e8f0",borderRadius:12,background:"#fff",cursor:"pointer",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif",width:"100%"},

  divider:    {display:"flex",alignItems:"center",gap:12},
  divLine:    {flex:1,height:1,backgroundColor:"#f0f4f8"},
  divText:    {fontSize:12,color:"#b0bec8",whiteSpace:"nowrap",fontWeight:500},

  errorBanner:{display:"flex",alignItems:"flex-start",gap:10,padding:"12px 14px",backgroundColor:"#fff5f5",border:"1px solid #fca5a5",borderRadius:12,fontSize:13,color:"#dc2626",fontWeight:500,lineHeight:1.5},

  field:      {display:"flex",flexDirection:"column",gap:6},
  label:      {fontSize:12,fontWeight:700,color:"#3a4a5a",letterSpacing:"0.02em"},
  eyeBtn:     {position:"absolute",right:14,background:"none",border:"none",cursor:"pointer",color:"#9aabb8",display:"flex",alignItems:"center",padding:0,transition:"color 0.15s"},
  forgotBtn:  {background:"none",border:"none",fontSize:12,color:"#1e3a5f",cursor:"pointer",fontWeight:700,fontFamily:"'DM Sans',sans-serif",padding:0},
  err:        {fontSize:12,color:"#e05252",fontWeight:500},

  submitBtn:  {padding:"13px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:14,fontWeight:700,cursor:"pointer",letterSpacing:"0.02em",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif"},

  /* Right panel */
  right:      {width:"44%",flexShrink:0,background:"linear-gradient(150deg,#152d4a 0%,#1e3a5f 45%,#2a527a 100%)",display:"flex",alignItems:"center",justifyContent:"center",padding:"64px 52px",position:"relative",overflow:"hidden"},
  rightTitle: {fontSize:"clamp(28px,3vw,40px)",fontWeight:800,color:"#fff",lineHeight:1.2,margin:"0 0 16px",letterSpacing:"-0.5px"},
  rightSub:   {fontSize:15,color:"rgba(255,255,255,0.65)",lineHeight:1.7,margin:0},

  /* Modals */
  overlay:    {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.65)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:20},
  modalBox:   {backgroundColor:"#fff",borderRadius:22,padding:"32px 28px",width:"100%",maxWidth:420,boxShadow:"0 24px 64px rgba(15,25,40,0.32)",display:"flex",flexDirection:"column",gap:16},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  .form-input:focus{border-color:#1e3a5f!important;background:#fff!important;box-shadow:0 0 0 3px rgba(30,58,95,0.08);}
  .submit-btn:hover:not(:disabled){background:#16304f!important;transform:translateY(-1px);box-shadow:0 6px 18px rgba(30,58,95,0.28);}
  .google-btn:hover{border-color:#1e3a5f!important;background:#f8fafc!important;}
  .forgot-btn:hover{opacity:0.7;}
  .form-input::placeholder{color:#b0bec8;}
  *{box-sizing:border-box;}
`;