import { model, Schema } from "mongoose";
import { IPost } from "../../../lib/interface/post.interface";

const PostSchema = new Schema<IPost> (
  {
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 300,
    },
    commentsCount: { type: Number, default: 0 },
    reactionsCount: { type: Number, default: 0 },
    allowedComments: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const PostModel = model<IPost>("Post", PostSchema);