import { Router } from "express";
import { getPayment } from "../controllers/billing/getRequests.controller.js";
import { createProRequest } from "../controllers/billing/postRequests.controller.js";
import { identify } from "../middlewares/identity.middleware.js";

const router = Router();
router.use(identify);

router.get("/payment", getPayment);
router.post("/requests", createProRequest);

export default router;
