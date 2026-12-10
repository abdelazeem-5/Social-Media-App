import type { ICloudProvider } from "../../../pkg/cloud/cloud.interface";
import AppError from "../../../lib/error/error";
import type { UserRepository } from "../repository/user.repository";
import { injectable, inject } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";
import type { BlockedListRepository } from "../repository/block-list.repository";
import type { FriendListRepository } from "../repository/friend-list.repository";
import type { FriendRequestRepository } from "../repository/friend-requests.repository";
import type { ICacheProvider } from "../../../pkg/cache/cache.interface";

@injectable()
export class UserService {
    constructor(
        @inject(TOKENS.UserRepository) private readonly userRepository: UserRepository,
        @inject(TOKENS.CloudProvider) private readonly cloudProvider: ICloudProvider,
        @inject(TOKENS.BlockedListRepository) private readonly blockedListRepository: BlockedListRepository,
        @inject(TOKENS.FriendListRepository) private readonly friendListRepository: FriendListRepository,
        @inject(TOKENS.FriendRequestRepository) private readonly friendRequestRepository: FriendRequestRepository,
        @inject(TOKENS.cacheProvider) private readonly cacheProvider: ICacheProvider
    ) {}

    async getUserProfile(userId: string) {
        const user = await this.userRepository.findUserById(userId);

        if (!user) {
            throw new AppError("User not found", 404);
        }

        return user;
    }

    async uploadProfilePicture(file: Express.Multer.File, userId: string) {
        const key: string = await this.cloudProvider.uploadFile(file, `users/${userId}`);

        await this.userRepository.update(
            { _id: userId },
            { profilePicturePath: key }
        );
    }

    async generatePresignedUrl(file: Partial<Express.Multer.File>, userId: string) {
        return this.cloudProvider.generatePresignedUrl(file, `users/${userId}`);
    }

    async deleteProfilePicture(userId: string) {
        const user = await this.userRepository.findUserById(userId);

        if (!user?.profilePicturePath) {
            throw new AppError("Profile picture not found", 404);
        }

        await this.cloudProvider.deleteFile(user.profilePicturePath);

        await this.userRepository.update(
            { _id: userId },
            { profilePicturePath: "" }
        );
    }

    async createFriendRequest(userId: string, friendId: string) {
        if (userId === friendId) {
            throw new AppError("You cannot send a friend request to yourself", 400);
        }

        const key = `friends:${userId}`;
        const isFriendInCache = await this.cacheProvider.sIsMember(key, friendId);

        if (isFriendInCache) {
            throw new AppError("Already friends", 400);
        }

        const isBlocked = await this.blockedListRepository.findOne({
            $or: [
                { userId: userId, blockedUserId: friendId },
                { userId: friendId, blockedUserId: userId }
            ]
        });

        if (isBlocked) {
            throw new AppError("Cannot send friend request", 403);
        }

        const requestExist = await this.friendRequestRepository.findOne({
            $or: [
                { senderId: userId, receiverId: friendId },
                { senderId: friendId, receiverId: userId }
            ]
        });

        if (requestExist) {
            throw new AppError("Friend request already sent", 400);
        }

        const isFriend = await this.friendListRepository.findOne({
            $or: [
                { userId: userId, friendId: friendId },
                { userId: friendId, friendId: userId }
            ]
        });

        if (isFriend) {
            throw new AppError("Users are already friends", 400);
        }

        const receiver = await this.userRepository.findUserById(friendId);

        if (!receiver) {
            throw new AppError("User not found", 404);
        }

        return await this.friendRequestRepository.create({
            senderId: userId,
            receiverId: friendId
        });
    }

    async acceptRequest(currentUserId: string, requestId: string) {
        const request = await this.friendRequestRepository.findOne({
            _id: requestId
        });

        if (!request) {
            throw new AppError("Friend request not found", 404);
        }

        if (request.receiverId.toString() !== currentUserId) {
            throw new AppError("You are not allowed to accept this request", 403);
        }

        await this.friendListRepository.create({
            userId: request.senderId,
            friendId: request.receiverId
        });

        await this.friendListRepository.create({
            userId: request.receiverId,
            friendId: request.senderId
        });

        await this.cacheProvider.sAdd(
            `friends:${request.senderId}`,
            request.receiverId.toString()
        );

        await this.cacheProvider.sAdd(
            `friends:${request.receiverId}`,
            request.senderId.toString()
        );

        await this.friendRequestRepository.delete({
            _id: requestId
        });

        return { message: "Friend request accepted successfully" };
    }

    async declineRequest(currentUserId: string, requestId: string) {
        const request = await this.friendRequestRepository.findOne({
            _id: requestId
        });

        if (!request) {
            throw new AppError("Friend request not found", 404);
        }

        if (request.receiverId.toString() !== currentUserId) {
            throw new AppError("You are not allowed to decline this request", 403);
        }

        await this.friendRequestRepository.delete({
            _id: requestId
        });

        return { message: "Friend request declined successfully" };
    }
}
