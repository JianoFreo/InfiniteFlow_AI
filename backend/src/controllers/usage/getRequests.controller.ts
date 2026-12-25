import type { Request, Response } from "express";
import { jobService } from "../../clients/jobService.client.js";
import type { ServiceUsage } from "../../clients/jobService.client.js";
import type { Identity } from "../../middlewares/identity.middleware.js";
import { billingEnabled, proPriceLabel } from "../../services/billing/proPlan.js";
import { clientKey } from "../../utils/clientKey.js";
import { forwardServiceError } from "../../utils/forwardServiceError.js";

export interface UsageView extends ServiceUsage {
  /** False when payments aren't set up or are switched off: the UI hides "Upgrade". */
  billingEnabled: boolean;
  /** Shown on the Pro plan card, e.g. "₱499 / 30 days". */
  proPriceLabel: string;
}

/** GET /api/usage: the caller's plan, today's allowance and what every plan offers. */
export const getUsage = async (req: Request, res: Response<UsageView | { message: string }>) => {
  const identity: Identity = res.locals.identity;
  try {
    const usage = await jobService.usage(identity.owner, clientKey(req));
    return res.status(200).json({ ...usage, billingEnabled: billingEnabled() && usage.paymentsOn, proPriceLabel: proPriceLabel() });
  } catch (err) {
    return forwardServiceError(err, res, "Could not load your usage");
  }
};
