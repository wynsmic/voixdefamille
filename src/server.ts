import app from "./adapters/primary/http/app";
import * as dotenv from "dotenv";
import { Logger } from "./infrastructure/logger";
import { MongoDBClient } from "./infrastructure/persistance/mongodb/client";
const logger = new Logger();

const configPath = `./config/.env.${process.env.NODE_ENV}`;
dotenv.config({ path: configPath });

MongoDBClient.getInstance().connect()

const httpPort = process.env.APP_PORT;
app.listen(httpPort, () => {
  logger.info({
    component: "server",
    message: `Server running on port:${httpPort}`,
  });
});
