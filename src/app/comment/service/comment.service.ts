import { Types } from "mongoose";
import AppError from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";
import { CommentRepository } from "../repository/comment.repositoy";
import { PostRepository } from "../../post/repository/post.repository";
import { UserService } from "../../user/service/user.service";

@injectable()
export class CommentService {
    constructor(@inject(TOKENS.CommentRepository) private readonly commentRepository: CommentRepository,
    @inject(TOKENS.PostRepository) private readonly postRepository: PostRepository,
    @inject(TOKENS.UserService) private readonly userService: UserService) {}

    async createComment(content: unknown, postId: string, authorId: string) {
        if (!Types.ObjectId.isValid(postId)) {
            throw new AppError("Invalid post ID", 400);
        }

        if (!Types.ObjectId.isValid(authorId)) {
            throw new AppError("Invalid author ID", 400);
        }

        if (typeof content !== "string" || !content.trim()) {
            throw new AppError("Comment content is required", 400);
        }

        const post = await this.postRepository.findPostById(postId);

        if (!post) {
            throw new AppError("Post not found", 404);
        }

        if (!post.allowedComments) {
            throw new AppError("Comments are disabled for this post", 403);
        }

        const comment = await this.commentRepository.createComment({
            content: content.trim(),
            author: new Types.ObjectId(authorId),
            post: new Types.ObjectId(postId),
        });

        await this.postRepository.updateCommentsCount(postId, 1);

        return comment;
    }

    async getPostComments(postId: string, requesterId: string) {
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

        return this.commentRepository.findPostComments(postId);
    }

    async getCommentById(commentId: string, requesterId: string) {
        if (!Types.ObjectId.isValid(commentId)) {
            throw new AppError("Invalid comment ID", 400);
        }

        if (!Types.ObjectId.isValid(requesterId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const comment = await this.commentRepository.findCommentById(commentId);

        if (!comment) {
            throw new AppError("Comment not found", 404);
        }

        const post = await this.postRepository.findPostById(comment.post.toString());
        if (post) {
            await this.userService.getProfileById(requesterId, post.userId.toString());
        }

        return comment;
    }

    async updateComment(commentId: string, authorId: string, content: unknown) {
        if (!Types.ObjectId.isValid(commentId)) {
            throw new AppError("Invalid comment ID", 400);
        }

        if (!Types.ObjectId.isValid(authorId)) {
            throw new AppError("Invalid author ID", 400);
        }

        if (typeof content !== "string" || !content.trim()) {
            throw new AppError("Comment content is required", 400);
        }

        const comment = await this.commentRepository.updateComment(commentId, authorId, { content: content.trim() });

        if (!comment) {
            const existingComment = await this.commentRepository.findCommentById(commentId);

            if (!existingComment) {
                throw new AppError("Comment not found", 404);
            }

            throw new AppError("You are not allowed to update this comment", 403);
        }

        return comment;
    }

    async deleteComment(commentId: string, userId: string) {
        if (!Types.ObjectId.isValid(commentId)) {
            throw new AppError("Invalid comment ID", 400);
        }

        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const comment = await this.commentRepository.findCommentById(commentId);

        if (!comment) {
            throw new AppError("Comment not found", 404);
        }

        const post = await this.postRepository.findPostById(comment.post.toString());

        if (!post) {
            throw new AppError("Post not found", 404);
        }

        const isCommentOwner = comment.author.toString() === userId;
        const isPostOwner = post.userId.toString() === userId;

        if (!isCommentOwner && !isPostOwner) {
            throw new AppError("You are not allowed to delete this comment", 403);
        }

        await this.commentRepository.deleteComment(commentId);
        await this.postRepository.updateCommentsCount(comment.post.toString(), -1);

        return {
            message: "Comment deleted successfully",
        };
    }
}
