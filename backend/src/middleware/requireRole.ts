import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "../types.js";
import { sendError } from "../utils/http.js";

export function requireRole(role: UserRole) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.profile?.role !== role) {
      return sendError(res, 403, "FORBIDDEN", "You cannot open this area.");
    }

    next();
  };
}
