import { Request, Response, NextFunction } from "express";
import AppError from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { UserService } from "../service/user.service";
import { TOKENS } from "../../../lib/di/tokens";
import type { CreateGroupInput } from "../../../lib/validation/group.validation";

@injectable()
export class UserController {
    constructor(@inject(TOKENS.UserService) private readonly userService: UserService) {}

    getUserProfile = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const user = await this.userService.getUserProfile(req.user.sub);

            res.status(200).json({success: true, message: "Profile retrieved successfully", data: user});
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

            res.status(200).json({message: "Profile picture uploaded successfully", success: true});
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

            res.status(200).json({success: true, message: "Presigned URL generated successfully", data: { url }});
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

            res.status(200).json({success: true, message: "Profile picture deleted successfully"});
        } catch (error) {
            next(error);
        }
    };

    createFriendRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const { friendId } = req.body;

            if (!friendId) {
                throw new AppError("Friend ID is required", 400);
            }

            const request = await this.userService.createFriendRequest(req.user.sub, friendId);

            res.status(201).json({success: true, message: "Friend request sent successfully", data: request});
        } catch (error) {
            next(error);
        }
    };

    acceptRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const requestId = req.params.requestId as string;
            const result = await this.userService.acceptRequest(req.user.sub, requestId);

            res.status(200).json({success: true, ...result});
        } catch (error) {
            next(error);
        }
    };

    declineRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const requestId = req.params.requestId as string;
            const result = await this.userService.declineRequest(req.user.sub, requestId);

            res.status(200).json({success: true, ...result});
        } catch (error) {
            next(error);
        }
    };

    blockUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const result = await this.userService.blockUser(
                req.user.sub,
                req.body?.blockedUserId
            );

            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    };

    unblockUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const result = await this.userService.unblockUser(
                req.user.sub,
                req.params.blockedUserId as string
            );

            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    };

    createGroup = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const group = await this.userService.createGroup(
                req.user.sub,
                req.body as CreateGroupInput
            );

            res.status(201).json({
                message: "Group created successfully",
                success: true,
                data: { group }
            });
        } catch (error) {
            next(error);
        }
    };

    getGroups = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const userId = req.user.sub;
            const groups = await this.userService.getGroups(userId);

            res.json({ message: "OK", success: true, data: { groups } });
        } catch (error) {
            next(error);
        }
    };


    getFriends = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const friends = await this.userService.getFriends(req.user.sub);

            res.json({ message: "OK", success: true, data: { friends: friends } });
        } catch (error) {
            next(error);
        }
    };
}
