import type { Request, Response } from "express";
import type { PayMethod } from "../../clients/jobService.client.js";
import { adminEmail, isAdminPassword, MIN_PASSWORD, saveAdminLogin } from "../../services/admin/adminAccount.js";
import { clearFailures, isLockedOut, recordFailure } from "../../services/admin/adminLogin.js";
import { proPrice, saveSettings, setting } from "../../services/admin/siteSettings.js";
import type { SettingName } from "../../services/admin/siteSettings.js";
import { isQrImage, METHOD_LABELS, QR_SETTING, qrImage } from "../../services/billing/proPlan.js";
import { sendTelegram } from "../../services/billing/telegram.js";
import { sendEmail } from "../../services/email/sendEmail.js";
import { clientKey } from "../../utils/clientKey.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";
import { signAdminToken } from "../../utils/token.js";

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

/** Secrets are never sent back, only whether there is one. */
const view = () => ({
  email: adminEmail() ?? "",
  proPrice: proPrice(),
  emailFrom: setting("EMAIL_FROM") ?? "",
  emailFromName: setting("EMAIL_FROM_NAME") ?? "",
  telegramChatId: setting("TELEGRAM_CHAT_ID") ?? "",
  brevoKeySet: Boolean(setting("BREVO_API_KEY")),
  telegramTokenSet: Boolean(setting("TELEGRAM_BOT_TOKEN")),
  qr: { gcash: qrImage("gcash"), maya: qrImage("maya") },
});

const save = async (res: Response, values: Partial<Record<SettingName, string>>, log: string) => {
  try {
    await saveSettings(values, log);
    return res.status(200).json(view());
  } catch (err) {
    return forwardServiceError(err, res, "Could not save the settings");
  }
};

const bodyOf = (req: Request) => (req.body ?? {}) as Record<string, unknown>;

/** The login and the QR decide who runs the site and who gets the money, so an open tab is not enough to change them. */
const passwordOk = (req: Request, res: Response) => {
  const client = clientKey(req);
  if (isLockedOut(client)) {
    res.status(429).json({ message: "Too many wrong passwords. Try again in 15 minutes." });
    return false;
  }
  const { currentPassword } = bodyOf(req);
  if (typeof currentPassword !== "string" || !isAdminPassword(currentPassword)) {
    recordFailure(client);
    res.status(403).json({ message: "The current password is wrong" });
    return false;
  }
  clearFailures(client);
  return true;
};

/** GET /api/admin/settings */
export const getSettings = (_req: Request, res: Response) => res.status(200).json(view());

/** PUT /api/admin/settings/login { currentPassword, email, newPassword? }. Ends every other admin session. */
export const saveLogin = async (req: Request, res: Response) => {
  const { currentPassword, email, newPassword } = bodyOf(req);
  if (!passwordOk(req, res)) return;
  const address = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (address.length > 200 || !EMAIL.test(address)) return res.status(400).json({ message: "Enter a valid email" });
  const password = newPassword ? newPassword : currentPassword;
  if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > 200) {
    return res.status(400).json({ message: `The new password needs at least ${MIN_PASSWORD} characters` });
  }
  try {
    await saveAdminLogin(address, password);
    return res.status(200).json({ token: signAdminToken(), settings: view() });
  } catch (err) {
    return forwardServiceError(err, res, "Could not change the login");
  }
};

/** PUT /api/admin/settings/price { price }, in whole pesos */
export const savePrice = async (req: Request, res: Response) => {
  const { price } = bodyOf(req);
  if (typeof price !== "number" || !Number.isInteger(price) || price < 1 || price > 100_000) {
    return res.status(400).json({ message: "The price must be a whole number from 1 to 100000" });
  }
  return save(res, { PRO_PRICE_PHP: String(price) }, `Changed the Pro price from ₱${proPrice()} to ₱${price}`);
};

/** PUT /api/admin/settings/alerts. A key that is left out stays as it is; null removes it. */
export const saveAlerts = async (req: Request, res: Response) => {
  const body = bodyOf(req);
  const text = (name: string) => (typeof body[name] === "string" ? body[name].trim() : "");
  const values: Partial<Record<SettingName, string>> = {
    EMAIL_FROM: text("emailFrom"),
    EMAIL_FROM_NAME: text("emailFromName").replace(/[\r\n]/g, " ").slice(0, 70),
    TELEGRAM_CHAT_ID: text("telegramChatId"),
  };
  if (values.EMAIL_FROM && !EMAIL.test(values.EMAIL_FROM)) return res.status(400).json({ message: "The sender must be a valid email" });
  if (values.TELEGRAM_CHAT_ID && !/^(-?\d{1,20}|@\w{3,40})$/.test(values.TELEGRAM_CHAT_ID)) {
    return res.status(400).json({ message: "The Telegram chat ID is a number" });
  }
  if (body.brevoApiKey === null) values.BREVO_API_KEY = "";
  else if (text("brevoApiKey")) {
    if (!/^[\x21-\x7e]{10,200}$/.test(text("brevoApiKey"))) return res.status(400).json({ message: "That doesn't look like a Brevo API key" });
    values.BREVO_API_KEY = text("brevoApiKey");
  }
  if (body.telegramBotToken === null) values.TELEGRAM_BOT_TOKEN = "";
  else if (text("telegramBotToken")) {
    if (!/^\d+:[\w-]{10,200}$/.test(text("telegramBotToken"))) return res.status(400).json({ message: "That doesn't look like a Telegram bot token" });
    values.TELEGRAM_BOT_TOKEN = text("telegramBotToken");
  }
  return save(res, values, "Changed the alert settings");
};

/** POST /api/admin/settings/test-alerts: sends one now. true = sent, false = failed, null = not set up. */
export const testAlerts = async (_req: Request, res: Response) => {
  const emailOn = Boolean(setting("BREVO_API_KEY") && setting("EMAIL_FROM"));
  const [email, telegram] = await Promise.all([
    emailOn
      ? sendEmail({ to: adminEmail() ?? "", subject: "Tweenly: test alert", html: "<p>Alerts by email work.</p>" })
      : null,
    sendTelegram("Tweenly: alerts by Telegram work."),
  ]);
  return res.status(200).json({ email, telegram });
};

/** PUT /api/admin/settings/qr/:method { currentPassword, image }, image = a data: URL, or null to stop offering it */
export const saveQr = async (req: Request, res: Response) => {
  const method = req.params.method as PayMethod;
  if (!Object.hasOwn(QR_SETTING, method)) return res.status(400).json({ message: "Pick GCash or Maya" });
  const { image } = bodyOf(req);
  if (image !== null && !isQrImage(image)) return res.status(400).json({ message: "Use a PNG, JPG or WebP image" });
  if (!passwordOk(req, res)) return;
  return save(res, { [QR_SETTING[method]]: image ?? "" }, `${image ? "Changed" : "Removed"} the ${METHOD_LABELS[method]} QR code`);
};
