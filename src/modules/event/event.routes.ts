import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { eventController } from "./event.controller.js";

const router = Router();


router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getEventById);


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