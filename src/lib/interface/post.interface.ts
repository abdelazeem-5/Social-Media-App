import { Types } from "mongoose";

export interface IPost {
  userId: Types.ObjectId;
  content: string;
  commentsCount: number;
  reactionsCount: number;
  allowedComments: boolean;
  createdAt: Date;
  updatedAt: Date;
}