import axios from "axios";
import { setting } from "../admin/siteSettings.js";

/** Sends the admin a Telegram message. Never throws: true = sent, false = failed, null = not set up. */
export const sendTelegram = async (text: string) => {
  const token = setting("TELEGRAM_BOT_TOKEN");
  const chatId = setting("TELEGRAM_CHAT_ID");
  if (!token || !chatId) return null;
  try {
    await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, { chat_id: chatId, text }, { timeout: 10_000 });
    return true;
  } catch (err) {
    // Only the message: the full error contains the bot token
    console.error("[bff] telegram alert failed:", err instanceof Error ? err.message : "unknown error");
    return false;
  }
};
