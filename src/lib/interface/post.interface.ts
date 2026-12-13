import { Types } from "mongoose";
import { IUser } from "./user.interface";

export interface IPost {
  userId: Types.ObjectId;
  user?:IUser;
  content: string;
  commentsCount: number;
  reactionsCount: number;
  allowedComments: boolean;
  createdAt: Date;
  updatedAt: Date;
}