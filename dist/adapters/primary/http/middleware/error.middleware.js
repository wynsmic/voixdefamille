"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorMiddleware = void 0;
const errorMiddleware = (err, req, res, next) => {
    // 0. Log err
    console.error({
        component: "error-middleware",
        message: `Error: ${JSON.stringify(err)}`,
        data: req.body,
    });
    return next();
};
exports.errorMiddleware = errorMiddleware;
//# sourceMappingURL=error.middleware.js.map