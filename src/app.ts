import express from "express";
import cors from "cors";
import authRouter from "./modules/auth/auth.routes";
import { errorHandler } from "./middleware/error.middleware";

const app = express()
app.use(cors({origin: "http://localhost:4000/"}));
app.use(express.json());
app.use(express.urlencoded({extended :true}));
app.use("/api/v1/auth/", authRouter);


app.use(errorHandler);


export default app;