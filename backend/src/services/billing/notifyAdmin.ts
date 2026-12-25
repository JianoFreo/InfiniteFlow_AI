import { ENV } from "../../config/env.js";
import type { ServiceProRequest } from "../../clients/jobService.client.js";
import { adminEmail } from "../admin/adminAccount.js";
import { paymentAlertEmail } from "../email/emailTemplates.js";
import { sendEmail } from "../email/sendEmail.js";
import { sendTelegram } from "./telegram.js";

/**
 * Tells the admin somebody sent a payment, by Telegram and by email. Both are optional and independent,
 * and never in the way: the request is on /admin even if they fail.
 */
export const notifyAdmin = async (request: ServiceProRequest) => {
  const payment = {
    amount: `₱${(request.amount / 100).toLocaleString("en-US")}`,
    method: request.method === "gcash" ? "GCash" : "Maya",
    reference: request.reference,
    account: request.email ?? `#${request.userId}`,
    adminUrl: `${ENV.APP_URL}/admin`,
  };
  const text = [
    `Tweenly Pro: ${payment.amount} by ${payment.method}`,
    `Reference: ${payment.reference}`,
    `Account: ${payment.account}`,
    `Check your app, then approve: ${payment.adminUrl}`,
  ].join("\n");
  await Promise.all([sendTelegram(text), sendEmail(paymentAlertEmail(adminEmail() ?? "", payment))]);
};
