import bodyparser from "body-parser";
import express from "express";
import { registerRoutes } from "./routes/index";
import { errorMiddleware } from "./middleware/error.middleware";
import { inputLoggerMiddleware } from "./middleware/input-logger-middleware";

const app = express();
app.use(bodyparser.urlencoded({ extended: true }));
app.use(express.json({ limit: "10mb" }));

app.use(inputLoggerMiddleware);

registerRoutes(app);

app.use(errorMiddleware);

export default app;
