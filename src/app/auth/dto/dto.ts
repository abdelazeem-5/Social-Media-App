import { Gender} from "../../../lib/enum/enum";

export interface RegisterDto {
    userName: string;
    email: string;
    password: string;
    gender?: Gender;
    phoneNumber?: string;
}

export interface LoginDto {
    email: string;
    password: string;
    fcmToken?: string;
}

export interface VerifyLoginOtpDto {
    challengeId: string;
    otp: string;
}

export interface SendOtpDto {
    email: string;
}

export interface VerifyAccountDto {
    email: string;
    otp: string;
}

export interface ForgetPasswordDto {
    email: string;
}
