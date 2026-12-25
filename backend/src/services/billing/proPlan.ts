import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ENV } from "../../config/env.js";
import type { PayMethod } from "../../clients/jobService.client.js";
import { adminEnabled } from "../admin/adminAccount.js";
import { proPrice, savedSetting } from "../admin/siteSettings.js";

/**
 * Pro is paid by hand: people scan the owner's GCash or Maya QR, send the reference number, and the admin
 * approves it on /admin after checking the money arrived. One approval gives PRO_DAYS days; nothing renews.
 */
export const PRO_DAYS = 30;
/** In centavos. */
export const proAmount = () => Math.round(proPrice() * 100);

export const METHOD_LABELS: Record<PayMethod, string> = { gcash: "GCash", maya: "Maya" };
const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

/** The QR comes from /admin, or else from the server (infra/payment-qr/gcash.png). Never from git: it shows the owner's name or number. */
export const QR_SETTING = { gcash: "qrGcash", maya: "qrMaya" } as const;
const MAX_QR_LENGTH = 900_000;

/** A data: URL whose content really is the image type it says. */
export const isQrImage = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > MAX_QR_LENGTH) return false;
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const head = Buffer.from(match[2]!.slice(0, 32), "base64").toString("latin1");
  if (match[1] === "png") return head.startsWith("\x89PNG");
  if (match[1] === "jpeg") return head.startsWith("\xff\xd8\xff");
  return head.startsWith("RIFF") && head.slice(8, 12) === "WEBP";
};

const qrFile = (method: PayMethod) =>
  Object.keys(IMAGE_TYPES)
    .map((extension) => path.resolve(ENV.PAYMENT_QR_DIR, `${method}.${extension}`))
    .find((file) => existsSync(file));

/** A data: URL, so the image needs no public address of its own. Null when the method isn't offered. */
export const qrImage = (method: PayMethod): string | null => {
  const saved = savedSetting(QR_SETTING[method]);
  if (saved != null) return saved || null;
  const file = qrFile(method);
  if (!file) return null;
  return `data:${IMAGE_TYPES[path.extname(file).slice(1)]};base64,${readFileSync(file).toString("base64")}`;
};

/** The methods that have a QR image. */
export const payMethods = () =>
  (Object.keys(METHOD_LABELS) as PayMethod[]).filter((method) => {
    const saved = savedSetting(QR_SETTING[method]);
    return saved != null ? saved !== "" : qrFile(method) != null;
  });

/** Off until there is a QR to pay and somebody who can approve. */
export const billingEnabled = () => adminEnabled() && payMethods().length > 0;

export const proPriceLabel = () => `₱${proPrice().toLocaleString("en-US")} / ${PRO_DAYS} days`;

export interface PayOption {
  id: PayMethod;
  label: string;
  qr: string;
}

export const payOptions = (): PayOption[] =>
  payMethods().map((id) => ({ id, label: METHOD_LABELS[id], qr: qrImage(id) ?? "" }));

/** "1234 567 890123" -> "1234567890123". Null when it can't be a reference number. */
export const cleanReference = (value: unknown) => {
  if (typeof value !== "string") return null;
  const reference = value.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{6,32}$/.test(reference) ? reference : null;
};
