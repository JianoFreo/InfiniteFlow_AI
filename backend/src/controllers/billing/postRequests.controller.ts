import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
import type { ServiceProRequest } from "../../clients/jobService.client.js";
import type { Identity } from "../../middlewares/identity.middleware.js";
import { billingEnabled, cleanReference, payMethods, proAmount, PRO_DAYS } from "../../services/billing/proPlan.js";
import { notifyAdmin } from "../../services/billing/notifyAdmin.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";

type RequestResponse = { request: ServiceProRequest } | { message: string };

/** POST /api/billing/requests { method, reference }: "I paid, please check". Accounts only. */
export const createProRequest = async (req: Request, res: Response<RequestResponse>) => {
  const identity: Identity = res.locals.identity;
  if (!identity.user) return res.status(401).json({ message: "Create a free account first, then upgrade." });
  if (!billingEnabled()) return res.status(503).json({ message: "Payments are not set up on this server" });

  const body = (req.body ?? {}) as { method?: unknown; reference?: unknown };
  const method = payMethods().find((id) => id === body.method);
  if (!method) return res.status(400).json({ message: "Pick how you paid." });
  const reference = cleanReference(body.reference);
  if (!reference) return res.status(400).json({ message: "That doesn't look like a reference number. Copy it from your receipt." });

  try {
    const request = await jobService.createProRequest({
      userId: identity.user.id,
      method,
      reference,
      amount: proAmount(),
      days: PRO_DAYS,
    });
    void notifyAdmin(request);
    return res.status(201).json({ request });
  } catch (err) {
    return forwardServiceError(err, res, "Could not send your payment");
  }
};

/** POST /api/admin/pro-requests/:id/approve and /reject. Repeating one changes nothing. */
export const decideProRequest =
  (decision: "approve" | "reject") => async (req: Request<{ id: string }>, res: Response<RequestResponse>) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: "Invalid request id" });
    try {
      return res.status(200).json({ request: await jobService.decideProRequest(id, decision) });
    } catch (err) {
      return forwardServiceError(err, res, `Could not ${decision} this request`);
    }
  };
