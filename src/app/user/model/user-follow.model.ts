import { model, Schema } from "mongoose";
import { IUserFollow } from "../../../lib/interface/user-follow.interface";

const schema = new Schema<IUserFollow>(
    {
        followerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        followedId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        status: { type: String, enum: ["pending", "accepted"], required: true },
    },
    { timestamps: true }
);

schema.index(
    { followerId: 1, followedId: 1 },
    { unique: true, name: "uniq_user_follow_directed_pair" }
);
schema.index({ followedId: 1, status: 1 }, { name: "user_followers_by_status" });
schema.index({ followerId: 1, status: 1 }, { name: "user_following_by_status" });

export const UserFollow = model<IUserFollow>("UserFollow", schema);
