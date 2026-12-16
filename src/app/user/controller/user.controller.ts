import { Request, Response, NextFunction } from "express";
import AppError from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { UserService } from "../service/user.service";
import { TOKENS } from "../../../lib/di/tokens";
import type { CreateGroupInput } from "../../../lib/validation/group.validation";
import { validateBody } from "../../../lib/validation/validation";
import { searchUsersSchema, type UpdateProfileInput } from "../user.validation";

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

    updateUserProfile = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const user = await this.userService.updateUserProfile(
                req.user.sub,
                req.body as UpdateProfileInput
            );
            res.status(200).json({ success: true, message: "Profile updated successfully", data: user });
        } catch (error) {
            next(error);
        }
    };

    getProfileById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const user = await this.userService.getProfileById(req.user.sub, req.params.userId as string);
            res.status(200).json({ success: true, message: "Profile retrieved successfully", data: user });
        } catch (error) {
            next(error);
        }
    };

    searchUsers = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const { q } = validateBody(searchUsersSchema, req.query);
            const users = await this.userService.searchUsers(req.user.sub, q);
            res.status(200).json({ success: true, message: "Users retrieved successfully", data: { users } });
        } catch (error) {
            next(error);
        }
    };

    getUserSuggestions = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const users = await this.userService.getUserSuggestions(req.user.sub);
            res.status(200).json({ success: true, message: "User suggestions retrieved successfully", data: { users } });
        } catch (error) {
            next(error);
        }
    };

    followUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const result = await this.userService.followUser(req.user.sub, req.params.userId as string);
            res.status(201).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    };

    unfollowUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const result = await this.userService.unfollowUser(req.user.sub, req.params.userId as string);
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    };

    getFollowers = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const users = await this.userService.getFollowers(req.user.sub, req.params.userId as string);
            res.status(200).json({ success: true, message: "Followers retrieved successfully", data: { users } });
        } catch (error) {
            next(error);
        }
    };

    getFollowing = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const users = await this.userService.getFollowing(req.user.sub, req.params.userId as string);
            res.status(200).json({ success: true, message: "Following retrieved successfully", data: { users } });
        } catch (error) {
            next(error);
        }
    };

    getIncomingFollowRequests = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const requests = await this.userService.getIncomingFollowRequests(req.user.sub);
            res.status(200).json({ success: true, message: "Incoming follow requests retrieved successfully", data: { requests } });
        } catch (error) {
            next(error);
        }
    };

    acceptFollowRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const result = await this.userService.acceptFollowRequest(req.user.sub, req.params.requestId as string);
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    };

    rejectFollowRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const result = await this.userService.rejectFollowRequest(req.user.sub, req.params.requestId as string);
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            next(error);
        }
    };

    cancelFollowRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) throw new AppError("Unauthorized", 401);
            const result = await this.userService.cancelFollowRequest(req.user.sub, req.params.requestId as string);
            res.status(200).json({ success: true, ...result });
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

    getIncomingFriendRequests = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const requests = await this.userService.getIncomingFriendRequests(req.user.sub);

            res.status(200).json({
                success: true,
                message: "Incoming friend requests retrieved successfully",
                data: { requests },
            });
        } catch (error) {
            next(error);
        }
    };

    cancelRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const requestId = req.params.requestId as string;
            const result = await this.userService.cancelRequest(req.user.sub, requestId);

            res.status(200).json({ success: true, ...result });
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
