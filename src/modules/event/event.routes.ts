import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware";
import { eventController } from "./event.controller";

const router = Router();

// Public routes
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getEventById);

// Protected routes (organizer only)
router.post(
  "/",
  authMiddleware.verifyAuth("organizer"),
  eventController.createEvent
);

router.patch(
  "/:id",
  authMiddleware.verifyAuth("organizer"),
  eventController.updateEvent
);

router.delete(
  "/:id",
  authMiddleware.verifyAuth("organizer"),
  eventController.deleteEvent
);

export const eventRouter = router;