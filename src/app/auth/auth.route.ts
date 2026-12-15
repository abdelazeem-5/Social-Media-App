import { Router } from "express";
import { container } from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import { AuthController } from "./controller/auth.controller";
import { validate } from "../../lib/validation/validate.middleware";
import { cookieOriginGuard } from "../../lib/auth/guard";

import {
    registerSchema,
    loginSchema,
    verifyLoginOtpSchema,
    sendOtpSchema,
    verifyAccountSchema,
    forgetPasswordSchema,
    resetPasswordSchema,
    googleLoginSchema,
} from "./dto/schema";

const authRouter = Router();

const authController = container.resolve<AuthController>(TOKENS.AuthController);

authRouter.post("/register", validate(registerSchema), authController.register);
authRouter.post("/login", validate(loginSchema), authController.login);
authRouter.post("/login-with-google", validate(googleLoginSchema), authController.loginWithGoogle);
authRouter.post("/verify-login-otp", cookieOriginGuard, validate(verifyLoginOtpSchema), authController.verifyLoginOtp);
authRouter.post("/send-otp", validate(sendOtpSchema), authController.sendOtp);
authRouter.post("/verify-account", validate(verifyAccountSchema), authController.verifyAccount);
authRouter.post("/forget-password", validate(forgetPasswordSchema), authController.forgetPassword);
authRouter.post("/reset-password", validate(resetPasswordSchema), authController.resetPassword);
authRouter.post("/refresh-token", cookieOriginGuard, authController.refreshToken);
authRouter.post("/logout", cookieOriginGuard, authController.logout);

export default authRouter;
