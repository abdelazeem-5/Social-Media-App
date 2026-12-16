import { Schema , model } from "mongoose";
import { IFriendRequest } from "../../../lib/interface/request.interface";

const schema = new Schema<IFriendRequest>(
    {
        senderId: {type: Schema.Types.ObjectId , ref: 'User', required: true},
        receiverId: {type: Schema.Types.ObjectId , ref: 'User', required: true},
        pairKey: { type: String, select: false },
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

schema.index(
    { pairKey: 1 },
    { unique: true, sparse: true, name: "uniq_friend_request_pair" }
);

schema.set("toJSON", {
    transform: (_document, result) => {
        delete result.pairKey;
        return result;
    },
});

export const FriendRequest = model<IFriendRequest>('FriendRequest', schema);
