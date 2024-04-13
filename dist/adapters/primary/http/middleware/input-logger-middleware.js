"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inputLoggerMiddleware = void 0;
const inputLoggerMiddleware = (req, res, next) => {
    console.log('################## NEW CALL ##################');
    console.log(req.url);
    req.body && console.log(req.body);
    return next();
};
exports.inputLoggerMiddleware = inputLoggerMiddleware;
//# sourceMappingURL=input-logger-middleware.js.map