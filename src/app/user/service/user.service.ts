import type { ICloudProvider } from "../../../pkg/cloud/cloud.interface";
import AppError from "../../../lib/error/error";
import type { UserRepository } from "../repository/user.repository";
import { injectable, inject } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";
import type { BlockedListRepository } from "../repository/block-list.repository";
import type { FriendListRepository } from "../repository/friend-list.repository";
import type { FriendRequestRepository } from "../repository/friend-requests.repository";
import type { ICacheProvider } from "../../../pkg/cache/cache.interface";
import type { GroupRepository } from "../repository/group.repository";
import type { CreateGroupInput } from "../../../lib/validation/group.validation";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";

const getReferencedId = (value: unknown): string | undefined => {
    if (typeof value === "string") {
        return value;
    }

    if (value instanceof Types.ObjectId) {
        return value.toString();
    }

    if (typeof value === "object" && value !== null && "_id" in value) {
        const id = value._id;

        if (typeof id === "string") {
            return id;
        }

        if (id instanceof Types.ObjectId) {
            return id.toString();
        }
    }

    return undefined;
};

@injectable()
export class UserService {
    constructor(
        @inject(TOKENS.UserRepository) private readonly userRepository: UserRepository,
        @inject(TOKENS.CloudProvider) private readonly cloudProvider: ICloudProvider,
        @inject(TOKENS.BlockedListRepository) private readonly blockedListRepository: BlockedListRepository,
        @inject(TOKENS.FriendListRepository) private readonly friendListRepository: FriendListRepository,
        @inject(TOKENS.FriendRequestRepository) private readonly friendRequestRepository: FriendRequestRepository,
        @inject(TOKENS.cacheProvider) private readonly cacheProvider: ICacheProvider,
        @inject(TOKENS.GroupRepository) private readonly groupRepository: GroupRepository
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
        if (!Types.ObjectId.isValid(friendId)) {
            throw new AppError("Invalid friend ID", 400);
        }

        if (userId === friendId) {
            throw new AppError("You cannot send a friend request to yourself", 400);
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
        if (!Types.ObjectId.isValid(requestId)) {
            throw new AppError("Invalid friend request ID", 400);
        }

        let request = await this.friendRequestRepository.findOne({
            _id: requestId
        });

        if (!request) {
            throw new AppError("Friend request not found", 404);
        }

        if (request.receiverId.toString() !== currentUserId) {
            throw new AppError("You are not allowed to accept this request", 403);
        }

        const blockFilter = {
            $or: [
                { userId: currentUserId, blockedUserId: request.senderId },
                { userId: request.senderId, blockedUserId: currentUserId }
            ]
        };

        if (await this.blockedListRepository.findOne(blockFilter)) {
            throw new AppError("Cannot accept a friend request while blocked", 403);
        }

        const requestFilter = {
            _id: request._id,
            senderId: request.senderId,
            receiverId: currentUserId
        };

        if (request.status !== "accepted") {
            const acceptedRequest = await this.friendRequestRepository.update(
                {
                    ...requestFilter,
                    $or: [
                        { status: "pending" },
                        { status: { $exists: false } }
                    ]
                },
                { status: "accepted" },
                { new: true, runValidators: true }
            );

            if (acceptedRequest) {
                request = acceptedRequest;
            } else {
                const currentRequest = await this.friendRequestRepository.findOne(requestFilter);

                if (currentRequest?.status === "accepted") {
                    request = currentRequest;
                } else if (!currentRequest) {
                    throw new AppError("Friend request not found", 404);
                } else {
                    throw new AppError("Friend request is no longer pending", 409);
                }
            }
        }

        await this.friendListRepository.ensureFriendship(
            request.senderId,
            request.receiverId
        );

        await this.friendListRepository.ensureFriendship(
            request.receiverId,
            request.senderId
        );

        if (await this.blockedListRepository.findOne(blockFilter)) {
            await this.removeFriendship(request.senderId, request.receiverId);
            await this.friendRequestRepository.delete({
                ...requestFilter,
                status: "accepted"
            });
            throw new AppError("Cannot accept a friend request while blocked", 403);
        }

        await this.cacheProvider.sAdd(
            `friends:${request.senderId}`,
            request.receiverId.toString()
        );

        await this.cacheProvider.sAdd(
            `friends:${request.receiverId}`,
            request.senderId.toString()
        );

        if (await this.blockedListRepository.findOne(blockFilter)) {
            await this.removeFriendship(request.senderId, request.receiverId);
            await this.friendRequestRepository.delete({
                ...requestFilter,
                status: "accepted"
            });
            throw new AppError("Cannot accept a friend request while blocked", 403);
        }

        const deletion = await this.friendRequestRepository.delete({
            ...requestFilter,
            status: "accepted"
        });

        if (deletion.deletedCount === 0) {
            const [remainingRequest, friendships] = await Promise.all([
                this.friendRequestRepository.findOne(requestFilter),
                this.friendListRepository.findMany({
                    $or: [
                        {
                            userId: request.senderId,
                            friendId: request.receiverId
                        },
                        {
                            userId: request.receiverId,
                            friendId: request.senderId
                        }
                    ]
                })
            ]);

            const hasForwardFriendship = friendships.some(
                (friendship) =>
                    friendship.userId.toString() === request.senderId.toString() &&
                    friendship.friendId.toString() === request.receiverId.toString()
            );
            const hasReverseFriendship = friendships.some(
                (friendship) =>
                    friendship.userId.toString() === request.receiverId.toString() &&
                    friendship.friendId.toString() === request.senderId.toString()
            );

            if (!remainingRequest && hasForwardFriendship && hasReverseFriendship) {
                return { message: "Friend request accepted successfully" };
            }

            throw new AppError("Friend request could not be finalized", 409);
        }

        return { message: "Friend request accepted successfully" };
    }

    async declineRequest(currentUserId: string, requestId: string) {
        if (!Types.ObjectId.isValid(requestId)) {
            throw new AppError("Invalid friend request ID", 400);
        }

        const request = await this.friendRequestRepository.findOne({
            _id: requestId
        });

        if (!request) {
            throw new AppError("Friend request not found", 404);
        }

        if (request.receiverId.toString() !== currentUserId) {
            throw new AppError("You are not allowed to decline this request", 403);
        }

        const deletion = await this.friendRequestRepository.delete({
            _id: request._id,
            senderId: request.senderId,
            receiverId: currentUserId,
            $or: [
                { status: "pending" },
                { status: { $exists: false } }
            ]
        });

        if (deletion.deletedCount === 0) {
            const currentRequest = await this.friendRequestRepository.findOne({
                _id: request._id,
                senderId: request.senderId,
                receiverId: currentUserId
            });

            if (!currentRequest) {
                throw new AppError("Friend request not found", 404);
            }

            if (currentRequest.status === "accepted") {
                throw new AppError("An accepted friend request cannot be declined", 409);
            }

            throw new AppError("Friend request could not be declined", 409);
        }

        return { message: "Friend request declined successfully" };
    }

    private async removeFriendship(
        userId: string | Types.ObjectId,
        friendId: string | Types.ObjectId
    ) {
        await this.friendListRepository.delete({ userId, friendId });
        await this.friendListRepository.delete({ userId: friendId, friendId: userId });
        await this.cacheProvider.sRem(`friends:${userId}`, friendId.toString());
        await this.cacheProvider.sRem(`friends:${friendId}`, userId.toString());
    }

    async blockUser(userId: string, blockedUserId: string) {
        if (typeof blockedUserId !== "string" || !Types.ObjectId.isValid(blockedUserId)) {
            throw new AppError("Invalid user ID", 400);
        }

        if (userId.toLowerCase() === blockedUserId.toLowerCase()) {
            throw new AppError("You cannot block yourself", 400);
        }

        const blockedUser = await this.userRepository.findUserById(blockedUserId);
        if (!blockedUser) {
            throw new AppError("User not found", 404);
        }

        const blockFilter = { userId, blockedUserId };
        const existingBlock = await this.blockedListRepository.findOne(blockFilter);

        if (!existingBlock) {
            await this.blockedListRepository.create(blockFilter);
        }

        const requests = await this.friendRequestRepository.findMany({
            $or: [
                { senderId: userId, receiverId: blockedUserId },
                { senderId: blockedUserId, receiverId: userId }
            ]
        });

        for (const request of requests) {
            await this.friendRequestRepository.delete({
                _id: request._id,
                senderId: request.senderId,
                receiverId: request.receiverId
            });
        }

        await this.removeFriendship(userId, blockedUserId);

        return { message: "User blocked successfully" };
    }

    async unblockUser(userId: string, blockedUserId: string) {
        if (typeof blockedUserId !== "string" || !Types.ObjectId.isValid(blockedUserId)) {
            throw new AppError("Invalid user ID", 400);
        }

        if (userId.toLowerCase() === blockedUserId.toLowerCase()) {
            throw new AppError("You cannot unblock yourself", 400);
        }

        const blockFilter = { userId, blockedUserId };
        const blocks = await this.blockedListRepository.findMany(blockFilter);

        if (blocks.length === 0) {
            throw new AppError("Block not found", 404);
        }

        for (const block of blocks) {
            await this.blockedListRepository.delete({
                _id: block._id,
                userId,
                blockedUserId
            });
        }

        return { message: "User unblocked successfully" };
    }

    async createGroup(userId: string, createGroupDto: CreateGroupInput) {
        const currentUserId = userId.toLowerCase();
        const requestedUserIds = [...new Set(
            (createGroupDto.users ?? []).map((memberId) => memberId.toLowerCase())
        )].filter((memberId) => memberId !== currentUserId);

        if (requestedUserIds.length > 0) {
            const friendships = await this.friendListRepository.findMany({
                userId,
                friendId: { $in: requestedUserIds }
            });

            const friendIds = new Set(
                friendships.map((friendship) => friendship.friendId.toString())
            );
            const nonFriends = requestedUserIds.filter((memberId) => !friendIds.has(memberId));

            if (nonFriends.length > 0) {
                throw new AppError("You can only add friends to a group", 403);
            }
        }

        return this.groupRepository.create({
            name: createGroupDto.name,
            users: [...requestedUserIds, currentUserId],
            admins: [currentUserId],
            roomId: randomUUID()
        });
    }

    async getGroups(userId: string) {
        return this.groupRepository.findMany({
            users: { $in: [userId] }
        });
    }

    async getFriends(userId: string) {
        const currentUserId = userId.toLowerCase();
        const friendships = await this.friendListRepository.getMany(
            {
                $or: [
                    { userId },
                    { friendId: userId }
                ]
            },
            {
                sort: { createdAt: 1, _id: 1 },
                populate: [
                    {
                        path: "userId",
                        select: "userName email profilePicturePath",
                        match: { isDeleted: { $ne: true } }
                    },
                    {
                        path: "friendId",
                        select: "userName email profilePicturePath",
                        match: { isDeleted: { $ne: true } }
                    }
                ]
            }
        );

        const friendsByUserId = new Map<
            string,
            { friendship: (typeof friendships)[number]; isOutgoing: boolean }
        >();

        for (const friendship of friendships) {
            const data = friendship.toObject();
            const rowUserId = getReferencedId(data.userId)?.toLowerCase();
            const rowFriendId = getReferencedId(data.friendId)?.toLowerCase();

            const isOutgoing = rowUserId === currentUserId;
            const isIncoming = rowFriendId === currentUserId;

            if (!isOutgoing && !isIncoming) {
                continue;
            }

            const otherUser = isOutgoing ? data.friendId : data.userId;
            const otherUserId = getReferencedId(otherUser)?.toLowerCase();

            if (!otherUserId || otherUserId === currentUserId) {
                continue;
            }

            const existing = friendsByUserId.get(otherUserId);

            if (!existing || (isOutgoing && !existing.isOutgoing)) {
                friendsByUserId.set(otherUserId, {
                    friendship,
                    isOutgoing
                });
            }
        }

        return [...friendsByUserId.values()].map(({ friendship }) => {
            const data = friendship.toObject();
            const rowUserId = getReferencedId(data.userId)?.toLowerCase();
            const otherUser = rowUserId === currentUserId
                ? data.friendId
                : data.userId;

            const { userId: _userId, friendId: _friendId, ...rest } = data;

            return {
                ...rest,
                friendId: otherUser
            };
        });
    }
}
