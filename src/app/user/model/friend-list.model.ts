import { Schema , model } from "mongoose";
import { IFriendList } from "../../../lib/interface/friend-list.interface";

const schema = new Schema<IFriendList>(
    {
        userId: {type: Schema.Types.ObjectId, ref: 'User', required: true},
        friendId: {type: Schema.Types.ObjectId, ref: 'User', required: true}
    },
    {
        timestamps: {createdAt: true,},
        autoIndex: false,
    }
);

schema.index(
    { userId: 1, friendId: 1 },
    { unique: true, name: "uniq_friend_list_directed_pair" }
);

export const FriendList = model<IFriendList>('FriendList', schema);
