import { inject, injectable } from "tsyringe";
import jwt from "jsonwebtoken";
import { UserRepository } from "../../user/repository/user.repository";
import { RegisterDto, LoginDto, SendOtpDto, VerifyAccountDto, ForgetPasswordDto, VerifyLoginOtpDto } from "../dto/dto";
import { loginChallengeStateSchema } from "../dto/schema";
import { generateOTP } from "../../../lib/utils/otp";
import { hashPassword, comparePassword, generateAccessToken, generateRefreshToken, generateSessionId, generateTokenId } from "../utils";
import { cacheProvider } from "../../../lib/cache/init";
import { toSeconds } from "../../../pkg/utils/time";
import { INotificationProvider } from "../../../pkg/notification/notification.interface";
import AppError from "../../../lib/error/error";
import { verifyGoogleToken } from "../../../lib/utils/google.auth";
import { UserProvider } from "../../../lib/enum/enum";
import { env } from "../../../lib/config/env";
import { TOKENS } from "../../../lib/di/tokens";
import { FirebaseProvider } from "../../../pkg/notification/firebase";

const OTP_EXPIRATION = toSeconds({ time: 3, unit: "minutes" });
const LOGIN_CHALLENGE_EXPIRATION = toSeconds({ time: 5, unit: "minutes" });
const SESSION_EXPIRATION = toSeconds({ time: 7, unit: "days" });
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_ATTEMPTS_EXPIRATION = toSeconds({ time: 3, unit: "minutes" });
const MAX_LOGIN_CHALLENGE_ATTEMPTS = 5;

@injectable()
export class AuthService {
    private sendOtpKey: string = "auth:otp:";
    private sessionKey: string = "auth:session:";
    private loginAttemptsKey: string = "auth:login-attempts:";
    private loginChallengeKey: string = "auth:login-challenge:";

    constructor(
        @inject(TOKENS.UserRepository)private readonly userRepository: UserRepository,
        @inject(TOKENS.MailjetProvider)private readonly mailProvider: INotificationProvider,
        @inject(TOKENS.FirebaseProvider)private readonly firebaseProvider: FirebaseProvider) {}

    private sendVerificationOtp = async (
        email: string,
        key: string,
        code: string,
        subject: string,
        html: string
    ): Promise<void> => {
        try {
            await this.mailProvider.send(email, subject, html);
        } catch (error) {
            await cacheProvider.delIfValue(key, code);
            throw error;
        }
    };

    register = async (registerDto: RegisterDto) => {
        const email = registerDto.email.trim().toLowerCase();
        const userExist = await this.userRepository.findByEmail(email);

        if (userExist) throw new AppError("Email already exists", 409);

        registerDto.password = await hashPassword(registerDto.password);

        const createdUser = await this.userRepository.create({
            ...registerDto,
            email,
            provider: UserProvider.LOCAL,
            isVerified: false,
            isDeleted: false
        });

        const code = generateOTP();
        const key = `${this.sendOtpKey}VERIFY_ACCOUNT:${email}`;

        await cacheProvider.set(key, code, OTP_EXPIRATION);
        await this.sendVerificationOtp(
            email,
            key,
            code,
            "Social Media App - Verify Account",
            `<h1>Your verification code is ${code}</h1><p>This code expires in 3 minutes.</p>`
        );

        return {
            id: createdUser._id.toString(),
            userName: createdUser.userName,
            email: createdUser.email,
            isVerified: createdUser.isVerified
        };
    };

    verifyAccount = async (verifyAccountDto: VerifyAccountDto) => {
        const email = verifyAccountDto.email.trim().toLowerCase();
        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
        if (user.isVerified) throw new AppError("Account already verified", 409);

        const key = `${this.sendOtpKey}VERIFY_ACCOUNT:${email}`;
        const cacheCode = await cacheProvider.get(key);

        if (!cacheCode) throw new AppError("OTP expired", 400);
        if (cacheCode !== verifyAccountDto.otp) throw new AppError("Invalid OTP", 400);

        const consumed = await cacheProvider.delIfValue(key, verifyAccountDto.otp);
        if (!consumed) throw new AppError("OTP expired", 400);

        await this.userRepository.update({ email }, { isVerified: true });

        return { message: "Account verified successfully" };
    };
    
    login = async (loginDto: LoginDto) => {
        const email = loginDto.email.trim().toLowerCase();
        const attemptsKey = `${this.loginAttemptsKey}${email}`;
        const cachedAttempt = await cacheProvider.get(attemptsKey);

        if (cachedAttempt === "0") {
            throw new AppError("Maximum login attempts reached", 429);
        }

        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted || !user.password || !user.isVerified) {
            const remainingAttempts = await cacheProvider.decrementCounter(
                attemptsKey,
                MAX_LOGIN_ATTEMPTS,
                LOGIN_ATTEMPTS_EXPIRATION
            );

            if (remainingAttempts === 0) {
                throw new AppError("Maximum login attempts reached", 429);
            }

            throw new AppError("Invalid email or password", 401);
        }

        const isMatch = await comparePassword(loginDto.password, user.password);

        if (!isMatch) {
            const remainingAttempts = await cacheProvider.decrementCounter(
                attemptsKey,
                MAX_LOGIN_ATTEMPTS,
                LOGIN_ATTEMPTS_EXPIRATION
            );

            if (remainingAttempts === 0) {
                throw new AppError("Maximum login attempts reached", 429);
            }

            throw new AppError("Invalid email or password", 401);
        }

        await cacheProvider.del(attemptsKey);

        return this.createLoginChallenge({
            id: user._id.toString(),
            email: user.email
        }, loginDto.fcmToken);
    };

    private createLoginChallenge = async (
        user: { id: string; email: string },
        fcmToken?: string
    ) => {
        const challengeId = generateTokenId();
        const otp = generateOTP();
        const key = `${this.loginChallengeKey}${challengeId}`;
        const challenge = {
            userId: user.id,
            email: user.email,
            otp,
            attempts: 0,
            ...(fcmToken ? { fcmToken } : {})
        };

        await cacheProvider.set(key, JSON.stringify(challenge), LOGIN_CHALLENGE_EXPIRATION);

        try {
            await this.mailProvider.send(
                user.email,
                "Social Media App - Login Verification",
                `
                    <div style="margin:0;padding:40px 15px;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;">
                        <div style="max-width:420px;margin:0 auto;background-color:#ffffff;border-radius:16px;overflow:hidden;">
                            <div style="background-color:#1e2b5b;padding:30px 20px;text-align:center;">
                                <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:bold;">
                                    Social Media App
                                </h1>
                                <p style="margin:8px 0 0;color:#bfdbfe;font-size:11px;letter-spacing:2px;">
                                    ACCOUNT SECURITY
                                </p>
                            </div>

                            <div style="padding:35px 25px;text-align:center;">
                                <h2 style="margin:0 0 15px;color:#172554;font-size:20px;">
                                    Verify Your Login
                                </h2>
                                <p style="margin:0 0 30px;color:#64748b;font-size:13px;line-height:1.7;">
                                    Use the verification code below to securely complete your login.
                                </p>

                                <div style="padding:25px 15px;background-color:#f1f5f9;border:1px solid #e2e8f0;border-radius:12px;">
                                    <p style="margin:0 0 15px;color:#64748b;font-size:10px;font-weight:bold;letter-spacing:2px;">
                                        YOUR LOGIN VERIFICATION CODE
                                    </p>
                                    <h1 style="margin:0;color:#172554;font-size:32px;letter-spacing:10px;font-weight:bold;">
                                        ${otp}
                                    </h1>
                                </div>

                                <p style="margin:20px 0 0;color:#2563eb;font-size:12px;font-weight:bold;">
                                    This code expires in 5 minutes.
                                </p>
                            </div>

                            <div style="padding:20px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                                <p style="margin:0;color:#94a3b8;font-size:10px;">
                                    &copy; 2026 Social Media App
                                </p>
                            </div>
                        </div>
                    </div>
                `
            );
        } catch {
            await cacheProvider.del(key).catch(() => 0);
            throw new AppError("Unable to send login verification code", 503);
        }

        return { challengeId, expiresIn: LOGIN_CHALLENGE_EXPIRATION };
    };

    verifyLoginOtp = async (verifyDto: VerifyLoginOtpDto) => {
        const key = `${this.loginChallengeKey}${verifyDto.challengeId}`;
        let rawChallenge = await cacheProvider.get(key);

        while (rawChallenge) {
            let value: unknown;

            try {
                value = JSON.parse(rawChallenge);
            } catch {
                throw new AppError("Invalid or expired login challenge", 401);
            }

            const parsedChallenge = loginChallengeStateSchema.safeParse(value);
            if (!parsedChallenge.success) {
                throw new AppError("Invalid or expired login challenge", 401);
            }

            const challenge = parsedChallenge.data;
            const ttl = await cacheProvider.ttl(key);

            if (ttl <= 0) {
                throw new AppError("Invalid or expired login challenge", 401);
            }

            if (challenge.attempts >= MAX_LOGIN_CHALLENGE_ATTEMPTS) {
                await cacheProvider.del(key);
                throw new AppError("Maximum verification attempts reached", 429);
            }

            if (challenge.otp !== verifyDto.otp) {
                const attempts = challenge.attempts + 1;
                const updated = await cacheProvider.rotate(
                    key,
                    rawChallenge,
                    JSON.stringify({ ...challenge, attempts }),
                    ttl
                );

                if (updated) {
                    if (attempts >= MAX_LOGIN_CHALLENGE_ATTEMPTS) {
                        await cacheProvider.del(key);
                        throw new AppError("Maximum verification attempts reached", 429);
                    }

                    throw new AppError("Invalid verification code", 401);
                }
            } else {
                const consumed = await cacheProvider.rotate(
                    key,
                    rawChallenge,
                    "consumed",
                    ttl
                );

                if (consumed) {
                    const user = await this.userRepository.findByEmail(challenge.email);

                    if (
                        !user ||
                        user.isDeleted ||
                        !user.isVerified ||
                        user._id.toString() !== challenge.userId
                    ) {
                        throw new AppError("Unable to authenticate", 401);
                    }

                    if (challenge.fcmToken && !user.FCMTokens?.includes(challenge.fcmToken)) {
                        await this.userRepository.update(
                            { _id: user._id },
                            { FCMTokens: [...(user.FCMTokens ?? []), challenge.fcmToken] },
                            { new: true }
                        );
                    }

                    if (challenge.fcmToken) {
                        await this.firebaseProvider.send(
                            challenge.fcmToken,
                            "social-app",
                            "welcome back"
                        );
                    }

                    const tokens = await this.generateTokens({
                        id: user._id.toString(),
                        email: user.email,
                        userName: user.userName
                    });

                    return {
                        user: {
                            id: user._id.toString(),
                            userName: user.userName,
                            email: user.email,
                            provider: user.provider,
                            isVerified: user.isVerified
                        },
                        ...tokens
                    };
                }
            }

            const latestChallenge = await cacheProvider.get(key);
            if (!latestChallenge) {
                throw new AppError("Invalid or expired login challenge", 401);
            }
            if (latestChallenge === rawChallenge) {
                throw new AppError("Unable to verify login challenge", 409);
            }

            rawChallenge = latestChallenge;
        }

        throw new AppError("Invalid or expired login challenge", 401);
    };

    sendOtp = async (sendOtpDto: SendOtpDto) => {
        const email = sendOtpDto.email.trim().toLowerCase();
        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
        if (user.isVerified) throw new AppError("Account already verified", 409);

        const code = generateOTP();

        const html = `
            <div style="margin:0;padding:40px 15px;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;">
                <div style="max-width:420px;margin:0 auto;background-color:#ffffff;border-radius:16px;overflow:hidden;">

                    <div style="background-color:#1e2b5b;padding:30px 20px;text-align:center;">
                        <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:bold;">
                            Social Media App
                        </h1>
                        <p style="margin:8px 0 0;color:#bfdbfe;font-size:11px;letter-spacing:2px;">
                            ACCOUNT SECURITY
                        </p>
                    </div>

                    <div style="padding:35px 25px;text-align:center;">
                        <h2 style="margin:0 0 15px;color:#172554;font-size:20px;">
                            Verify Your Account
                        </h2>

                        <p style="margin:0 0 30px;color:#64748b;font-size:13px;line-height:1.7;">
                            Welcome! Use the verification code below to complete your account registration.
                        </p>

                        <div style="padding:25px 15px;background-color:#f1f5f9;border:1px solid #e2e8f0;border-radius:12px;">
                            <p style="margin:0 0 15px;color:#64748b;font-size:10px;font-weight:bold;letter-spacing:2px;">
                                YOUR VERIFICATION CODE
                            </p>

                            <h1 style="margin:0;color:#172554;font-size:32px;letter-spacing:10px;font-weight:bold;">
                                ${code}
                            </h1>
                        </div>

                        <p style="margin:20px 0 0;color:#2563eb;font-size:12px;font-weight:bold;">
                            This code expires in 3 minutes.
                        </p>
                    </div>

                    <div style="padding:20px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                        <p style="margin:0;color:#94a3b8;font-size:10px;">
                            &copy; 2026 Social Media App
                        </p>
                    </div>

                </div>
            </div>
        `;

        const key = `${this.sendOtpKey}VERIFY_ACCOUNT:${email}`;
        await cacheProvider.set(key, code, OTP_EXPIRATION);
        await this.sendVerificationOtp(email, key, code, "Social Media App - New OTP", html);

        return { message: "OTP sent successfully" };
    };

    forgetPassword = async (forgetPasswordDto: ForgetPasswordDto) => {
        const email = forgetPasswordDto.email.trim().toLowerCase();
        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
        if (user.provider !== UserProvider.LOCAL) throw new AppError("Password reset is not available for this login provider", 400);

        const code = generateOTP();
        const key = `${this.sendOtpKey}RESET_PASSWORD:${email}`;

        await cacheProvider.set(key, code, OTP_EXPIRATION);
        try {
            await this.mailProvider.send(
                email,
                "Social Media App - Reset Password",
                `<h1>Your password reset code is ${code}</h1><p>This code expires in 3 minutes.</p>`
            );
        } catch (error) {
            await cacheProvider.delIfValue(key, code);
            throw error;
        }

        return { message: "Password reset instructions sent successfully" };
    };

    loginWithGoogle = async (idToken: string) => {
        const payload = await verifyGoogleToken(idToken);

        if (!payload.email || payload.email_verified !== true) {
            throw new AppError("Google email is not verified", 401);
        }

        const email = payload.email.trim().toLowerCase();
        let user = await this.userRepository.findByEmail(email);

        if (user) {
            if (user.isDeleted) throw new AppError("Unable to authenticate", 401);
            if (user.provider !== UserProvider.GOOGLE) {
                throw new AppError("Unable to authenticate", 401);
            }
        } else {
            user = await this.userRepository.create({
                userName: payload.name || email.split("@")[0],
                email,
                provider: UserProvider.GOOGLE,
                isVerified: true,
                isDeleted: false
            });
        }

        return this.createLoginChallenge({
            id: user._id.toString(),
            email: user.email
        });
    };

    refreshToken = async (token: string): Promise<{ accessToken: string; refreshToken: string }> => {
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

        const user = await this.userRepository.findByEmail(payload.email);

        if (!user || user.isDeleted || !user.isVerified || user._id.toString() !== payload.sub) {
            throw new AppError("User is not authorized", 401);
        }

        const newJti = generateTokenId();

        const rotated = await cacheProvider.rotate(
            `${this.sessionKey}${payload.sessionId}`,
            payload.jti,
            newJti,
            SESSION_EXPIRATION
        );

        if (!rotated) throw new AppError("Refresh token has already been used or session has expired", 401);

        const tokenPayload = {
            sub: user._id.toString(),
            email: user.email,
            userName: user.userName,
            sessionId: payload.sessionId
        };

        const accessToken = generateAccessToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload, newJti);

        return { accessToken, refreshToken };
    };

    resetPassword = async (email: string, otp: string, newPassword: string) => {
        email = email.trim().toLowerCase();

        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
        if (user.provider !== UserProvider.LOCAL) throw new AppError("Password reset is not available for this login provider", 400);

        const key = `${this.sendOtpKey}RESET_PASSWORD:${email}`;
        const cacheCode = await cacheProvider.get(key);

        if (!cacheCode) throw new AppError("OTP expired", 400);
        if (cacheCode !== otp) throw new AppError("Invalid OTP", 400);

        const consumed = await cacheProvider.delIfValue(key, otp);
        if (!consumed) throw new AppError("OTP expired", 400);

        const hashedPassword = await hashPassword(newPassword);

        await this.userRepository.update({ email }, { password: hashedPassword });

        return { message: "Password reset successfully" };
    };

    logout = async (
        refreshToken?: string
    ): Promise<"revoked" | "already-revoked" | "not-confirmed"> => {
        if (!refreshToken) return "not-confirmed";

        let payload: string | jwt.JwtPayload;
        try {
            payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
        } catch {
            return "not-confirmed";
        }

        if (
            typeof payload === "string" ||
            typeof payload.sub !== "string" ||
            typeof payload.email !== "string" ||
            typeof payload.userName !== "string" ||
            typeof payload.sessionId !== "string" ||
            !payload.sessionId ||
            typeof payload.jti !== "string" ||
            !payload.jti ||
            payload.tokenType !== "refresh"
        ) {
            return "not-confirmed";
        }

        const sessionKey = `${this.sessionKey}${payload.sessionId}`;
        const currentJti = await cacheProvider.get(sessionKey);

        if (currentJti === null) return "already-revoked";
        if (currentJti !== payload.jti) return "not-confirmed";

        const revoked = await cacheProvider.delIfValue(sessionKey, payload.jti);
        if (revoked) return "revoked";

        // The session may have been revoked concurrently, or its token rotated.
        // Re-read to distinguish an already-absent session from a stale token.
        const currentJtiAfterRace = await cacheProvider.get(sessionKey);
        return currentJtiAfterRace === null ? "already-revoked" : "not-confirmed";
    };

    private generateTokens = async (user: {id: string;email: string;userName: string;}) => {
        const sessionId = generateSessionId();
        const jti = generateTokenId();

        const payload = {sub: user.id, email: user.email, userName: user.userName, sessionId,
        };
        const accessToken = generateAccessToken(payload);
        const refreshToken = generateRefreshToken(payload, jti);

        await cacheProvider.set(`${this.sessionKey}${sessionId}`, jti, SESSION_EXPIRATION);

        return {accessToken, refreshToken,};
    };
}
