"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const body_parser_1 = __importDefault(require("body-parser"));
const express_1 = __importDefault(require("express"));
const routes_1 = require("./routes");
const error_middleware_1 = require("./middleware/error.middleware");
const input_logger_middleware_1 = require("./middleware/input-logger-middleware");
const app = (0, express_1.default)();
app.use(body_parser_1.default.urlencoded({ extended: true }));
app.use(express_1.default.json({ limit: "10mb" }));
app.use(input_logger_middleware_1.inputLoggerMiddleware);
(0, routes_1.registerRoutes)(app);
app.use(error_middleware_1.errorMiddleware);
exports.default = app;
//# sourceMappingURL=app.js.map