import { Schema, model, HydratedDocument } from "mongoose";
import { IComment } from "../../../lib/interface/comment.interface";

export type CommentDocument = HydratedDocument<IComment>;

const schema = new Schema<IComment>({
    content: {
        type: String,
        required: true,
        trim: true,
    },
    author: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    post: {
        type: Schema.Types.ObjectId,
        ref: "Post",
        required: true,
    },
});

export const CommentModel = model<IComment>("Comment", schema);