import { useState } from "react";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { auth } from "../firebase";

const EyeIcon = ({ open }) => open
  ? (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>)
  : (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>);

export default function ResetPassword({ oobCode, onNavigate }) {
  const [password,    setPassword]    = useState("");
  const [confirm,     setConfirm]     = useState("");
  const [showPass,    setShowPass]    = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState("");
  const [done,        setDone]        = useState(false);

  const validate = () => {
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (password !== confirm)  return "Passwords don't match.";
    return "";
  };

  const handleReset = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    setLoading(true);
    setError("");
    try {
      await verifyPasswordResetCode(auth, oobCode);
      await confirmPasswordReset(auth, oobCode, password);
      setDone(true);
    } catch (e) {
      setError(
        e.code === "auth/expired-action-code"  ? "This reset link has expired. Please request a new one." :
        e.code === "auth/invalid-action-code"  ? "This reset link is invalid or already used." :
        e.code === "auth/weak-password"        ? "Password is too weak. Use at least 8 characters." :
        "Something went wrong. Please try again."
      );
    }
    setLoading(false);
  };

  return (
    <div style={s.page}>
      <style>{css}</style>
      <div style={s.card}>
        {done ? (
          <>
            <div style={s.iconCircle}>✅</div>
            <h2 style={s.title}>Password Reset!</h2>
            <p style={s.sub}>Your password has been successfully updated. You can now sign in with your new password.</p>
            <button style={s.btn} className="rp-btn" onClick={() => onNavigate("login")}>
              Back to Login
            </button>
          </>
        ) : (
          <>
            <div style={s.iconCircle}>🔑</div>
            <h2 style={s.title}>Set New Password</h2>
            <p style={s.sub}>Enter your new password below. Make it strong!</p>

            {error && (
              <div style={s.errorBox}>⚠️ {error}</div>
            )}

            <div style={s.fieldGroup}>
              <label style={s.label}>New Password</label>
              <div style={s.passWrap}>
                <input
                  style={s.input}
                  className="rp-input"
                  type={showPass ? "text" : "password"}
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(""); }}
                />
                <button style={s.eyeBtn} onClick={() => setShowPass(!showPass)} tabIndex={-1}>
                  <EyeIcon open={showPass} />
                </button>
              </div>
            </div>

            <div style={s.fieldGroup}>
              <label style={s.label}>Confirm New Password</label>
              <div style={s.passWrap}>
                <input
                  style={s.input}
                  className="rp-input"
                  type={showConfirm ? "text" : "password"}
                  placeholder="Re-enter your password"
                  value={confirm}
                  onChange={e => { setConfirm(e.target.value); setError(""); }}
                  onKeyDown={e => e.key === "Enter" && handleReset()}
                />
                <button style={s.eyeBtn} onClick={() => setShowConfirm(!showConfirm)} tabIndex={-1}>
                  <EyeIcon open={showConfirm} />
                </button>
              </div>
            </div>

            {/* Password strength indicator */}
            {password.length > 0 && (
              <div style={{width:"100%"}}>
                <div style={{display:"flex",gap:4,marginBottom:4}}>
                  {[1,2,3,4].map(i => (
                    <div key={i} style={{flex:1,height:4,borderRadius:4,backgroundColor:
                      password.length >= i*2+4
                        ? i<=1?"#ef4444":i<=2?"#f97316":i<=3?"#eab308":"#22c55e"
                        : "#e2e8f0",transition:"all 0.3s"}}/>
                  ))}
                </div>
                <div style={{fontSize:12,color:"#8a9ab0"}}>
                  {password.length < 6 ? "Too short" : password.length < 8 ? "Weak" : password.length < 10 ? "Fair" : password.length < 12 ? "Good" : "Strong"}
                </div>
              </div>
            )}

            <button
              style={{...s.btn, opacity: loading ? 0.7 : 1, cursor: loading ? "not-allowed" : "pointer"}}
              className="rp-btn"
              onClick={handleReset}
              disabled={loading}
            >
              {loading ? "Resetting…" : "Reset Password"}
            </button>

            <button style={s.backBtn} onClick={() => onNavigate("login")}>
              ← Back to Login
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const s = {
  page:       { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", backgroundColor:"#f5f7fa", fontFamily:"'Roboto',sans-serif", padding:20 },
  card:       { backgroundColor:"#fff", borderRadius:24, padding:"clamp(32px,5vh,52px) clamp(28px,4vw,48px)", width:"100%", maxWidth:440, boxShadow:"0 8px 40px rgba(15,25,40,0.12)", display:"flex", flexDirection:"column", alignItems:"center", gap:18 },
  iconCircle: { width:72, height:72, borderRadius:"50%", backgroundColor:"#eaf1f8", display:"flex", alignItems:"center", justifyContent:"center", fontSize:32, flexShrink:0 },
  title:      { fontSize:"clamp(22px,2vw,28px)", fontWeight:700, color:"#1a1a2e", margin:0, textAlign:"center" },
  sub:        { fontSize:"clamp(13px,1vw,15px)", color:"#6a7a8a", textAlign:"center", lineHeight:1.6, margin:0 },
  errorBox:   { width:"100%", backgroundColor:"#fee2e2", border:"1px solid #fca5a5", borderRadius:10, padding:"10px 16px", fontSize:13, color:"#991b1b", fontWeight:500 },
  fieldGroup: { width:"100%", display:"flex", flexDirection:"column", gap:6 },
  label:      { fontSize:12, fontWeight:700, color:"#3a4a5a", textTransform:"uppercase", letterSpacing:"0.06em" },
  passWrap:   { position:"relative", display:"flex", alignItems:"center" },
  input:      { width:"100%", padding:"clamp(12px,1.4vh,15px) 48px clamp(12px,1.4vh,15px) 16px", backgroundColor:"#f5f7fa", border:"1.5px solid #e2e8f0", borderRadius:12, fontSize:15, color:"#1a1a2e", outline:"none", boxSizing:"border-box", fontFamily:"'Roboto',sans-serif", transition:"all 0.2s" },
  eyeBtn:     { position:"absolute", right:14, background:"none", border:"none", cursor:"pointer", color:"#7a8a9a", display:"flex", alignItems:"center", padding:0 },
  btn:        { width:"100%", padding:"clamp(13px,1.5vh,16px)", backgroundColor:"#1e3a5f", color:"#fff", border:"none", borderRadius:50, fontSize:16, fontWeight:600, cursor:"pointer", fontFamily:"'Roboto',sans-serif", transition:"all 0.2s" },
  backBtn:    { fontSize:13, color:"#8a9ab0", background:"none", border:"none", cursor:"pointer", fontFamily:"'Roboto',sans-serif" },
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap');
  .rp-btn:hover  { background: #2a4f7a !important; transform: translateY(-1px); }
  .rp-input:focus { border-color: #1e3a5f !important; background: #fff !important; box-shadow: 0 0 0 3px rgba(30,58,95,0.08); }
  * { box-sizing: border-box; }
`;