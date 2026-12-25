import { setting } from "../admin/siteSettings.js";

export interface Email {
  to: string;
  subject: string;
  html: string;
}

/**
 * Sends one email through Brevo's HTTPS API. Without BREVO_API_KEY and EMAIL_FROM it is only logged.
 * Never throws: returns false and logs the error, so callers can fire and forget with `void sendEmail(...)`.
 */
export const sendEmail = async (email: Email): Promise<boolean> => {
  if (!email.to) return false;
  const apiKey = setting("BREVO_API_KEY");
  const from = setting("EMAIL_FROM");
  if (!apiKey || !from) {
    console.log(`[email] not sent (Brevo is not set up): ${email.subject}`);
    return false;
  }
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { name: setting("EMAIL_FROM_NAME") ?? "Tweenly", email: from },
        to: [{ email: email.to }],
        subject: email.subject,
        htmlContent: email.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("[email] Brevo refused it:", response.status, await response.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] could not send:", err instanceof Error ? err.message : "unknown error");
    return false;
  }
};
