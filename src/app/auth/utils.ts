import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import type { Response } from "express";

import { env } from "../../lib/config/env";
import { toMs } from "../../pkg/utils/time";
import type { TUserPayload } from "../../lib/interface/userPayload.interface";

type TokenPayload = Pick<TUserPayload , "sub" | "email" | "userName" | "sessionId">;

export async function hashPassword(password: string) {
    return bcrypt.hash(password, 12);
}

export async function comparePassword(password: string, hashedPassword: string) {
    return bcrypt.compare(password, hashedPassword);
}

export function generateSessionId(): string {
    return crypto.randomUUID();
}

export function generateTokenId(): string {
    return crypto.randomUUID();
}

export function generateAccessToken(payload: TokenPayload): string {
    return jwt.sign(
        {
            ...payload,
            tokenType: "access"
        },
        env.jwt.accessSecret,
        { expiresIn: "1h" }
    );
}

export function generateRefreshToken(
    payload: TokenPayload,
    jti: string
): string {
    return jwt.sign(
        {
            ...payload,
            tokenType: "refresh",
            jti
        },
        env.jwt.refreshSecret,
        { expiresIn: "7d" }
    );
}

export function setCookies(
    res: Response,
    accessToken: string,
    refreshToken: string
) {
    res.cookie("access_token", accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: toMs({ time: 1, unit: "hours" }),
        path: "/"
    });

    res.cookie("refresh_token", refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: toMs({ time: 7, unit: "days" }),
        path: "/api/auth/refresh-token"
    });
}
