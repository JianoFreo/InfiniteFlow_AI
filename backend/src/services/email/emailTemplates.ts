import type { Email } from "./sendEmail.js";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const paymentAlertEmail = (
  to: string,
  payment: { amount: string; method: string; reference: string; account: string; adminUrl: string },
): Email => ({
  to,
  subject: `Tweenly Pro: check a ${payment.amount} ${payment.method} payment`,
  html: `
    <div style="font-family:Arial,sans-serif;max-width:480px;color:#111">
      <h2>New Pro payment to check</h2>
      <p>Amount to look for: <strong>${escapeHtml(payment.amount)}</strong> (${escapeHtml(payment.method)})<br>
      Reference number: <strong>${escapeHtml(payment.reference)}</strong><br>
      Account: ${escapeHtml(payment.account)}</p>
      <p>Find it in your own ${escapeHtml(payment.method)} history first. This email is not proof of payment.</p>
      <p><a href="${escapeHtml(payment.adminUrl)}">Approve or reject it</a></p>
    </div>`,
});

export const videoAlertEmail = (
  to: string,
  video: { file: string; from: string; details: string; adminUrl: string },
): Email => ({
  to,
  subject: `Tweenly: new video from ${video.from}`,
  html: `
    <div style="font-family:Arial,sans-serif;max-width:480px;color:#111">
      <h2>Someone sent a video</h2>
      <p>File: <strong>${escapeHtml(video.file)}</strong><br>
      From: ${escapeHtml(video.from)}<br>
      Details: ${escapeHtml(video.details)}</p>
      <p><a href="${escapeHtml(video.adminUrl)}">See all videos</a></p>
    </div>`,
});
