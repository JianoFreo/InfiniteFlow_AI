import { Router } from "express";
import { getOverview, getUsers, getVideos } from "../controllers/admin/getRequests.controller.js";
import { adminLogin } from "../controllers/admin/postRequests.controller.js";
import { getProRequests } from "../controllers/billing/getRequests.controller.js";
import { decideProRequest } from "../controllers/billing/postRequests.controller.js";
import { requireAdmin } from "../middlewares/admin.middleware.js";

const router = Router();
router.post("/login", adminLogin);

// Everything below is admin only.
router.use(requireAdmin);
router.get("/overview", getOverview);
router.get("/users", getUsers);
router.get("/videos", getVideos);
router.get("/pro-requests", getProRequests);
router.post("/pro-requests/:id/approve", decideProRequest("approve"));
router.post("/pro-requests/:id/reject", decideProRequest("reject"));

export default router;
