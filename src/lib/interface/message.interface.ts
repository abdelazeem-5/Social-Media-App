import { Types } from "mongoose";

export enum OnModel {
    User = "User",
    Group = "Group"
}

export interface IMessage {
    text: string;
    from: string | Types.ObjectId;
    to: string | Types.ObjectId;
    onModel: OnModel;
}