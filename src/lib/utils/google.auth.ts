import { OAuth2Client, TokenPayload } from "google-auth-library";
import AppError from "../../lib/error/error";
import { env } from "../config/env";

const client = new OAuth2Client(env.google.webClientId);

export const verifyGoogleToken = async (idToken: string) => {
    try {
        const ticket = await client.verifyIdToken({idToken , audience: env.google.webClientId,});
        const payload = ticket.getPayload();

        if (!payload) {
            throw new AppError("Invalid Google token payload", 401);
        }

        return payload;
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }

        throw new AppError("Invalid Google token", 401);
    }
};