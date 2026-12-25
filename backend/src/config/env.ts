import dotenv from "dotenv";

dotenv.config({ path: process.env.NODE_ENV === "test" ? ".env.test" : ".env", quiet: true });

const optional = (value: string | undefined) => (value && value.trim() ? value.trim() : undefined);

export const ENV = {
  PORT: Number(process.env.PORT ?? 5000),
  NODE_ENV: process.env.NODE_ENV ?? "development",
  // Signs login tokens (and hashes client IPs). MUST be set to a long random value in production.
  AUTH_SECRET: process.env.AUTH_SECRET ?? "dev-only-secret-change-me",
  JOB_SERVICE_URL: process.env.JOB_SERVICE_URL ?? "http://localhost:8081",
  MEDIA_SERVICE_URL: process.env.MEDIA_SERVICE_URL ?? "http://localhost:8082",
  // Shared with job-service. It sends this with every live update; anything without it is rejected.
  INTERNAL_KEY: process.env.INTERNAL_KEY ?? "dev-internal-key",
  CORS_ORIGIN: (process.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Which proxies may set X-Forwarded-For. The default trusts the Docker network (Caddy -> nginx -> BFF),
  // so req.ip is the visitor's real address. Guests are rate limited by it.
  TRUST_PROXY: process.env.TRUST_PROXY ?? "loopback, linklocal, uniquelocal",

  // Paying for Pro by GCash or Maya, approved by hand. Off until ADMIN_EMAIL is set and there is a QR image.
  /** The admin's login for /admin, and where alerts go. Not a Tweenly account: the admin is never in the database. */
  ADMIN_EMAIL: optional(process.env.ADMIN_EMAIL)?.toLowerCase(),
  /** At least 12 characters, or the admin login stays off. Changing it logs the admin out everywhere. */
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? "",
  /** Folder with gcash.png and/or maya.png (or .jpg, .jpeg, .webp). */
  PAYMENT_QR_DIR: optional(process.env.PAYMENT_QR_DIR) ?? "../infra/payment-qr",
  /** Optional: a message to the admin for every new video and payment. */
  TELEGRAM_BOT_TOKEN: optional(process.env.TELEGRAM_BOT_TOKEN),
  TELEGRAM_CHAT_ID: optional(process.env.TELEGRAM_CHAT_ID),
  /** Optional: the same alert by email to ADMIN_EMAIL, through Brevo. EMAIL_FROM must be a sender verified in Brevo. */
  BREVO_API_KEY: optional(process.env.BREVO_API_KEY),
  EMAIL_FROM: optional(process.env.EMAIL_FROM),
  EMAIL_FROM_NAME: optional(process.env.EMAIL_FROM_NAME) ?? "Tweenly",
  /** What 30 days of Pro cost, in pesos. This is the amount people are asked to send. */
  PRO_PRICE_PHP: Number(optional(process.env.PRO_PRICE_PHP) ?? 499),
  /** Public address of the site, used for the link in admin alerts. */
  APP_URL: (process.env.APP_URL ?? "http://localhost:8080").replace(/\/+$/, ""),
};

if (!(ENV.PRO_PRICE_PHP > 0)) throw new Error("PRO_PRICE_PHP must be a number above 0, e.g. 499");
