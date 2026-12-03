import { JwtPayload } from "jsonwebtoken";

export interface TUserPayload extends JwtPayload {
    sub: string;
    email: string;
    userName: string;
    sessionId: string;
    tokenType: "access" | "refresh";
    jti?: string;
}

