import jwt, { type JwtPayload } from "jsonwebtoken";
import {
    DefaultEventsMap,
    ExtendedError,
    Socket,
} from "socket.io";
import { cacheProvider } from "../cache/init";
import { env } from "../config/env";

export interface SocketUser {
    sub: string;
    email: string;
    userName: string;
    sessionId: string;
}

export interface SocketData {
    user: SocketUser;
}

type AuthenticatedSocket = Socket<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
>;

type SocketAuthNext = (error?: ExtendedError) => void;

function getAccessToken(cookieHeader: string | undefined): string | undefined {
    if (!cookieHeader) return undefined;

    const cookie = cookieHeader
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("access_token="));

    return cookie?.slice("access_token=".length) || undefined;
}

function isAccessTokenPayload(payload: string | JwtPayload): payload is JwtPayload & SocketUser & { tokenType: "access" } {
    return (
        typeof payload === "object" &&
        payload !== null &&
        typeof payload.sub === "string" &&
        typeof payload.email === "string" &&
        typeof payload.userName === "string" &&
        typeof payload.sessionId === "string" &&
        payload.tokenType === "access"
    );
}

export const socketAuth = (
    socket: AuthenticatedSocket,
    next: SocketAuthNext
): void => {
    void (async () => {
        const token = getAccessToken(socket.handshake.headers.cookie);

        if (!token) {
            next(new Error("Authentication required"));
            return;
        }

        let payload: string | JwtPayload;
        try {
            payload = jwt.verify(token, env.jwt.accessSecret);
        } catch {
            next(new Error("Invalid or expired access token"));
            return;
        }

        if (!isAccessTokenPayload(payload)) {
            next(new Error("Invalid access token"));
            return;
        }

        let session: string | null;
        try {
            session = await cacheProvider.get(`auth:session:${payload.sessionId}`);
        } catch {
            next(new Error("Authentication service unavailable"));
            return;
        }

        if (!session) {
            next(new Error("Session expired or revoked"));
            return;
        }

        socket.data.user = {
            sub: payload.sub,
            email: payload.email,
            userName: payload.userName,
            sessionId: payload.sessionId,
        };

        next();
    })();
};
