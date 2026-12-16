import { Request, Response, NextFunction } from "express";
import AppError from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { PostService } from "../service/post.service";
import { TOKENS } from "../../../lib/di/tokens";

@injectable()
export class PostController {
    constructor(@inject(TOKENS.PostService) private readonly postService: PostService) {
        this.createPost = this.createPost.bind(this);
        this.getAllPosts = this.getAllPosts.bind(this);
        this.getPostById = this.getPostById.bind(this);
        this.updatePost = this.updatePost.bind(this);
        this.deletePost = this.deletePost.bind(this);
    }

    async createPost(req: Request, res: Response, next: NextFunction) {
        try {
            const { content, allowedComments } = req.body;

            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const userId = req.user.sub;
            const post = await this.postService.createPost(content, userId, allowedComments);

            res.status(201).json({
                success: true,
                message: "Post created successfully",
                data: post,
            });
        } catch (error) {
            next(error);
        }
    }

    async getAllPosts(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const userId = req.user.sub;
            const posts = await this.postService.getAllPosts(userId);

            res.status(200).json({
                success: true,
                message: "Posts retrieved successfully",
                data: posts,
            });
        } catch (error) {
            next(error);
        }
    }

    async getPostById(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const id = req.params.id;

            if (typeof id !== "string") {
                throw new AppError("Invalid post ID", 400);
            }

            const post = await this.postService.getPostById(id, req.user.sub);

            res.status(200).json({
                success: true,
                message: "Post retrieved successfully",
                data: post,
            });
        } catch (error) {
            next(error);
        }
    }

    async updatePost(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const id = req.params.id;
            const { content, allowedComments } = req.body;

            if (typeof id !== "string") {
                throw new AppError("Invalid post ID", 400);
            }

            const post = await this.postService.updatePost(id, req.user.sub, { content, allowedComments });

            res.status(200).json({
                success: true,
                message: "Post updated successfully",
                data: post,
            });
        } catch (error) {
            next(error);
        }
    }

    async deletePost(req: Request, res: Response, next: NextFunction) {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const id = req.params.id;

            if (typeof id !== "string") {
                throw new AppError("Invalid post ID", 400);
            }

            const result = await this.postService.deletePost(id, req.user.sub);

            res.status(200).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            next(error);
        }
    }
}
