import { Request, Response, NextFunction } from "express";
import AppError from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { CommentService } from "../service/comment.service";
import { TOKENS } from "../../../lib/di/tokens";

@injectable()
export class CommentController {
    constructor(@inject(TOKENS.CommentService) private readonly commentService: CommentService) {
        this.createComment = this.createComment.bind(this);
        this.getPostComments = this.getPostComments.bind(this);
        this.getCommentById = this.getCommentById.bind(this);
        this.updateComment = this.updateComment.bind(this);
        this.deleteComment = this.deleteComment.bind(this);
    }

    async createComment(req: Request, res: Response, next: NextFunction) {
        try {
            const { content } = req.body;
            const postId = req.params.postId;

            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            if (typeof postId !== "string") {
                throw new AppError("Invalid post ID", 400);
            }

            const comment = await this.commentService.createComment(content, postId, req.user.sub);

            res.status(201).json({
                success: true,
                message: "Comment created successfully",
                data: comment,
            });
        } catch (error) {
            next(error);
        }
    }

    async getPostComments(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const postId = req.params.postId;

            if (typeof postId !== "string") {
                throw new AppError("Invalid post ID", 400);
            }

            const comments = await this.commentService.getPostComments(postId, req.user.sub);

            res.status(200).json({
                success: true,
                message: "Comments retrieved successfully",
                data: comments,
            });
        } catch (error) {
            next(error);
        }
    }

    async getCommentById(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const id = req.params.id;

            if (typeof id !== "string") {
                throw new AppError("Invalid comment ID", 400);
            }

            const comment = await this.commentService.getCommentById(id, req.user.sub);

            res.status(200).json({
                success: true,
                message: "Comment retrieved successfully",
                data: comment,
            });
        } catch (error) {
            next(error);
        }
    }

    async updateComment(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const id = req.params.id;
            const { content } = req.body;

            if (typeof id !== "string") {
                throw new AppError("Invalid comment ID", 400);
            }

            const comment = await this.commentService.updateComment(id, req.user.sub, content);

            res.status(200).json({
                success: true,
                message: "Comment updated successfully",
                data: comment,
            });
        } catch (error) {
            next(error);
        }
    }

    async deleteComment(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const id = req.params.id;

            if (typeof id !== "string") {
                throw new AppError("Invalid comment ID", 400);
            }

            const result = await this.commentService.deleteComment(id, req.user.sub);

            res.status(200).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            next(error);
        }
    }
}
