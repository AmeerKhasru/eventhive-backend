import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

interface IAuthUser {
  id: number;
  role: "attendee" | "organizer";
}
const createAuthError = (statusCode : number, message : string)=>{
    const error = new Error(message) as Error & {statusCode : number} ;
    error.statusCode = statusCode;
    return error;
}
const verifyAuth = (...allowedRoles: Array<"attendee" | "organizer">) => {
  return async (req : Request ,res : Response , next: NextFunction)=>{
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.trim()) {
        throw createAuthError(401, "Missing or invalid token");
    }
    const token = authHeader.startsWith("Bearer ")? authHeader.slice(7).trim(): authHeader.trim();
    if(!token){
        throw createAuthError(401, "Missing or Invalid token");
    }

    const secret = process.env.JWT_SECRET as string;
    const decoded = jwt.verify(token, secret) as IAuthUser;

    req.user = {
      id: decoded.id,
      role: decoded.role,
    };

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
        throw createAuthError(403, "Forbidden access");
      };

    next();
    } catch (error) {
        if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError
    ) {
      next(createAuthError(401, "Missing or invalid token"));
      return;
    }

    next(error);
    }
}

}
export const authMiddleware = {
verifyAuth,
}