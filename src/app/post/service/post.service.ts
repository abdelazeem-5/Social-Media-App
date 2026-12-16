import { Types } from "mongoose";
import { PostRepository } from "../repository/post.repository";
import AppError from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";
import { createPostSchema } from "../validation/post.validation";
import { UserService } from "../../user/service/user.service";


@injectable()
export class PostService {
    constructor(
        @inject(TOKENS.PostRepository) private readonly postRepository: PostRepository,
        @inject(TOKENS.UserService) private readonly userService: UserService
    ) {}

    async createPost(content: string, userId: string, allowedComments = true) {
        const validation = createPostSchema.safeParse({ content, allowedComments });

        if (!validation.success) {
            throw new AppError(validation.error.issues[0]?.message ?? "Invalid post data", 400);
        }

        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        return this.postRepository.createPost({
            userId: new Types.ObjectId(userId),
            content: validation.data.content,
            commentsCount: 0,
            reactionsCount: 0,
            allowedComments: validation.data.allowedComments ?? true,
        });
    }

    async getAllPosts(userId: string) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        return this.postRepository.findAllPosts(userId);
    }

    async getPostById(postId: string, requesterId: string) {
        if (!Types.ObjectId.isValid(postId)) {
            throw new AppError("Invalid post ID", 400);
        }

        if (!Types.ObjectId.isValid(requesterId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const post = await this.postRepository.findPostById(postId);

        if (!post) {
            throw new AppError("Post not found", 404);
        }

        await this.userService.getProfileById(requesterId, post.userId.toString());

        return post;
    }

    async updatePost(
        postId: string,
        userId: string,
        data: { content?: string; allowedComments?: boolean }
    ) {
        if (!Types.ObjectId.isValid(postId)) {
            throw new AppError("Invalid post ID", 400);
        }

        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        if (data.content !== undefined) {
            if (!data.content.trim()) {
                throw new AppError("Post content cannot be empty", 400);
            }

            data.content = data.content.trim();
        }

        if (
            data.content === undefined &&
            data.allowedComments === undefined
        ) {
            throw new AppError("No update data provided", 400);
        }

        const updatedPost = await this.postRepository.updatePost(
            postId,
            userId,
            data
        );

        if (!updatedPost) {
            throw new AppError("Post not found or you are not the owner", 404);
        }

        return updatedPost;
    }

    async deletePost(postId: string, userId: string) {
        if (!Types.ObjectId.isValid(postId)) {
            throw new AppError("Invalid post ID", 400);
        }

        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const result = await this.postRepository.deletePost(
            postId,
            userId
        );

        if (result.deletedCount === 0) {
            throw new AppError("Post not found or you are not the owner", 404);
        }

        return {
            message: "Post deleted successfully",
        };
    }
}
