import { Schema, model, HydratedDocument } from "mongoose";
import { UserProvider, Gender } from "../../../lib/enum/enum";
import { IUser } from "../../../lib/interface/user.interface";

export type UserDocument = HydratedDocument<IUser>;

const schema = new Schema<IUser>({
    userName: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 20,
    },

    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        unique: true,
    },

    password: {
        type: String,
        required: function (): boolean {
            return this.provider === UserProvider.LOCAL;
        },
        minlength: 6,
    },

    provider: {
        type: Number,
        default: UserProvider.LOCAL,
        enum: [
            UserProvider.LOCAL,
            UserProvider.GOOGLE,
            UserProvider.FACEBOOK,
        ],
    },

    gender: {
        type: Number,
        default: Gender.MALE,
        enum: [
            Gender.MALE,
            Gender.FEMALE,
        ],
    },

    isVerified: {
        type: Boolean,
        default: false,
    },

    isDeleted: {
        type: Boolean,
        default: false,
    },

    isPrivate: {
        type: Boolean,
        default: false,
    },

    profilePicturePath: {
        type: String,
        default: null,
    },

    FCMTokens: {
        type: [String],
        default: [],
    }
});

export const UserModel = model<IUser>("User", schema);
