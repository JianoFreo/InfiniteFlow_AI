import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
import type { ServiceProRequest } from "../../clients/jobService.client.js";
import type { Identity } from "../../middlewares/identity.middleware.js";
import { billingEnabled, payOptions, proPriceLabel } from "../../services/billing/proPlan.js";
import type { PayOption } from "../../services/billing/proPlan.js";
import { clientKey } from "../../utils/clientKey.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";

interface PaymentView {
  priceLabel: string;
  /** Empty when payments are switched off, so nobody sends money that can't be used. */
  methods: PayOption[];
  /** The account's last request, whatever its status. */
  latest: ServiceProRequest | null;
}

/** GET /api/billing/payment: how to pay, and what happened to the last request. Accounts only. */
export const getPayment = async (req: Request, res: Response<PaymentView | { message: string }>) => {
  const identity: Identity = res.locals.identity;
  if (!identity.user) return res.status(401).json({ message: "Create a free account first, then upgrade." });
  if (!billingEnabled()) return res.status(503).json({ message: "Payments are not set up on this server" });
  try {
    const [latest, usage] = await Promise.all([
      jobService.latestProRequest(identity.user.id),
      jobService.usage(identity.owner, clientKey(req)),
    ]);
    return res.status(200).json({ priceLabel: proPriceLabel(), methods: usage.paymentsOn ? payOptions() : [], latest });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the payment page");
  }
};

/** GET /api/admin/pro-requests: everything waiting, then recent decisions. */
export const getProRequests = async (_req: Request, res: Response<{ requests: ServiceProRequest[] } | { message: string }>) => {
  try {
    return res.status(200).json({ requests: await jobService.listProRequests() });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load the requests");
  }
};
