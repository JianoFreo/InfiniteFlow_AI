import type { PlanName } from "../../clients/jobService.client.js";
import { ENV } from "../../config/env.js";
import type { ServiceJob } from "../../controllers/job/dto/shared.dto.js";
import type { Identity } from "../../middlewares/identity.middleware.js";
import { adminEmail } from "./adminAccount.js";
import { sendTelegram } from "../billing/telegram.js";
import { videoAlertEmail } from "../email/emailTemplates.js";
import { sendEmail } from "../email/sendEmail.js";

const PLAN_LABEL: Record<PlanName, string> = { guest: "Guest", free: "Free", pro: "Pro" };

/**
 * Tells the admin somebody sent a video, on every plan and for guests too, by Telegram and by email.
 * Both are optional and independent, and neither ever throws or delays the upload.
 */
export const notifyVideo = async (job: ServiceJob, user: Identity["user"], plan: PlanName) => {
  const video = {
    // The name comes from the visitor: keep it on one line and short
    file: (job.fileName ?? "").replace(/\s+/g, " ").trim().slice(0, 100) || `Video #${job.id}`,
    from: user ? `${user.email} (${PLAN_LABEL[plan]})` : "Guest",
    details: [job.durationMs ? `${(job.durationMs / 1000).toFixed(1)} s` : null, `${job.factor}x`].filter(Boolean).join(", "),
    adminUrl: `${ENV.APP_URL}/admin?page=videos`,
  };
  const text = [`Tweenly: new video`, `File: ${video.file}`, `From: ${video.from}`, `Details: ${video.details}`, video.adminUrl].join("\n");
  await Promise.all([sendTelegram(text), sendEmail(videoAlertEmail(adminEmail() ?? "", video))]);
};
