import { Types } from "mongoose";

export type UserFollowStatus = "pending" | "accepted";

export interface IUserFollow {
    followerId: Types.ObjectId;
    followedId: Types.ObjectId;
    status: UserFollowStatus;
    createdAt?: Date;
    updatedAt?: Date;
}
