
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

interface PasswordResetEmailParams {
  email: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail({
  email,
  name,
  resetUrl,
}: PasswordResetEmailParams) {
  const from = process.env.RESEND_FROM_EMAIL;

  if (!process.env.RESEND_API_KEY || !from) {
    throw new Error("Resend email configuration is missing.");
  }

  const { data, error } = await resend.emails.send({
    from,
    to: email,
    subject: "Reset your JARVIS.AI password",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:30px;background:#0b1220;color:#ffffff;border-radius:12px;">
        <h1 style="color:#22d3ee;">JARVIS.AI</h1>
        <h2>Password Reset Request</h2>
        <p>Hello ${name},</p>
        <p>We received a request to reset your JARVIS.AI account password.</p>
        <a href="${resetUrl}"
          style="display:inline-block;padding:13px 22px;background:#06b6d4;color:#001018;text-decoration:none;border-radius:8px;font-weight:bold;">
          Reset Password
        </a>
        <p style="margin-top:25px;color:#94a3b8;">
          This link will expire in 15 minutes. If you did not request this, ignore this email.
        </p>
        <p style="color:#64748b;">— JARVIS.AI Security Team</p>
      </div>
    `,
  });

  if (error) {
    console.error("Resend error:", error);
    throw new Error("Unable to send password reset email.");
  }

  return data;
}
