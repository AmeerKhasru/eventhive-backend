import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware";
import { eventController } from "./event.controller";

const router = Router();

router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getEventById);


router.post(
  "/",
  authMiddleware.verifyAuth("organizer"),
  eventController.createEvent
);

export const eventRouter = router;