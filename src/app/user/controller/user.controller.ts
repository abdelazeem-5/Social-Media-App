import { Request, Response, NextFunction } from "express";

import userService from "../service/user.service";
import AppError from "../../../lib/error/error";

class UserController {
    private readonly userService = userService;

    getUserProfile = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const user = await this.userService.getUserProfile(req.user.sub);

            res.status(200).json({success: true , message: "Profile retrieved successfully", data: user});
        } catch (error) {
            next(error);
        }
    };

    uploadProfilePicture = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.file) {
                throw new AppError("Profile picture is required", 400);
            }

            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            await this.userService.uploadProfilePicture(req.file, req.user.sub);

            res.status(200).json({message: "Profile picture uploaded successfully",success: true});
        } catch (error) {
            next(error);
        }
    };

    generatePresignedUrl = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const { fileName, contentType } = req.body;

            if (!fileName || !contentType) {
                throw new AppError("File name and content type are required", 400);
            }

            const url = await this.userService.generatePresignedUrl({ originalname: fileName, mimetype: contentType }, req.user.sub);

            res.status(200).json({success: true,message: "Presigned URL generated successfully",data: { url }});
        } catch (error) {
            next(error);
        }
    };

    deleteProfilePicture = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            await this.userService.deleteProfilePicture(req.user.sub);

            res.status(200).json({success: true,message: "Profile picture deleted successfully",});
        } catch (error) {
            next(error);
        }
    };
}

export default new UserController();