import { Schema , model } from "mongoose";
import { IFriendRequest } from "../../../lib/interface/request.interface";

const schema = new Schema<IFriendRequest>(
    {
        senderId: {type: Schema.Types.ObjectId , ref: 'User', required: true},
        receiverId: {type: Schema.Types.ObjectId , ref: 'User', required: true},
        status: {
            type: String,
            enum: ["pending", "accepted"],
            required: true,
            default: "pending"
        }
    },
    {
        timestamps: {createdAt: true,},
    }
);

export const FriendRequest = model<IFriendRequest>('FriendRequest', schema);
