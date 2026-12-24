import axios from "axios";
import { ENV } from "../../config/env.js";

/** Sends the admin a Telegram message. Off without a bot token and chat id. Never throws. */
export const sendTelegram = async (text: string) => {
  if (!ENV.TELEGRAM_BOT_TOKEN || !ENV.TELEGRAM_CHAT_ID) return;
  try {
    await axios.post(`https://api.telegram.org/bot${ENV.TELEGRAM_BOT_TOKEN}/sendMessage`, { chat_id: ENV.TELEGRAM_CHAT_ID, text }, { timeout: 10_000 });
  } catch (err) {
    // Only the message: the full error contains the bot token
    console.error("[bff] telegram alert failed:", err instanceof Error ? err.message : "unknown error");
  }
};
