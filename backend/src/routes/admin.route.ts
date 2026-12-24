import { Router } from "express";
import { getProRequests } from "../controllers/billing/getRequests.controller.js";
import { decideProRequest } from "../controllers/billing/postRequests.controller.js";
import { requireAdmin } from "../middlewares/admin.middleware.js";
import { identify } from "../middlewares/identity.middleware.js";

// Every route here is admin only.
const router = Router();
router.use(identify, requireAdmin);

router.get("/pro-requests", getProRequests);
router.post("/pro-requests/:id/approve", decideProRequest("approve"));
router.post("/pro-requests/:id/reject", decideProRequest("reject"));

export default router;
