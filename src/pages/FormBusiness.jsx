import { useState, useRef } from "react";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import Sidebar from "../components/Sidebar";

const BellIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
  </svg>
);
const ChevronLeft = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 18 9 12 15 6"/>
  </svg>
);
const UploadIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9aabb8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
  </svg>
);

const Field = ({ label, required, children }) => (
  <div style={fs.group}>
    <label style={fs.label}>{label}{required && <span style={fs.req}> *</span>}</label>
    {children}
  </div>
);
const Input = ({ placeholder }) => (
  <input style={fs.input} className="form-input" placeholder={placeholder} />
);
const fs = {
  group: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: "clamp(13px,1vw,15px)", fontWeight: 600, color: "#3a4a5a" },
  req: { color: "#e05252" },
  input: { padding: "clamp(10px,1.2vh,14px) clamp(12px,1.2vw,16px)", backgroundColor: "#f5f7fa", border: "1.5px solid #e2e8f0", borderRadius: 10, fontSize: "clamp(14px,1.1vw,17px)", color: "#1a1a2e", outline: "none", width: "100%", boxSizing: "border-box", fontFamily: "'Roboto', sans-serif", transition: "all 0.2s" },
};

// ---------------------------------------------------------------------------
// TODO: Replace with API calls when backend is ready
// GET  /api/users/:id  → pre-fill applicant fields with logged-in user data
// POST /api/form-requests  → submit the form
// ---------------------------------------------------------------------------

export default function FormBusiness({ onNavigate, user = {} }) {
  const initials = user.firstName && user.lastName ? `${user.firstName[0]}${user.lastName[0]}` : "?";
  const [property, setProperty] = useState("");
  const [shipping, setShipping] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef({
    firstName: user.firstName || "",
    lastName:  user.lastName  || "",
    address:   user.street ? `${user.street}, ${user.barangay || ""}` : "",
    contact:   user.phone  || "",
    userId:    user.uid    || "",
  });
  const setField = (key) => (e) => { formRef.current[key] = e.target.value; };

  if (submitted) return (
    <div style={styles.page}>
      <Sidebar onNavigate={onNavigate} activePage="Forms" userName={user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : (user.fullName || "")} userEmail={user.email || ""} />
      <div style={styles.main}>
        <div style={styles.successBox}>
          <div style={styles.successIcon}>✅</div>
          <h2 style={styles.successTitle}>Application Submitted!</h2>
          <p style={styles.successSub}>Your application has been received and is now being processed. We’ll notify you once it’s approved or ready for release.</p>
          <button style={styles.backBtn} onClick={() => onNavigate("forms")}>← Back to Forms</button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={styles.page}>
      <style>{css}</style>
      <Sidebar onNavigate={onNavigate} activePage="Forms" userName={user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : (user.fullName || "")} userEmail={user.email || ""} />
      <div style={styles.main}>
        <div style={styles.header}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button style={styles.backIconBtn} className="back-btn" onClick={() => onNavigate("forms")}><ChevronLeft /></button>
            <div>
              <h1 style={styles.headerTitle}>Barangay Business Clearance</h1>
              <p style={styles.headerSub}>Permit for operating a business within the barangay</p>
            </div>
          </div>
          <div style={styles.headerRight}>
            <button style={styles.iconBtn} className="icon-btn"><BellIcon /></button>
            <div style={styles.avatar}>{initials}</div>
          </div>
        </div>

        <div style={styles.breadcrumb}>
          <span style={styles.breadcrumbLink} onClick={() => onNavigate("forms")}>Forms</span>
          <span style={styles.breadcrumbSep}>›</span>
          <span style={styles.breadcrumbLink} onClick={() => onNavigate("forms")}>Residents</span>
          <span style={styles.breadcrumbSep}>›</span>
          <span style={styles.breadcrumbCurrent}>Business Clearance Application</span>
        </div>

        <div style={styles.scrollArea}>
          <div style={styles.formCard}>
            {/* Owner Info */}
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Owner Information</div>
              <div style={styles.row2}>
                <Field label="Owner's Name" required><Input placeholder="Full Name" onChange={setField("firstName")} /></Field>
                <Field label="Owner's Address" required><Input placeholder="No. of House / Street / Subd / Village" onChange={setField("address")} /></Field>
              </div>
            </div>

            <div style={styles.divider} />

            {/* Business Info */}
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Business Information</div>
              <div style={styles.row2}>
                <Field label="Business Name" required><Input placeholder="Name of Business" onChange={setField("businessName")} /></Field>
                <Field label="Business Address" required><Input placeholder="Business Location" onChange={setField("businessAddress")} /></Field>
              </div>
              <div style={styles.row2}>
                <Field label="Business Type" required><Input placeholder="e.g. Retail, Food, Services" /></Field>
                <Field label="Contact Number" required><Input placeholder="0900-0000-000" onChange={setField("contact")} /></Field>
              </div>
              <Field label="DTI/SEC Registration No." required><Input placeholder="Registration Number" /></Field>

              <Field label="Property" required>
                <div style={styles.checkRowGroup}>
                  {["Owned", "Rented", "Lessor"].map(opt => (
                    <label key={opt} style={styles.radioChip} className={property === opt ? "chip-active" : "chip-inactive"}>
                      <input type="radio" name="property" value={opt} checked={property === opt} onChange={() => setProperty(opt)} style={{ accentColor: "#1e3a5f", marginRight: 6 }} />
                      {opt}
                    </label>
                  ))}
                </div>
              </Field>
            </div>

            <div style={styles.divider} />

            {/* Uploads */}
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Upload Documents</div>
              <Field label="Upload Business Photo" required>
                <div style={styles.uploadBox} className="upload-box">
                  <UploadIcon />
                  <span style={styles.uploadText}>Click or drag a file to upload</span>
                </div>
              </Field>
              <Field label="Upload 2 Government ID" required>
                <div style={styles.uploadBox} className="upload-box">
                  <UploadIcon />
                  <span style={styles.uploadText}>Click or drag files here — up to 2 files</span>
                </div>
              </Field>
            </div>

            <div style={styles.divider} />

            {/* Shipping */}
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Shipping Method</div>
              <div style={styles.checkGroup}>
                <label style={styles.checkLabel}>
                  <input type="radio" name="shipping" value="pickup" checked={shipping === "pickup"} onChange={() => { setShipping("pickup"); setField("deliveryMethod")({target:{value:"pickup"}}); }} style={{ accentColor: "#1e3a5f" }} />
                  <div>
                    <div style={styles.checkTitle}>PICK UP</div>
                    <div style={styles.checkDesc}>You can claim the clearance after 3–5 days from submission. Claimable 8am–5pm at the barangay hall.</div>
                  </div>
                </label>
                <label style={styles.checkLabel}>
                  <input type="radio" name="shipping" value="deliver" checked={shipping === "deliver"} onChange={() => { setShipping("deliver"); setField("deliveryMethod")({target:{value:"deliver"}}); }} style={{ accentColor: "#1e3a5f" }} />
                  <div>
                    <div style={styles.checkTitle}>DELIVER <span style={{ color: "#e9a628", fontWeight: 600 }}>₱50 fee</span></div>
                    <div style={styles.checkDesc}>Cut off for delivery is 5:00 PM. No delivery Saturday and Sunday. Start of delivery Monday.</div>
                  </div>
                </label>
              </div>
            </div>

            <button style={styles.submitBtn} className="submit-btn" onClick={async () => {
                setSubmitting(true);
                try {
                  await addDoc(collection(db, "formRequests"), {
                    ...formRef.current,
                    type: "Business",
                    status: "Pending",
                    residentName: formRef.current.firstName && formRef.current.lastName
                      ? `${formRef.current.firstName} ${formRef.current.lastName}`
                      : "",
                    userId: user.uid || "",
                    submittedAt: serverTimestamp(),
                  });
                  setSubmitted(true);
                } catch(e) {
                  console.error("Submit error:", e);
                  setSubmitting(false);
                }
              }}>{submitting ? "Submitting…" : "Submit Application"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { display: "flex", height: "100vh", fontFamily: "'Roboto', sans-serif", backgroundColor: "#f5f7fa", overflow: "hidden" },
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "clamp(18px,2.5vh,30px) clamp(18px,2.8vw,44px) clamp(8px,1vh,14px)", flexShrink: 0 },
  headerTitle: { fontSize: "clamp(22px,2.2vw,32px)", fontWeight: 700, color: "#1a1a2e", margin: "0 0 4px", letterSpacing: "-0.4px" },
  headerSub: { fontSize: "clamp(14px,1.1vw,17px)", color: "#6a7a8a", margin: 0 },
  headerRight: { display: "flex", alignItems: "center", gap: 14, flexShrink: 0 },
  iconBtn: { width: 44, height: 44, borderRadius: "50%", border: "1.5px solid #d0dae5", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#3a4a5a", transition: "all 0.2s" },
  backIconBtn: { width: 38, height: 38, borderRadius: "50%", border: "1.5px solid #d0dae5", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#1e3a5f", transition: "all 0.2s", flexShrink: 0 },
  avatar: { width: 44, height: 44, borderRadius: "50%", backgroundColor: "#1e3a5f", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700 },
  breadcrumb: { display: "flex", alignItems: "center", gap: 6, padding: "0 clamp(18px,2.8vw,44px) clamp(10px,1.2vh,18px)", flexShrink: 0 },
  breadcrumbLink: { fontSize: "clamp(13px,1vw,16px)", color: "#1e3a5f", cursor: "pointer", fontWeight: 500 },
  breadcrumbSep: { fontSize: 13, color: "#9aabb8" },
  breadcrumbCurrent: { fontSize: "clamp(13px,1vw,16px)", color: "#7a8a9a" },
  scrollArea: { flex: 1, overflowY: "auto", padding: "0 clamp(16px,2.2vw,40px) clamp(16px,2.2vh,32px)" },
  formCard: { backgroundColor: "#eef3f7", borderRadius: 20, padding: "clamp(20px,2.8vh,36px) clamp(18px,2.2vw,36px)", display: "flex", flexDirection: "column", gap: 0 },
  section: { display: "flex", flexDirection: "column", gap: 14, paddingBottom: 24 },
  sectionTitle: { fontSize: "clamp(14px,1.1vw,17px)", fontWeight: 700, color: "#1e3a5f", borderLeft: "3px solid #1e3a5f", paddingLeft: 10 },
  divider: { height: 1, backgroundColor: "#d8e4ee", margin: "4px 0 24px" },
  row2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 },
  checkRowGroup: { display: "flex", gap: 10, flexWrap: "wrap" },
  radioChip: { display: "flex", alignItems: "center", padding: "9px 18px", borderRadius: 50, fontSize: 13, fontWeight: 500, cursor: "pointer", border: "1.5px solid #d0dae5", backgroundColor: "#fff", transition: "all 0.2s", fontFamily: "'Roboto', sans-serif" },
  uploadBox: { border: "1.5px dashed #c0d0dc", borderRadius: 12, padding: "24px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, cursor: "pointer", backgroundColor: "#f8fbfd", transition: "all 0.2s" },
  uploadText: { fontSize: 13, color: "#8a9ab0", textAlign: "center" },
  checkGroup: { display: "flex", flexDirection: "column", gap: 10 },
  checkLabel: { display: "flex", alignItems: "flex-start", gap: 12, backgroundColor: "#fff", borderRadius: 12, padding: "14px 16px", cursor: "pointer" },
  checkTitle: { fontSize: 14, fontWeight: 600, color: "#1a1a2e", marginBottom: 3 },
  checkDesc: { fontSize: 12, color: "#6a7a8a", lineHeight: 1.5 },
  submitBtn: { marginTop: 8, padding: "clamp(13px,1.5vh,18px)", backgroundColor: "#1e3a5f", color: "#fff", border: "none", borderRadius: 50, fontSize: "clamp(15px,1.2vw,18px)", fontWeight: 600, cursor: "pointer", fontFamily: "'Roboto', sans-serif", transition: "all 0.2s" },
  successBox: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 40 },
  successIcon: { fontSize: 56 },
  successTitle: { fontSize: "clamp(22px,2.2vw,32px)", fontWeight: 700, color: "#1a1a2e", margin: 0 },
  successSub: { fontSize: 15, color: "#6a7a8a", textAlign: "center", maxWidth: 460, lineHeight: 1.6 },
  backBtn: { marginTop: 8, padding: "12px 32px", backgroundColor: "#1e3a5f", color: "#fff", border: "none", borderRadius: 50, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Roboto', sans-serif" },
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap');
  .form-input:focus { border-color: #1e3a5f !important; background: #fff !important; }
  .submit-btn:hover { background: #2a4f7a !important; transform: translateY(-1px); }
  .back-btn:hover { background: #eef3f7 !important; }
  .icon-btn:hover { border-color: #1e3a5f !important; }
  .upload-box:hover { border-color: #1e3a5f !important; background: #eef6fa !important; }
  .chip-active { background: #1e3a5f !important; color: #fff !important; border-color: #1e3a5f !important; }
  .chip-inactive:hover { border-color: #1e3a5f !important; }
  * { box-sizing: border-box; }
`;