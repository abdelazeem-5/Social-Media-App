import { UserProvider, Gender } from "../enum/enum";

export interface IUser {
    userName: string;
    email: string;
    password?: string;
    provider: UserProvider;
    gender?: Gender;
    isVerified: boolean;
    isDeleted: boolean;
    isPrivate?: boolean;
    profilePicturePath?: string;
    FCMTokens?: string[];
}

export interface ILocalUser extends IUser {
    password: string;
}
