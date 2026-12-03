import { Request, Response, NextFunction } from "express";
import postService from "../service/post.service";
import AppError from "../../../lib/error/error";

class PostController {

    async createPost(req: Request, res: Response, next: NextFunction) {
        try {
            const { content } = req.body;

            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const userId = req.user.sub;

            const post = await postService.createPost(content, userId);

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

            const posts = await postService.getAllPosts(userId);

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

            const id = req.params.id;

            if (typeof id !== "string") {
                throw new AppError("Invalid post ID", 400);
            }

            const post = await postService.getPostById(id);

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

            const post = await postService.updatePost(
                id,
                req.user.sub,
                { content, allowedComments }
            );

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

            const result = await postService.deletePost(
                id,
                req.user.sub
            );

            res.status(200).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            next(error);
        }
    }
}

export default new PostController();
