import { Request, Response, NextFunction } from "express";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";
import { AuthService } from "../service/auth.service";
import { setCookies } from "../utils";

@injectable()
export class AuthController {
    constructor(
        @inject(TOKENS.AuthService)
        private readonly authService: AuthService
    ) {}

    register = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await this.authService.register(req.body);

            res.status(201).json({
                message: "User created successfully",
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    };

    login = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const challenge = await this.authService.login(req.body);

            res.status(200).json({
                message: "Login verification code sent",
                success: true,
                data: challenge,
            });
        } catch (error) {
            next(error);
        }
    };

    loginWithGoogle = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const challenge = await this.authService.loginWithGoogle(req.body.idToken);

            res.status(200).json({
                message: "Login verification code sent",
                success: true,
                data: challenge,
            });
        } catch (error) {
            next(error);
        }
    };

    verifyLoginOtp = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { user, accessToken, refreshToken } =
                await this.authService.verifyLoginOtp(req.body);

            setCookies(res, accessToken, refreshToken);

            res.status(200).json({
                message: "Login successful",
                success: true,
                data: user,
            });
        } catch (error) {
            next(error);
        }
    };

    sendOtp = async (req: Request, res: Response, next: NextFunction) => {
        try {
            await this.authService.sendOtp(req.body);

            res.status(200).json({
                message: "OTP sent successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };

    verifyAccount = async (req: Request, res: Response, next: NextFunction) => {
        try {
            await this.authService.verifyAccount(req.body);

            res.status(200).json({
                message: "Account verified successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };

    forgetPassword = async (req: Request, res: Response, next: NextFunction) => {
        try {
            await this.authService.forgetPassword(req.body);

            res.status(200).json({
                message: "Password reset instructions sent successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };

    resetPassword = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { email, otp, newPassword } = req.body;

            await this.authService.resetPassword(email, otp, newPassword);

            res.status(200).json({
                message: "Password reset successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };

    refreshToken = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const refreshToken = req.cookies?.refresh_token;

            if (!refreshToken) {
                res.status(401).json({
                    message: "Refresh token is required",
                    success: false,
                });
                return;
            }

            const tokens = await this.authService.refreshToken(refreshToken);

            setCookies(res, tokens.accessToken, tokens.refreshToken);

            res.status(200).json({
                message: "Token refreshed successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };


    logout = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const refreshToken = req.cookies?.refresh_token;
            const result = await this.authService.logout(refreshToken);

            res.clearCookie("access_token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/",
            });

            res.clearCookie("refresh_token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/api/auth",
            });

            if (result === "not-confirmed") {
                res.status(401).json({
                    message: "Logout could not be confirmed",
                    success: false,
                });
                return;
            }

            res.status(200).json({
                message: "Logged out successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };
}
