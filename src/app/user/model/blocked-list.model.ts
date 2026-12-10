import { Schema, model } from "mongoose";
import { IBlockedList } from "../../../lib/interface/block-list.interface";

const schema = new Schema<IBlockedList>(
    {
        userId: {type: Schema.Types.ObjectId, ref: 'User', required: true},
        blockedUserId: {type: Schema.Types.ObjectId, ref: 'User', required: true}
    },
    {
        timestamps: {createdAt: true,},
    }
);

export const BlockedList = model<IBlockedList>('BlockedList', schema);