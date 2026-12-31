type EmailTemplate = {
  subject: string;
  html: string;
  text: string;
};

const fallbackFrontendUrl = "https://takaful.example.com";

const getFrontendUrl = () =>
  (process.env.FRONTEND_URL ?? fallbackFrontendUrl).replace(/\/+$/, "");

const buildLink = (path: "/reset-password" | "/verify-email", token: string) => {
  const url = new URL(path, `${getFrontendUrl()}/`);
  url.searchParams.set("token", token);
  return url.toString();
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);

const passwordResetTemplate = (token: string): EmailTemplate => {
  const link = buildLink("/reset-password", token);
  return {
    subject: "Reset your Takaful password",
    html: `<p>You requested a password reset.</p><p><a href="${escapeHtml(link)}">Reset password</a></p><p>This link expires in 15 minutes.</p>`,
    text: `Reset your Takaful password: ${link}\nThis link expires in 15 minutes.`,
  };
};

const emailVerificationTemplate = (token: string): EmailTemplate => {
  const link = buildLink("/verify-email", token);
  return {
    subject: "Verify your Takaful email",
    html: `<p>Verify your Takaful email address.</p><p><a href="${escapeHtml(link)}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
    text: `Verify your Takaful email: ${link}\nThis link expires in 24 hours.`,
  };
};

const passwordChangedTemplate = (): EmailTemplate => ({
  subject: "Your Takaful password changed",
  html: "<p>Your Takaful password was changed successfully.</p><p>If you did not perform this change, contact an administrator immediately.</p>",
  text: "Your Takaful password was changed successfully. If you did not perform this change, contact an administrator immediately.",
});

const emailChangedTemplate = (): EmailTemplate => ({
  subject: "Your Takaful email address changed",
  html: "<p>The email address associated with your Takaful account was changed.</p><p>If you did not perform this change, contact an administrator immediately.</p>",
  text: "The email address associated with your Takaful account was changed. If you did not perform this change, contact an administrator immediately.",
});

const sendWithResend = async (to: string, template: EmailTemplate) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("Email delivery skipped: RESEND_API_KEY is not configured");
    return false;
  }

  const from = process.env.EMAIL_FROM ?? "Takaful <no-reply@takaful.org>";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: template.subject,
        html: template.html,
        text: template.text,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error(`Email delivery failed with provider status ${response.status}`);
      return false;
    }
    return true;
  } catch {
    console.error("Email delivery failed");
    return false;
  } finally {
    clearTimeout(timeout);
  }
};

export const emailService = {
  sendPasswordResetEmail: (to: string, token: string) =>
    sendWithResend(to, passwordResetTemplate(token)),
  sendEmailVerificationEmail: (to: string, token: string) =>
    sendWithResend(to, emailVerificationTemplate(token)),
  sendPasswordChangedEmail: (to: string) =>
    sendWithResend(to, passwordChangedTemplate()),
  sendEmailChangedEmail: (to: string) =>
    sendWithResend(to, emailChangedTemplate()),
};
