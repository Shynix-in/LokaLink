import { useState, useRef } from "react";
import { createUserWithEmailAndPassword, deleteUser, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../firebase";

/* ── Icons ── */
const EyeIcon = ({open}) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {open
      ?(<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>)
      :(<><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></>)}
  </svg>
);
const LokaLinkLogoWhite = () => (
  <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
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
    case "auth/email-already-in-use":   return "An account with this email already exists.";
    case "auth/invalid-email":          return "Please enter a valid email address.";
    case "auth/weak-password":          return "Password is too weak. Use at least 8 characters.";
    case "auth/network-request-failed": return "Network error. Check your internet connection.";
    default:                            return "Sign-up failed. Please try again.";
  }
}

const inp = {padding:"12px 16px",backgroundColor:"#f8fafc",border:"1.5px solid #e2e8f0",borderRadius:12,fontSize:14,color:"#0f172a",outline:"none",width:"100%",boxSizing:"border-box",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif"};

export default function SignUp({ onNavigate }) {
  const [showPass1,      setShowPass1]      = useState(false);
  const [showPass2,      setShowPass2]      = useState(false);
  const [form,           setForm]           = useState({firstName:"",lastName:"",email:"",password:"",confirm:""});
  const [errors,         setErrors]         = useState({});
  const [loading,        setLoading]        = useState(false);
  const [firebaseErr,    setFirebaseErr]    = useState("");
  const [emailTaken,     setEmailTaken]     = useState(false);
  const [toast,          setToast]          = useState(false);
  const [step,           setStep]           = useState("form");
  const [otp,            setOtp]            = useState(["","","","","",""]);
  const [generatedOtp,   setGeneratedOtp]   = useState("");
  const [otpError,       setOtpError]       = useState("");
  const [otpLoading,     setOtpLoading]     = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = [useRef(),useRef(),useRef(),useRef(),useRef(),useRef()];

  const validate=()=>{const e={};if(!form.firstName.trim())e.firstName="Required.";if(!form.lastName.trim())e.lastName="Required.";if(!form.email.includes("@"))e.email="Enter a valid email.";if(form.password.length<8)e.password="Minimum 8 characters.";if(form.confirm!==form.password)e.confirm="Passwords don't match.";return e;};

  const handleGoogleSignup=async()=>{
    setFirebaseErr("");setEmailTaken(false);setLoading(true);
    try{
      const provider=new GoogleAuthProvider();const result=await signInWithPopup(auth,provider);const uid=result.user.uid;const email=result.user.email||"";
      const {getDoc:gd,doc:fd}=await import("firebase/firestore");const {db:fdb}=await import("../firebase");
      const snap=await gd(fd(fdb,"users",uid));
      if(snap.exists()){setEmailTaken(true);const {signOut:so}=await import("firebase/auth");await so(auth);setLoading(false);return;}
      const names=(result.user.displayName||"").split(" ");
      await setDoc(doc(db,"users",uid),{uid,firstName:names[0]||"",lastName:names.slice(1).join(" ")||"",email,role:"user",verified:false,phone:"",birthday:"",gender:"",civilStatus:"",street:"",barangay:"",city:"",province:"",zip:"",photoUrl:result.user.photoURL||"",createdAt:serverTimestamp()});
      setToast(true);setTimeout(()=>onNavigate("login"),2000);
    }catch(err){if(err.code!=="auth/popup-closed-by-user")setFirebaseErr("Google sign-up failed. Please try again.");}
    setLoading(false);
  };

  const generateOtp=()=>String(Math.floor(100000+Math.random()*900000));
  const sendOtpEmail=async(code,email)=>{
    try{await fetch("https://api.emailjs.com/api/v1.0/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({service_id:"service_jczyrpl",template_id:"template_qa3xvrg",user_id:"oWQY1kROkZwGmPmAi",template_params:{email,passcode:code,time:new Date(Date.now()+15*60000).toLocaleString()}})});return true;}catch{return false;}
  };
  const startResendCooldown=()=>{setResendCooldown(60);const iv=setInterval(()=>{setResendCooldown(p=>{if(p<=1){clearInterval(iv);return 0;}return p-1;});},1000);};

  const handleSendOtp=async()=>{
    const e=validate();setErrors(e);setFirebaseErr("");setEmailTaken(false);
    if(Object.keys(e).length>0)return;
    setLoading(true);
    try{const {fetchSignInMethodsForEmail}=await import("firebase/auth");const methods=await fetchSignInMethodsForEmail(auth,form.email.trim());if(methods.length>0){setEmailTaken(true);setLoading(false);return;}}catch(_){}
    const code=generateOtp();setGeneratedOtp(code);await sendOtpEmail(code,form.email);setStep("otp");setLoading(false);startResendCooldown();
  };

  const handleResend=async()=>{if(resendCooldown>0)return;const code=generateOtp();setGeneratedOtp(code);setOtpError("");setOtp(["","","","","",""]);await sendOtpEmail(code,form.email);startResendCooldown();};
  const handleOtpChange=(i,val)=>{if(!/^[0-9]?$/.test(val))return;const next=[...otp];next[i]=val;setOtp(next);setOtpError("");if(val&&i<5)otpRefs[i+1].current?.focus();};
  const handleOtpKeyDown=(i,e)=>{if(e.key==="Backspace"&&!otp[i]&&i>0)otpRefs[i-1].current?.focus();};
  const handleOtpPaste=e=>{const p=e.clipboardData.getData("text").replace(/\D/g,"").slice(0,6);if(p.length===6){setOtp(p.split(""));otpRefs[5].current?.focus();}};

  const handleVerifyOtp=async()=>{
    const entered=otp.join("");
    if(entered.length<6){setOtpError("Please enter all 6 digits.");return;}
    if(entered!==generatedOtp){setOtpError("Incorrect code. Please try again.");setOtp(["","","","","",""]);otpRefs[0].current?.focus();return;}
    setOtpLoading(true);await handleSubmit();setOtpLoading(false);
  };

  const handleSubmit=async()=>{
    const e=validate();setErrors(e);setFirebaseErr("");if(Object.keys(e).length>0)return;
    setLoading(true);let newUser=null;
    try{
      const credential=await createUserWithEmailAndPassword(auth,form.email,form.password);newUser=credential.user;
      await setDoc(doc(db,"users",newUser.uid),{firstName:form.firstName.trim(),lastName:form.lastName.trim(),email:form.email.trim().toLowerCase(),role:"user",phone:"",birthday:"",gender:"",civilStatus:"",street:"",barangay:"",city:"",province:"",zip:"",verified:false,photoUrl:"",createdAt:serverTimestamp()});
      setToast(true);setTimeout(()=>onNavigate("login"),2000);
    }catch(err){if(newUser&&err.code!=="auth/email-already-in-use"){try{await newUser.delete();}catch(_){}}setFirebaseErr(friendlyError(err.code));}
    setLoading(false);
  };

  const handleChange=field=>ev=>{setForm({...form,[field]:ev.target.value});setErrors({...errors,[field]:undefined});setFirebaseErr("");if(field==="email")setEmailTaken(false);};

  return (
    <div style={s.page}>
      <style>{css}</style>

      {/* Toast */}
      {toast&&(
        <div style={s.toast}>
          <span style={{fontSize:18}}>🎉</span>
          <span>Account created! Redirecting to login…</span>
        </div>
      )}

      {/* LEFT — navy panel */}
      <div style={s.left}>
        <div style={{display:"flex",alignItems:"center",gap:10,position:"absolute",top:36,left:36}}>
          <LokaLinkLogoWhite/>
          <span style={{fontSize:18,fontWeight:800,color:"#fff",letterSpacing:"-0.3px"}}>LokaLink</span>
        </div>
        <div style={{position:"relative",zIndex:2,display:"flex",flexDirection:"column",gap:16}}>
          <div style={{fontSize:11,fontWeight:700,color:"rgba(255,255,255,0.5)",letterSpacing:"0.12em",textTransform:"uppercase"}}>Already a member?</div>
          <h2 style={{fontSize:"clamp(34px,3.5vw,48px)",fontWeight:800,color:"#fff",margin:0,lineHeight:1.15,letterSpacing:"-0.5px"}}>Welcome<br/>Back!</h2>
          <p style={{fontSize:14,color:"rgba(255,255,255,0.65)",lineHeight:1.75,margin:0,maxWidth:280}}>Sign in to continue accessing your barangay services and stay connected with your community.</p>
          <button style={s.loginBtn} className="login-btn" onClick={()=>onNavigate("login")}>Log In</button>
        </div>
        <div style={{position:"absolute",bottom:-100,left:-100,width:380,height:380,borderRadius:"50%",background:"rgba(255,255,255,0.04)",pointerEvents:"none"}}/>
        <div style={{position:"absolute",top:-50,right:-50,width:240,height:240,borderRadius:"50%",background:"rgba(255,255,255,0.05)",pointerEvents:"none"}}/>
      </div>

      {/* RIGHT — form */}
      <div style={s.right}>
        <div style={s.formBox}>
          <div style={{marginBottom:4}}>
            <h1 style={s.title}>Create Account</h1>
            <p style={s.subtitle}>Join your barangay's digital community</p>
          </div>

          {/* Google */}
          <button style={s.googleBtn} className="google-btn" onClick={handleGoogleSignup} disabled={loading}>
            <GoogleFill/>
            <span style={{fontSize:14,fontWeight:600,color:"#3a4a5a"}}>Continue with Google</span>
          </button>

          {/* Divider */}
          <div style={s.divider}>
            <div style={s.divLine}/><span style={s.divText}>or sign up with email</span><div style={s.divLine}/>
          </div>

          {/* Error banners */}
          {emailTaken&&(
            <div style={{...s.errorBanner,flexDirection:"column",alignItems:"flex-start",gap:10}}>
              <div style={{display:"flex",gap:8,alignItems:"center"}}><span>⚠️</span><span>An account with this email already exists.</span></div>
              <div style={{display:"flex",gap:8,width:"100%"}}>
                <button style={{flex:1,padding:"9px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}} onClick={()=>onNavigate("login")}>Log In Instead</button>
                <button style={{flex:1,padding:"9px",backgroundColor:"#f0f4f8",color:"#5a6a7a",border:"none",borderRadius:50,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}} onClick={()=>{setEmailTaken(false);setForm(p=>({...p,email:""}));}}>Use Different Email</button>
              </div>
            </div>
          )}
          {firebaseErr&&!emailTaken&&<div style={s.errorBanner}><span>⚠️</span><span>{firebaseErr}</span></div>}

          {/* Name row */}
          <div style={{display:"flex",gap:12}}>
            <div style={s.field}>
              <label style={s.label}>First Name <span style={{color:"#e05252"}}></span></label>
              <input style={{...inp,borderColor:errors.firstName?"#e05252":"#e2e8f0",backgroundColor:errors.firstName?"#fff5f5":"#f8fafc"}} className="form-input" placeholder="Juan" value={form.firstName} onChange={handleChange("firstName")}/>
              {errors.firstName&&<span style={s.err}>{errors.firstName}</span>}
            </div>
            <div style={s.field}>
              <label style={s.label}>Last Name <span style={{color:"#e05252"}}></span></label>
              <input style={{...inp,borderColor:errors.lastName?"#e05252":"#e2e8f0",backgroundColor:errors.lastName?"#fff5f5":"#f8fafc"}} className="form-input" placeholder="dela Cruz" value={form.lastName} onChange={handleChange("lastName")}/>
              {errors.lastName&&<span style={s.err}>{errors.lastName}</span>}
            </div>
          </div>

          {/* Email */}
          <div style={s.field}>
            <label style={s.label}>Email Address <span style={{color:"#e05252"}}></span></label>
            <input style={{...inp,borderColor:errors.email?"#e05252":"#e2e8f0",backgroundColor:errors.email?"#fff5f5":"#f8fafc"}} className="form-input" placeholder="juan@gmail.com" value={form.email} onChange={handleChange("email")} autoComplete="email"/>
            {errors.email&&<span style={s.err}>{errors.email}</span>}
          </div>

          {/* Password row */}
          <div style={{display:"flex",gap:12}}>
            <div style={s.field}>
              <label style={s.label}>Password <span style={{color:"#e05252"}}></span></label>
              <div style={{position:"relative",display:"flex",alignItems:"center"}}>
                <input style={{...inp,paddingRight:44,borderColor:errors.password?"#e05252":"#e2e8f0",backgroundColor:errors.password?"#fff5f5":"#f8fafc"}} className="form-input" type={showPass1?"text":"password"} placeholder="••••••••" value={form.password} onChange={handleChange("password")} autoComplete="new-password"/>
                <button style={s.eyeBtn} onClick={()=>setShowPass1(p=>!p)} tabIndex={-1}><EyeIcon open={showPass1}/></button>
              </div>
              {errors.password&&<span style={s.err}>{errors.password}</span>}
            </div>
            <div style={s.field}>
              <label style={s.label}>Confirm Password <span style={{color:"#e05252"}}></span></label>
              <div style={{position:"relative",display:"flex",alignItems:"center"}}>
                <input style={{...inp,paddingRight:44,borderColor:errors.confirm?"#e05252":"#e2e8f0",backgroundColor:errors.confirm?"#fff5f5":"#f8fafc"}} className="form-input" type={showPass2?"text":"password"} placeholder="••••••••" value={form.confirm} onChange={handleChange("confirm")} autoComplete="new-password"/>
                <button style={s.eyeBtn} onClick={()=>setShowPass2(p=>!p)} tabIndex={-1}><EyeIcon open={showPass2}/></button>
              </div>
              {errors.confirm&&<span style={s.err}>{errors.confirm}</span>}
            </div>
          </div>

          {/* Submit */}
          <button style={{...s.submitBtn,opacity:loading?0.7:1,cursor:loading?"not-allowed":"pointer"}} className="signup-btn" onClick={handleSendOtp} disabled={loading}>
            {loading?"Sending code…":"Continue →"}
          </button>

          <p style={{fontSize:12,color:"#9aabb8",textAlign:"center",margin:0,lineHeight:1.6}}>
            By signing up you agree to our{" "}
            <span style={{color:"#1e3a5f",fontWeight:700,cursor:"pointer"}}>Terms of Service</span>
            {" "}and{" "}
            <span style={{color:"#1e3a5f",fontWeight:700,cursor:"pointer"}}>Privacy Policy</span>
          </p>
        </div>
      </div>

      {/* OTP Modal */}
      {step==="otp"&&(
        <div style={s.overlay}>
          <div style={s.modalBox}>
            <div style={{textAlign:"center",marginBottom:4}}>
              <div style={{width:64,height:64,borderRadius:"50%",backgroundColor:"#eef3f9",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,margin:"0 auto 14px"}}>📧</div>
              <h2 style={{fontSize:20,fontWeight:700,color:"#0f172a",margin:"0 0 6px"}}>Verify your email</h2>
              <p style={{fontSize:13,color:"#6a7a8a",margin:0,lineHeight:1.6}}>
                We sent a 6-digit code to<br/><strong style={{color:"#1e3a5f"}}>{form.email}</strong>
              </p>
            </div>
            {otpError&&<div style={s.errorBanner}>⚠️ {otpError}</div>}
            {/* OTP boxes */}
            <div style={{display:"flex",gap:8,justifyContent:"center"}} onPaste={handleOtpPaste}>
              {otp.map((digit,i)=>(
                <input key={i} ref={otpRefs[i]} type="text" inputMode="numeric" maxLength={1} value={digit}
                  onChange={e=>handleOtpChange(i,e.target.value)} onKeyDown={e=>handleOtpKeyDown(i,e)}
                  style={{width:50,height:58,borderRadius:12,border:`2px solid ${otpError?"#fca5a5":digit?"#1e3a5f":"#e2e8f0"}`,fontSize:24,fontWeight:700,textAlign:"center",outline:"none",backgroundColor:digit?"#eef3f9":"#f8fafc",color:"#0f172a",transition:"all 0.15s",fontFamily:"'DM Sans',sans-serif"}}
                  className="otp-input" autoFocus={i===0}/>
              ))}
            </div>
            <button style={{...s.submitBtn,opacity:otpLoading?0.7:1,cursor:otpLoading?"not-allowed":"pointer"}} className="signup-btn" onClick={handleVerifyOtp} disabled={otpLoading}>
              {otpLoading?"Verifying…":"Verify & Create Account"}
            </button>
            <div style={{fontSize:13,color:"#6a7a8a",textAlign:"center"}}>
              Didn't receive it?{" "}
              <span style={{color:resendCooldown>0?"#9aabb8":"#1e3a5f",fontWeight:700,cursor:resendCooldown>0?"default":"pointer"}} onClick={handleResend}>
                {resendCooldown>0?`Resend in ${resendCooldown}s`:"Resend code"}
              </span>
            </div>
            <button style={{fontSize:13,color:"#9aabb8",background:"none",border:"none",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",textAlign:"center"}} onClick={()=>{setStep("form");setOtp(["","","","","",""]);setOtpError("");}}>
              ← Change email
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  page:      {display:"flex",minHeight:"100vh",fontFamily:"'DM Sans',sans-serif",position:"relative"},

  /* Left navy panel */
  left:      {width:"38%",flexShrink:0,background:"linear-gradient(150deg,#152d4a 0%,#1e3a5f 50%,#2a527a 100%)",display:"flex",alignItems:"center",justifyContent:"center",padding:"80px 52px",position:"sticky",top:0,height:"100vh",overflow:"hidden"},
  loginBtn:  {marginTop:12,padding:"11px 36px",backgroundColor:"transparent",color:"#fff",border:"2px solid rgba(255,255,255,0.4)",borderRadius:50,fontSize:14,fontWeight:700,cursor:"pointer",letterSpacing:"0.02em",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif",alignSelf:"flex-start"},

  /* Right form panel */
  right:     {flex:1,backgroundColor:"#fff",display:"flex",alignItems:"center",justifyContent:"center",padding:"48px 72px",overflowY:"auto"},
  formBox:   {width:"100%",maxWidth:480,display:"flex",flexDirection:"column",gap:18},

  title:     {fontSize:"clamp(26px,2.5vw,34px)",fontWeight:800,color:"#0f172a",margin:"0 0 6px",letterSpacing:"-0.5px"},
  subtitle:  {fontSize:15,color:"#7a8a9a",margin:0},

  googleBtn: {display:"flex",alignItems:"center",justifyContent:"center",gap:10,padding:"12px 20px",border:"1.5px solid #e2e8f0",borderRadius:12,background:"#fff",cursor:"pointer",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif",width:"100%"},
  divider:   {display:"flex",alignItems:"center",gap:12},
  divLine:   {flex:1,height:1,backgroundColor:"#f0f4f8"},
  divText:   {fontSize:12,color:"#b0bec8",whiteSpace:"nowrap",fontWeight:500},

  errorBanner:{display:"flex",alignItems:"flex-start",gap:10,padding:"12px 14px",backgroundColor:"#fff5f5",border:"1px solid #fca5a5",borderRadius:12,fontSize:13,color:"#dc2626",fontWeight:500,lineHeight:1.5},

  field:     {display:"flex",flexDirection:"column",gap:6,flex:1},
  label:     {fontSize:12,fontWeight:700,color:"#3a4a5a",letterSpacing:"0.02em"},
  eyeBtn:    {position:"absolute",right:14,background:"none",border:"none",cursor:"pointer",color:"#9aabb8",display:"flex",alignItems:"center",padding:0,transition:"color 0.15s"},
  err:       {fontSize:12,color:"#e05252",fontWeight:500},
  submitBtn: {padding:"13px",backgroundColor:"#1e3a5f",color:"#fff",border:"none",borderRadius:50,fontSize:14,fontWeight:700,cursor:"pointer",letterSpacing:"0.02em",transition:"all 0.2s",fontFamily:"'DM Sans',sans-serif"},

  /* Modal */
  overlay:   {position:"fixed",inset:0,backgroundColor:"rgba(15,25,40,0.65)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:20},
  modalBox:  {backgroundColor:"#fff",borderRadius:22,padding:"32px 28px",width:"100%",maxWidth:400,boxShadow:"0 24px 64px rgba(15,25,40,0.32)",display:"flex",flexDirection:"column",gap:16},

  toast:     {position:"fixed",top:28,left:"50%",transform:"translateX(-50%)",display:"flex",alignItems:"center",gap:10,padding:"12px 22px",backgroundColor:"#1e3a5f",color:"#fff",borderRadius:50,fontSize:14,fontWeight:600,boxShadow:"0 8px 32px rgba(30,58,95,0.35)",zIndex:999,whiteSpace:"nowrap",animation:"slideDown 0.3s ease"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
  .form-input:focus{border-color:#1e3a5f!important;background:#fff!important;box-shadow:0 0 0 3px rgba(30,58,95,0.08);}
  .otp-input:focus{border-color:#1e3a5f!important;background:#fff!important;box-shadow:0 0 0 3px rgba(30,58,95,0.1);}
  .login-btn:hover{background:rgba(255,255,255,0.12)!important;border-color:rgba(255,255,255,0.75)!important;}
  .signup-btn:hover:not(:disabled){background:#16304f!important;transform:translateY(-1px);box-shadow:0 6px 18px rgba(30,58,95,0.28);}
  .google-btn:hover{border-color:#1e3a5f!important;background:#f8fafc!important;}
  .form-input::placeholder{color:#b0bec8;}
  @keyframes slideDown{from{opacity:0;transform:translateX(-50%) translateY(-16px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
  *{box-sizing:border-box;}
`;