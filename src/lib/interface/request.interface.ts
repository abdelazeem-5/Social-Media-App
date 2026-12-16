import { Types } from "mongoose";

export interface IFriendRequest {
    senderId: string | Types.ObjectId;
    receiverId: string | Types.ObjectId;
    pairKey?: string;
    status?: "pending" | "accepted";
    createdAt?: Date;
}
