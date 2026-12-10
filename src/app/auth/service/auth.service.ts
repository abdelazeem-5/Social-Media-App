import { inject, injectable } from "tsyringe";
import jwt from "jsonwebtoken";
import { UserRepository } from "../../user/repository/user.repository";
import { RegisterDto, LoginDto, SendOtpDto, VerifyAccountDto, ForgetPasswordDto } from "../dto/dto";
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
const SESSION_EXPIRATION = toSeconds({ time: 7, unit: "days" });
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_ATTEMPTS_EXPIRATION = toSeconds({ time: 3, unit: "minutes" });

@injectable()
export class AuthService {
    private sendOtpKey: string = "auth:otp:";
    private sessionKey: string = "auth:session:";
    private loginAttemptsKey: string = "auth:login-attempts:";

    constructor(
        @inject(TOKENS.UserRepository)private readonly userRepository: UserRepository,
        @inject(TOKENS.MailjetProvider)private readonly mailProvider: INotificationProvider,
        @inject(TOKENS.FirebaseProvider)private readonly firebaseProvider: FirebaseProvider) {}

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

        await cacheProvider.set(`${this.sendOtpKey}VERIFY_ACCOUNT:${email}`, code, OTP_EXPIRATION);
        await this.mailProvider.send(email, "Social Media App - Verify Account", `<h1>Your verification code is ${code}</h1><p>This code expires in 3 minutes.</p>`);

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

        const cacheCode = await cacheProvider.get(`${this.sendOtpKey}VERIFY_ACCOUNT:${email}`);

        if (!cacheCode) throw new AppError("OTP expired", 400);
        if (cacheCode !== verifyAccountDto.otp) throw new AppError("Invalid OTP", 400);

        await this.userRepository.update({ email }, { isVerified: true });
        await cacheProvider.del(`${this.sendOtpKey}VERIFY_ACCOUNT:${email}`);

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

        if (!user || user.isDeleted || !user.password) {
            const attempts = Number(cachedAttempt ?? MAX_LOGIN_ATTEMPTS);
            const ttlRemaining = await cacheProvider.ttl(attemptsKey);
            const ttl = ttlRemaining > 0 ? ttlRemaining : LOGIN_ATTEMPTS_EXPIRATION;
            const remainingAttempts = Math.max(0, attempts - 1);

            await cacheProvider.set(attemptsKey, String(remainingAttempts), ttl);

            if (remainingAttempts === 0) {
                throw new AppError("Maximum login attempts reached", 429);
            }

            throw new AppError("Invalid email or password", 401);
        }

        if (!user.isVerified) {
            throw new AppError("Account is not verified", 403);
        }

        const isMatch = await comparePassword(loginDto.password, user.password);

        if (!isMatch) {
            const attempts = Number(cachedAttempt ?? MAX_LOGIN_ATTEMPTS);
            const ttlRemaining = await cacheProvider.ttl(attemptsKey);
            const ttl = ttlRemaining > 0 ? ttlRemaining : LOGIN_ATTEMPTS_EXPIRATION;
            const remainingAttempts = Math.max(0, attempts - 1);

            await cacheProvider.set(attemptsKey, String(remainingAttempts), ttl);

            if (remainingAttempts === 0) {
                throw new AppError("Maximum login attempts reached", 429);
            }

            throw new AppError("Invalid email or password", 401);
        }

        await cacheProvider.del(attemptsKey);

        if (loginDto.fcmToken && !user.FCMTokens?.includes(loginDto.fcmToken)) {
            await this.userRepository.update(
                { email },
                {
                    FCMTokens: [...(user.FCMTokens ?? []), loginDto.fcmToken]
                },
                { new: true }
            );
        }

        if (loginDto.fcmToken) {
            await this.firebaseProvider.send(
                loginDto.fcmToken,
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
    };

    // sendOtp = async (sendOtpDto: SendOtpDto) => {
    //     const email = sendOtpDto.email.trim().toLowerCase();
    //     const user = await this.userRepository.findByEmail(email);

    //     if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
    //     if (user.isVerified) throw new AppError("Account already verified", 409);

    //     const code = generateOTP();

    //     await cacheProvider.set(`${this.sendOtpKey}VERIFY_ACCOUNT:${email}`, code, OTP_EXPIRATION);
    //     await this.mailProvider.send(email, "Social Media App - New OTP", `<h1>Your new verification code is ${code}</h1><p>This code expires in 3 minutes.</p>`);

    //     return { message: "OTP sent successfully" };
    // };

    sendOtp = async (sendOtpDto: SendOtpDto) => {
        const email = sendOtpDto.email.trim().toLowerCase();
        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
        if (user.isVerified) throw new AppError("Account already verified", 409);

        const code = generateOTP();

        const html = `
            <div style="margin:0;padding:40px 15px;background-color:#f4f6fb;font-family:Arial,Helvetica,sans-serif;">
                <div style="max-width:480px;margin:0 auto;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.06);">

                    <!-- Header -->
                    <div style="background-color:#172554;padding:30px 20px;text-align:center;">
                        <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:bold;">Social Media App</h1>
                        <p style="margin:8px 0 0;color:#bfdbfe;font-size:11px;letter-spacing:2px;">ACCOUNT SECURITY</p>
                    </div>

                    <!-- Content -->
                    <div style="padding:35px 25px;text-align:center;">
                        <h2 style="margin:0 0 15px;color:#172554;font-size:23px;">Verify Your Account</h2>
                        <p style="margin:0 0 30px;color:#64748b;font-size:14px;line-height:1.7;">Welcome! Use the verification code below to complete your account registration.</p>

                        <!-- OTP Box -->
                        <div style="padding:25px 15px;background-color:#f1f5f9;border:1px solid #e2e8f0;border-radius:12px;">
                            <p style="margin:0 0 15px;color:#64748b;font-size:11px;font-weight:bold;letter-spacing:2px;">YOUR VERIFICATION CODE</p>
                            <h1 style="margin:0;color:#172554;font-size:36px;letter-spacing:10px;font-weight:bold;">${code}</h1>
                        </div>

                        <p style="margin:20px 0 0;color:#2563eb;font-size:13px;font-weight:bold;">This code expires in 3 minutes.</p>
                    </div>

                    <!-- Footer -->
                    <div style="padding:20px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                        <p style="margin:0;color:#94a3b8;font-size:11px;">&copy; 2026 Social Media App</p>
                    </div>

                </div>
            </div>
        `;

        await cacheProvider.set(`${this.sendOtpKey}VERIFY_ACCOUNT:${email}`, code, OTP_EXPIRATION);
        await this.mailProvider.send(email, "Social Media App - New OTP", html);

        return { message: "OTP sent successfully" };
    };

    forgetPassword = async (forgetPasswordDto: ForgetPasswordDto) => {
        const email = forgetPasswordDto.email.trim().toLowerCase();
        const user = await this.userRepository.findByEmail(email);

        if (!user || user.isDeleted) throw new AppError("User does not exist", 404);
        if (user.provider !== UserProvider.LOCAL) throw new AppError("Password reset is not available for this login provider", 400);

        const code = generateOTP();

        await cacheProvider.set(`${this.sendOtpKey}RESET_PASSWORD:${email}`, code, OTP_EXPIRATION);
        await this.mailProvider.send(email, "Social Media App - Reset Password", `<h1>Your password reset code is ${code}</h1><p>This code expires in 3 minutes.</p>`);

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
            if (user.isDeleted) throw new AppError("User is not authorized", 403);
            if (user.provider !== UserProvider.GOOGLE) {
                throw new AppError("An account with this email already exists using a different login method", 409);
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

        const hashedPassword = await hashPassword(newPassword);

        await this.userRepository.update({ email }, { password: hashedPassword });
        await cacheProvider.del(key);

        return { message: "Password reset successfully" };
    };

    logout = async (refreshToken?: string): Promise<void> => {
        if (!refreshToken) return;

        try {
            const payload = jwt.verify(refreshToken, env.jwt.refreshSecret);

            if (typeof payload !== "string" && typeof payload.sessionId === "string" && payload.tokenType === "refresh") {
                await cacheProvider.del(`${this.sessionKey}${payload.sessionId}`);
            }
        } catch {
            return;
        }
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
