import express from "express";
import cors from "cors";
import authRouter from "./modules/auth/auth.routes";
import { errorHandler } from "./middleware/error.middleware";
import { eventRouter } from "./modules/event/event.routes";
import { bookingRouter } from './modules/booking/booking.routes';

const app = express()
app.use(cors({origin: "http://localhost:4000/"}));
app.use(express.json());
app.use(express.urlencoded({extended :true}));
app.use("/api/v1/auth/", authRouter);
app.use("/api/v1/events/", eventRouter);
app.use("/api/v1/bookings/", bookingRouter);



app.use(errorHandler);


export default app;