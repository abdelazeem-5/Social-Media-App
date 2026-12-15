import { RequestHandler } from "express";
import jwt from "jsonwebtoken";

import AppError from "../error/error";
import { env } from "../config/env";
import { cacheProvider } from "../cache/init";

export const COOKIE_AUTH_ALLOWED_ORIGINS = ["http://localhost:5500"] as const;
const cookieAuthAllowedOrigins = new Set<string>(COOKIE_AUTH_ALLOWED_ORIGINS);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isAllowedCookieOrigin(origin: string | undefined): boolean {
    return cookieAuthAllowedOrigins.has(origin ?? "");
}

export const cookieOriginGuard: RequestHandler = (req, _res, next) => {
    if (
        !SAFE_METHODS.has(req.method.toUpperCase()) &&
        !isAllowedCookieOrigin(req.get("origin"))
    ) {
        return next(new AppError("Origin is not allowed", 403));
    }

    next();
};

export const authGuard: RequestHandler = async (req, res, next) => {
    try {
        const authorization = req.headers.authorization;
        let token: string | undefined;
        let authenticatedWithCookie = false;

        if (authorization !== undefined) {
            const [scheme, bearerToken, extra] = authorization.trim().split(/\s+/);

            if (scheme !== "Bearer" || !bearerToken || extra) {
                throw new AppError("A valid Bearer token is required", 401);
            }

            token = bearerToken;
        } else {
            token = req.cookies?.access_token;
            authenticatedWithCookie = true;

            if (!token) {
                throw new AppError("Authentication is required", 401);
            }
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

        if (
            authenticatedWithCookie &&
            !SAFE_METHODS.has(req.method.toUpperCase()) &&
            !isAllowedCookieOrigin(req.get("origin"))
        ) {
            throw new AppError("Origin is not allowed", 403);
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
