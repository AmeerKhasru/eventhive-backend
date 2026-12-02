import { Router } from "express";
import { authMiddleware } from "../../middleware/auth.middleware.js";
import { bookingController } from "./booking.controller.js";

const router = Router();

router.post(
  "/",
  authMiddleware.verifyAuth("attendee", "organizer"),
  bookingController.createBooking
);

router.get(
  "/",
  authMiddleware.verifyAuth("attendee", "organizer"),
  bookingController.getUserBookings
);

router.patch(
  "/:id/cancel",
  authMiddleware.verifyAuth("attendee", "organizer"),
  bookingController.cancelBooking
);

export const bookingRouter = router;