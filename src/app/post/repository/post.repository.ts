import { Types } from "mongoose";

import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IPost } from "../../../lib/interface/post.interface";
import { PostModel } from "../model/post.model";
import { injectable } from "tsyringe";

@injectable()

export class PostRepository extends AbstractRepository<IPost> {
    constructor() {
        super(PostModel);
    }

    async createPost(data: Omit<IPost, "createdAt" | "updatedAt">) {
        return this.create(data);
    }

    async findAllPosts(userId: string) {
        return this.findMany({
            userId: new Types.ObjectId(userId),
        });
    }

    async findPostById(postId: string) {
        return this.findOne({
            _id: new Types.ObjectId(postId),
        });
    }

    async updatePost(
        postId: string,
        userId: string,
        data: Partial<Pick<IPost, "content" | "allowedComments">>
    ) {
        return this.update(
            {
                _id: new Types.ObjectId(postId),
                userId: new Types.ObjectId(userId),
            },
            data,
            {
                new: true,
                runValidators: true,
            }
        );
    }

    async deletePost(postId: string, userId: string) {
        return this.delete({
            _id: new Types.ObjectId(postId),
            userId: new Types.ObjectId(userId),
        });
    }

    async updateCommentsCount(postId: string, amount: 1 | -1) {
        return PostModel.updateOne(
            {
                _id: new Types.ObjectId(postId),
            },
            {
                $inc: {
                    commentsCount: amount,
                },
            }
        );
    }
}

