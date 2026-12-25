import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { jobService } from "../../clients/jobService.client.js";
import { ENV } from "../../config/env.js";

/**
 * Settings the admin can change on /admin without touching the server. They are kept in job-service's database and
 * win over infra/.env, which only holds the starting values. Everything here is encrypted with a key made from
 * AUTH_SECRET, so the database alone gives nobody the Brevo key. An empty value means "switched off".
 */
const NAMES = [
  "adminLogin",
  "PRO_PRICE_PHP",
  "BREVO_API_KEY",
  "EMAIL_FROM",
  "EMAIL_FROM_NAME",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
  "qrGcash",
  "qrMaya",
] as const;
export type SettingName = (typeof NAMES)[number];

const key = () => createHmac("sha256", ENV.AUTH_SECRET).update("admin-settings").digest();

const encrypt = (name: SettingName, text: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(name)); // a value only opens under its own name
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
};

const decrypt = (name: SettingName, stored: string) => {
  const raw = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(name));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
};

let saved: Map<SettingName, string> | null = null;
let loading: Promise<void> | null = null;

const load = async () => {
  const stored = await jobService.storedSettings();
  const next = new Map<SettingName, string>();
  for (const name of NAMES) {
    if (stored[name] == null) continue;
    try {
      next.set(name, decrypt(name, stored[name]));
    } catch {
      console.error(`[bff] the saved setting ${name} can't be read (did AUTH_SECRET change?). Using infra/.env`);
    }
  }
  saved = next;
};

/** Reads them once. Rejects while job-service can't be reached, and tries again on the next call. */
export const loadSettings = (): Promise<void> => {
  if (saved) return Promise.resolve();
  loading ??= load().finally(() => {
    loading = null;
  });
  return loading;
};

export const forgetSettings = () => {
  saved = null;
};

/** What was saved on /admin ("" = switched off), or undefined when infra/.env decides. */
export const savedSetting = (name: SettingName) => saved?.get(name);

export const saveSettings = async (values: Partial<Record<SettingName, string>>, log: string) => {
  await loadSettings();
  const entries = Object.entries(values) as [SettingName, string][];
  await jobService.saveStoredSettings(Object.fromEntries(entries.map(([name, value]) => [name, encrypt(name, value)])), log);
  for (const [name, value] of entries) saved?.set(name, value);
};

type TextSetting = "BREVO_API_KEY" | "EMAIL_FROM" | "EMAIL_FROM_NAME" | "TELEGRAM_BOT_TOKEN" | "TELEGRAM_CHAT_ID";
export const setting = (name: TextSetting): string | undefined => (savedSetting(name) ?? ENV[name]) || undefined;

export const proPrice = () => Number(savedSetting("PRO_PRICE_PHP") ?? ENV.PRO_PRICE_PHP);
