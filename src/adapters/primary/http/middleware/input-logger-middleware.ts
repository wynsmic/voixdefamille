import { Request, Response, NextFunction } from "express";

export const inputLoggerMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.log('################## NEW CALL ##################');
  console.log(req.url);
  //req.body && console.log(req.body);
  return next();
};
