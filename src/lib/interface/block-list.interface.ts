import { Types } from "mongoose";

export interface IBlockedList {
    userId: string | Types.ObjectId;
    blockedUserId: string | Types.ObjectId;
    createdAt?: Date;
}