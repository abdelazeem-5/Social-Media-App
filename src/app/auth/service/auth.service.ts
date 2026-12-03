import jwt from "jsonwebtoken";

import {
    RegisterDto,
    LoginDto,
    SendOtpDto,
    VerifyAccountDto,
    ForgetPasswordDto,
} from "../dto/dto";

import userRepository from "../../user/repository/user.repository";

import AppError from "../../../lib/error/error";
import { UserProvider } from "../../../lib/enum/enum";
import { generateOTP } from "../../../lib/utils/otp";
import { cacheProvider } from "../../../lib/cache/init";
import { mailjetProvider } from "../../../lib/email/init";
import { verifyGoogleToken } from "../../../lib/utils/google.auth";
import { env } from "../../../lib/config/env";

import {
    hashPassword,
    comparePassword,
    generateAccessToken,
    generateRefreshToken,
    generateSessionId,
    generateTokenId,
} from "../utils";

const OTP_EXPIRATION = 180;
const SESSION_EXPIRATION = 7 * 24 * 60 * 60;

export class AuthService {

    private async createAndSendOtp(
        email: string,
        purpose: "VERIFY_ACCOUNT" | "RESET_PASSWORD"
    ) {
        const otp = generateOTP();
        const key = `auth:otp:${purpose}:${email}`;

        await cacheProvider.set(key, otp, OTP_EXPIRATION);

        const isVerify = purpose === "VERIFY_ACCOUNT";

        const title = isVerify
            ? "Verify Your Account"
            : "Reset Your Password";

        const description = isVerify
            ? "Welcome! Use the verification code below to complete your account registration."
            : "We received a request to reset your password. Use the code below to continue.";

        const subject = isVerify
            ? "Social Media App - Verify Account"
            : "Social Media App - Reset Password";

        const html = `
            <div style="
                margin: 0;
                padding: 40px 15px;
                background-color: #f4f6fb;
                font-family: Arial, Helvetica, sans-serif;
            ">
                <div style="
                    max-width: 480px;
                    margin: 0 auto;
                    background-color: #ffffff;
                    border-radius: 16px;
                    overflow: hidden;
                    box-shadow: 0 4px 20px rgba(0,0,0,0.06);
                ">

                    <!-- Header -->
                    <div style="
                        background-color: #172554;
                        padding: 30px 20px;
                        text-align: center;
                    ">
                        <h1 style="
                            margin: 0;
                            color: #ffffff;
                            font-size: 24px;
                            font-weight: bold;
                        ">
                            Social Media App
                        </h1>

                        <p style="
                            margin: 8px 0 0;
                            color: #bfdbfe;
                            font-size: 11px;
                            letter-spacing: 2px;
                        ">
                            ACCOUNT SECURITY
                        </p>
                    </div>

                    <!-- Content -->
                    <div style="
                        padding: 35px 25px;
                        text-align: center;
                    ">
                        <h2 style="
                            margin: 0 0 15px;
                            color: #172554;
                            font-size: 23px;
                        ">
                            ${title}
                        </h2>

                        <p style="
                            margin: 0 0 30px;
                            color: #64748b;
                            font-size: 14px;
                            line-height: 1.7;
                        ">
                            ${description}
                        </p>

                        <!-- OTP Box -->
                        <div style="
                            padding: 25px 15px;
                            background-color: #f1f5f9;
                            border: 1px solid #e2e8f0;
                            border-radius: 12px;
                        ">
                            <p style="
                                margin: 0 0 15px;
                                color: #64748b;
                                font-size: 11px;
                                font-weight: bold;
                                letter-spacing: 2px;
                            ">
                                YOUR VERIFICATION CODE
                            </p>

                            <h1 style="
                                margin: 0;
                                color: #172554;
                                font-size: 36px;
                                letter-spacing: 10px;
                                font-weight: bold;
                            ">
                                ${otp}
                            </h1>
                        </div>

                        <p style="
                            margin: 20px 0 0;
                            color: #2563eb;
                            font-size: 13px;
                            font-weight: bold;
                        ">
                            This code expires in 3 minutes.
                        </p>

                    </div>

                    <!-- Footer -->
                    <div style="
                        padding: 20px;
                        background-color: #f8fafc;
                        border-top: 1px solid #e2e8f0;
                        text-align: center;
                    ">
                        <p style="
                            margin: 0;
                            color: #94a3b8;
                            font-size: 11px;
                        ">
                            &copy; 2026 Social Media App
                        </p>
                    </div>

                </div>
            </div>
        `;

        try {
            await mailjetProvider.send(email, subject, html);
        } catch (error) {
            await cacheProvider.del(key).catch(() => undefined);
            throw error;
        }
    }


    private async generateTokens(user: {
        id: string;
        email: string;
        userName: string;
    }) {
        const sessionId = generateSessionId();
        const jti = generateTokenId();

        const payload = {
            sub: user.id,
            email: user.email,
            userName: user.userName,
            sessionId,
        };

        const accessToken = generateAccessToken(payload);
        const refreshToken = generateRefreshToken(payload, jti);

        await cacheProvider.set(
            `auth:session:${sessionId}`,
            jti,
            SESSION_EXPIRATION
        );

        return {
            accessToken,
            refreshToken,
        };
    }

    async register(registerDto: RegisterDto) {
        const email = registerDto.email.trim().toLowerCase();

        const existingUser = await userRepository.findByEmail(email);

        if (existingUser) {
            throw new AppError("Email already exists", 409);
        }

        const hashedPassword = await hashPassword(registerDto.password);

        const createdUser = await userRepository.create({
            ...registerDto,
            email,
            password: hashedPassword,
            provider: UserProvider.LOCAL,
            isVerified: false,
            isDeleted: false,
        });

        await this.createAndSendOtp(email, "VERIFY_ACCOUNT");

        return {
            id: createdUser._id.toString(),
            userName: createdUser.userName,
            email: createdUser.email,
            isVerified: createdUser.isVerified,
        };
    }

    async verifyAccount(verifyAccountDto: VerifyAccountDto) {
        const email = verifyAccountDto.email.trim().toLowerCase();

        const user = await userRepository.findByEmail(email);

        if (!user || user.isDeleted) {
            throw new AppError("User does not exist", 404);
        }

        if (user.isVerified) {
            throw new AppError("Account already verified", 409);
        }

        const key = `auth:otp:VERIFY_ACCOUNT:${email}`;
        const storedOtp = await cacheProvider.get(key);

        if (!storedOtp) {
            throw new AppError("OTP expired", 400);
        }

        if (storedOtp !== verifyAccountDto.otp) {
            throw new AppError("Invalid OTP", 400);
        }

        await userRepository.update(
            { email },
            { isVerified: true }
        );

        await cacheProvider.del(key);

        return {
            message: "Account verified successfully",
        };
    }

    async login(loginDto: LoginDto) {
        const email = loginDto.email.trim().toLowerCase();

        const user = await userRepository.findByEmail(email);

        if (!user || user.isDeleted || !user.password) {
            throw new AppError("Invalid email or password", 401);
        }

        if (!user.isVerified) {
            throw new AppError("Account is not verified", 403);
        }

        const isMatch = await comparePassword(
            loginDto.password,
            user.password
        );

        if (!isMatch) {
            throw new AppError("Invalid email or password", 401);
        }

        const tokens = await this.generateTokens({
            id: user._id.toString(),
            email: user.email,
            userName: user.userName,
        });

        return {
            user: {
                id: user._id.toString(),
                userName: user.userName,
                email: user.email,
                provider: user.provider,
                isVerified: user.isVerified,
            },
            ...tokens,
        };
    }

    async sendOtp(sendOtpDto: SendOtpDto) {
        const email = sendOtpDto.email.trim().toLowerCase();

        const user = await userRepository.findByEmail(email);

        if (!user || user.isDeleted) {
            throw new AppError("User does not exist", 404);
        }

        if (user.isVerified) {
            throw new AppError("Account already verified", 409);
        }

        await this.createAndSendOtp(email, "VERIFY_ACCOUNT");

        return {
            message: "OTP sent successfully",
        };
    }

    async forgetPassword(forgetPasswordDto: ForgetPasswordDto) {
        const email = forgetPasswordDto.email.trim().toLowerCase();

        const user = await userRepository.findByEmail(email);

        if (!user || user.isDeleted) {
            throw new AppError("User does not exist", 404);
        }

        if (user.provider !== UserProvider.LOCAL) {
            throw new AppError(
                "Password reset is not available for this login provider",
                400
            );
        }

        await this.createAndSendOtp(email, "RESET_PASSWORD");

        return {
            message: "Password reset instructions sent successfully",
        };
    }

    async loginWithGoogle(idToken: string) {
        const payload = await verifyGoogleToken(idToken);

        if (!payload.email || payload.email_verified !== true) {
            throw new AppError("Google email is not verified", 401);
        }

        const email = payload.email.trim().toLowerCase();

        let user = await userRepository.findByEmail(email);

        if (!user) {
            user = await userRepository.create({
                userName: payload.name || email.split("@")[0],
                email,
                provider: UserProvider.GOOGLE,
                isVerified: true,
                isDeleted: false,
            });
        } else {
            if (user.isDeleted) {
                throw new AppError("User is not authorized", 403);
            }

            if (user.provider !== UserProvider.GOOGLE) {
                throw new AppError(
                    "An account with this email already exists using a different login method",
                    409
                );
            }
        }

        const tokens = await this.generateTokens({
            id: user._id.toString(),
            email: user.email,
            userName: user.userName,
        });

        return {
            user: {
                id: user._id.toString(),
                userName: user.userName,
                email: user.email,
                provider: user.provider,
                isVerified: user.isVerified,
            },
            ...tokens,
        };
    }

    async refreshToken(token: string) {
        let payload: string | jwt.JwtPayload;

        try {
            payload = jwt.verify(token, env.jwt.refreshSecret);
        } catch {
            throw new AppError("Invalid or expired refresh token", 401);
        }

        if (
            typeof payload === "string" ||
            typeof payload.sub !== "string" ||
            typeof payload.email !== "string" ||
            typeof payload.userName !== "string" ||
            typeof payload.sessionId !== "string" ||
            typeof payload.jti !== "string" ||
            payload.tokenType !== "refresh"
        ) {
            throw new AppError("Invalid refresh token payload", 401);
        }

        const user = await userRepository.findByEmail(payload.email);

        if (
            !user ||
            user.isDeleted ||
            !user.isVerified ||
            user._id.toString() !== payload.sub
        ) {
            throw new AppError("User is not authorized", 401);
        }

        const newJti = generateTokenId();

        const sessionKey = `auth:session:${payload.sessionId}`;

        const tokenPayload = {
            sub: user._id.toString(),
            email: user.email,
            userName: user.userName,
            sessionId: payload.sessionId,
        };

        const accessToken = generateAccessToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload, newJti);

        const rotated = await cacheProvider.rotate(
            sessionKey,
            payload.jti,
            newJti,
            SESSION_EXPIRATION
        );

        if (!rotated) {
            throw new AppError(
                "Refresh token has already been used or session has expired",
                401
            );
        }

        return {
            accessToken,
            refreshToken,
        };
    }

    async resetPassword(
        email: string,
        otp: string,
        newPassword: string
    ) {
        email = email.trim().toLowerCase();

        const user = await userRepository.findByEmail(email);

        if (!user || user.isDeleted) {
            throw new AppError("User does not exist", 404);
        }

        if (user.provider !== UserProvider.LOCAL) {
            throw new AppError(
                "Password reset is not available for this login provider",
                400
            );
        }

        const key = `auth:otp:RESET_PASSWORD:${email}`;
        const storedOtp = await cacheProvider.get(key);

        if (!storedOtp) {
            throw new AppError("OTP expired", 400);
        }

        if (storedOtp !== otp) {
            throw new AppError("Invalid OTP", 400);
        }

        const hashedPassword = await hashPassword(newPassword);

        await userRepository.update(
            { email },
            { password: hashedPassword }
        );

        await cacheProvider.del(key);

        return {
            message: "Password reset successfully",
        };
    }

    async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;

    try {
        const payload = jwt.verify(
            refreshToken,
            env.jwt.refreshSecret
        );

        if (
            typeof payload !== "string" &&
            typeof payload.sessionId === "string" &&
            payload.tokenType === "refresh"
        ) {
            await cacheProvider.del(
                `auth:session:${payload.sessionId}`
            );
        }
    } catch {
    }
}
}

export default new AuthService();
