import { z } from "zod";
import { Gender } from "../../../lib/enum/enum";

export const registerSchema = z.object({
    userName: z.string().trim().min(2).max(20),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(6),
    gender: z.nativeEnum(Gender).optional(),
});

export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1),
    fcmToken: z.string().min(1).optional(),
});

export const sendOtpSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
});

export const verifyAccountSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
    otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
});

export const forgetPasswordSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
    otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
    newPassword: z.string().min(6),
});

export const googleLoginSchema = z.object({
    idToken: z.string().min(1),
});
