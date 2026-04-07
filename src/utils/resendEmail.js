// ── emailService.js ───────────────────────────────────────────────────────
// Place this file in: src/utils/resendEmail.js
//
// Uses EmailJS — same service already set up for OTP.
// Copy these 3 values from your SignUp.jsx or EmailJS dashboard.

const EMAILJS_SERVICE_ID  = "service_iptioml";        // EmailJS → Email Services → Service ID
const EMAILJS_TEMPLATE_ID = "template_5bgqvkq"; // EmailJS → Email Templates → Template ID (notification template)
const EMAILJS_PUBLIC_KEY  = "oWQY1kROkZwGmPmAi";         // EmailJS → Account → Public Key

// Template variables used: {{email}}, {{to_name}}, {{subject}}, {{message}}

const sendEmail = async ({ toEmail, toName, subject, message }) => {
  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id:  EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id:     EMAILJS_PUBLIC_KEY,
        template_params: {
          email:   toEmail,
          to_name: toName,
          subject,
          message,
        },
      }),
    });
    if (!res.ok) console.warn("EmailJS error:", await res.text());
  } catch(e) { console.warn("Email send failed:", e); }
};

// ── Sends temporary password to new staff or captain ─────────────────────
// Called by ManageStaff.jsx and ManageCaptains.jsx after account creation
export const sendCredentialsEmail = async ({ toEmail, toName, tempPassword, role = "staff" }) => {
  const roleLabel = role === "admin" ? "Barangay Captain" : "Staff";
  await sendEmail({
    toEmail,
    toName,
    subject: `Your LokaLink ${roleLabel} Account Credentials`,
    message:
      `Hi ${toName},\n\n` +
      `Your ${roleLabel} account has been created on the LokaLink Barangay Management System.\n\n` +
      `Your login details:\n` +
      `  Email:              ${toEmail}\n` +
      `  Temporary Password: ${tempPassword}\n\n` +
      `When you log in for the first time, you will be asked to set a new password before you can access the system.\n\n` +
      `Do not share this temporary password with anyone.\n\n` +
      `— LokaLink Barangay Team`,
  });
};