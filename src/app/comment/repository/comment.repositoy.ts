import { Types } from "mongoose";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IComment } from "../../../lib/interface/comment.interface";
import { CommentModel } from "../model/comment.model";
import { injectable } from "tsyringe";

@injectable()

export class CommentRepository extends AbstractRepository<IComment> {
    constructor() {
        super(CommentModel);
    }

    async createComment(data: IComment) {
        return this.create(data);
    }

    async findPostComments(postId: string) {
        return this.findMany({post: new Types.ObjectId(postId)});
    }

    async findCommentById(commentId: string) {
        return this.findOne({_id: new Types.ObjectId(commentId),});
    }

    async updateComment(
        commentId: string,
        authorId: string,
        data: Partial<Pick<IComment, "content">>
    ) {
        return this.update(
            {
                _id: new Types.ObjectId(commentId),
                author: new Types.ObjectId(authorId),
            },
            data,
            {
                new: true,
                runValidators: true,
            }
        );
    }

    async deleteComment(commentId: string) {
        return this.delete({_id: new Types.ObjectId(commentId),});
    }
}

export default new CommentRepository();
