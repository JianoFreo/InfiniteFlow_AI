import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { ENV } from "../../config/env.js";
import { savedSetting, saveSettings } from "./siteSettings.js";

export const MIN_PASSWORD = 12;

/** envMark: which .env login it replaced. Changing the login in infra/.env makes that one count again: the way back in. */
interface SavedLogin {
  email: string;
  salt: string;
  hash: string;
  envMark: string;
}

const envMark = () => createHmac("sha256", ENV.AUTH_SECRET).update(`env-login:${ENV.ADMIN_EMAIL}:${ENV.ADMIN_PASSWORD}`).digest("hex");
const hashOf = (password: string, salt: string) => scryptSync(password.normalize("NFKC"), salt, 32).toString("hex");
const same = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

const savedLogin = (): SavedLogin | null => {
  const text = savedSetting("adminLogin");
  if (!text) return null;
  const login = JSON.parse(text) as SavedLogin;
  return login.envMark === envMark() ? login : null;
};

/** Where alerts go, and half of the login. */
export const adminEmail = () => savedLogin()?.email ?? ENV.ADMIN_EMAIL;

/** The admin login works only when there is an email and a password that is not a short one. */
export const adminEnabled = () => savedLogin() != null || (Boolean(ENV.ADMIN_EMAIL) && ENV.ADMIN_PASSWORD.length >= MIN_PASSWORD);

export const isAdminPassword = (password: string) => {
  const login = savedLogin();
  return adminEnabled() && (login ? same(hashOf(password, login.salt), login.hash) : same(password, ENV.ADMIN_PASSWORD));
};

/** Part of the key of admin tokens, so every change of the login ends every admin session. */
export const adminSessionSeed = () => {
  const login = savedLogin();
  return login ? `saved:${login.email}:${login.hash}` : `${ENV.ADMIN_EMAIL}:${ENV.ADMIN_PASSWORD}`;
};

export const saveAdminLogin = (email: string, password: string) => {
  const salt = randomBytes(16).toString("hex");
  const login: SavedLogin = { email, salt, hash: hashOf(password, salt), envMark: envMark() };
  return saveSettings({ adminLogin: JSON.stringify(login) }, "Changed the admin login");
};
