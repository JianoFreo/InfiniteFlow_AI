import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ENV } from "../../config/env.js";
import type { PayMethod } from "../../clients/jobService.client.js";
import { adminEnabled } from "../admin/adminLogin.js";

/**
 * Pro is paid by hand: people scan the owner's GCash or Maya QR, send the reference number, and the admin
 * approves it on /admin after checking the money arrived. One approval gives PRO_DAYS days; nothing renews.
 */
export const PRO_DAYS = 30;
export const PRO_AMOUNT = Math.round(ENV.PRO_PRICE_PHP * 100); // centavos

const LABELS: Record<PayMethod, string> = { gcash: "GCash", maya: "Maya" };
const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

/** The QR image lives on the server (infra/payment-qr/gcash.png), never in git: it shows the owner's name or number. */
const qrFile = (method: PayMethod) =>
  Object.keys(IMAGE_TYPES)
    .map((extension) => path.resolve(ENV.PAYMENT_QR_DIR, `${method}.${extension}`))
    .find((file) => existsSync(file));

/** The methods that have a QR image. */
export const payMethods = () => (Object.keys(LABELS) as PayMethod[]).filter((method) => qrFile(method));

/** Off until there is a QR to pay and somebody who can approve. */
export const billingEnabled = () => adminEnabled() && payMethods().length > 0;

export const proPriceLabel = () => `₱${ENV.PRO_PRICE_PHP.toLocaleString("en-US")} / ${PRO_DAYS} days`;

export interface PayOption {
  id: PayMethod;
  label: string;
  /** A data: URL, so the image needs no public address of its own. */
  qr: string;
}

export const payOptions = (): PayOption[] =>
  payMethods().map((id) => {
    const file = qrFile(id)!;
    const type = IMAGE_TYPES[path.extname(file).slice(1)];
    return { id, label: LABELS[id], qr: `data:${type};base64,${readFileSync(file).toString("base64")}` };
  });

/** "1234 567 890123" -> "1234567890123". Null when it can't be a reference number. */
export const cleanReference = (value: unknown) => {
  if (typeof value !== "string") return null;
  const reference = value.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{6,32}$/.test(reference) ? reference : null;
};
