import axios from "axios";
import { ENV } from "../../config/env.js";
import type { ServiceProRequest } from "../../clients/jobService.client.js";

/** Tells the admin somebody paid. Optional, and never in the way: the request is on /admin even if this fails. */
export const notifyAdmin = async (request: ServiceProRequest) => {
  if (!ENV.TELEGRAM_BOT_TOKEN || !ENV.TELEGRAM_CHAT_ID) return;
  const text = [
    `Tweenly Pro: ₱${(request.amount / 100).toLocaleString("en-US")} by ${request.method === "gcash" ? "GCash" : "Maya"}`,
    `Reference: ${request.reference}`,
    `Account: ${request.email ?? request.userId}`,
    `Check your app, then approve: ${ENV.APP_URL}/admin`,
  ].join("\n");
  try {
    await axios.post(`https://api.telegram.org/bot${ENV.TELEGRAM_BOT_TOKEN}/sendMessage`, { chat_id: ENV.TELEGRAM_CHAT_ID, text }, { timeout: 10_000 });
  } catch (err) {
    // Only the message: the full error contains the bot token
    console.error("[bff] telegram alert failed:", err instanceof Error ? err.message : "unknown error");
  }
};
