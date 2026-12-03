import { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import AppError from "../error/error";
import { env } from "../config/env";
import { cacheProvider } from "../cache/init";

export const authGuard: RequestHandler = async (req, res, next) => {
    try {
        const authorization = req.headers.authorization;

        const [scheme, token, extra] =
            authorization?.trim().split(/\s+/) ?? [];

        if (scheme !== "Bearer" || !token || extra) {
            throw new AppError("A valid Bearer token is required", 401);
        }

        const decoded = jwt.verify(token, env.jwt.accessSecret);

        if (
            typeof decoded === "string" ||
            typeof decoded.sub !== "string" ||
            typeof decoded.email !== "string" ||
            typeof decoded.userName !== "string" ||
            typeof decoded.sessionId !== "string" ||
            decoded.tokenType !== "access"
        ) {
            throw new AppError("Invalid access token", 401);
        }

        const sessionKey = `auth:session:${decoded.sessionId}`;

        const session = await cacheProvider.get(sessionKey);

        if (!session) {
            throw new AppError("Session expired or revoked", 401);
        }

        req.user = {
            sub: decoded.sub,
            email: decoded.email,
            userName: decoded.userName,
        };

        next();
    } catch (error) {
        next(error);
    }
};
