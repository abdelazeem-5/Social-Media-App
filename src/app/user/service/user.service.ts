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
import type { UserFollowRepository } from "../repository/user-follow.repository";
import type { CreateGroupInput } from "../../../lib/validation/group.validation";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import type { UpdateProfileInput } from "../user.validation";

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
        @inject(TOKENS.GroupRepository) private readonly groupRepository: GroupRepository,
        @inject(TOKENS.UserFollowRepository) private readonly userFollowRepository: UserFollowRepository
    ) {}


    async getUserProfile(userId: string) {
        const user = await this.userRepository.findUserById(userId);

        if (!user) {
            throw new AppError("User not found", 404);
        }

        return user;
    }

    async updateUserProfile(userId: string, data: UpdateProfileInput) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const user = await this.userRepository.updateProfile(userId, data);
        if (!user) {
            throw new AppError("User not found", 404);
        }

        return user;
    }

    private async assertCanViewProfile(requesterId: Types.ObjectId, target: { _id: Types.ObjectId; isPrivate?: boolean }) {
        if (requesterId.equals(target._id) || !target.isPrivate) return;

        const acceptedFollow = await this.userFollowRepository.findOne({
            followerId: requesterId,
            followedId: target._id,
            status: "accepted",
        });

        if (!acceptedFollow) {
            throw new AppError("This account is private", 403);
        }
    }

    async getProfileById(requesterId: string, targetId: string) {
        if (!Types.ObjectId.isValid(requesterId) || !Types.ObjectId.isValid(targetId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const profile = await this.userRepository.findProfileById(new Types.ObjectId(targetId));
        if (!profile) {
            throw new AppError("User not found", 404);
        }

        await this.assertCanViewProfile(new Types.ObjectId(requesterId), profile);
        return profile;
    }

    async searchUsers(userId: string, query: string) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const users = await this.userRepository.searchUsers(query, new Types.ObjectId(userId));
        return users.map((user) => user.isPrivate
            ? { _id: user._id, userName: user.userName, isPrivate: true }
            : {
                _id: user._id,
                userName: user.userName,
                gender: user.gender,
                profilePicturePath: user.profilePicturePath,
                isPrivate: false,
            }
        );
    }

    async getUserSuggestions(userId: string) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const currentUserId = new Types.ObjectId(userId);
        const existingRelations = await this.userFollowRepository.findMany({
            $or: [
                { followerId: currentUserId },
                { followedId: currentUserId },
            ],
        });
        const excludedIds = existingRelations.map((relation) =>
            relation.followerId.equals(currentUserId) ? relation.followedId : relation.followerId
        );
        const users = await this.userRepository.searchUsers("", currentUserId, excludedIds);

        return users.map((user) => user.isPrivate
            ? { _id: user._id, userName: user.userName, isPrivate: true }
            : {
                _id: user._id,
                userName: user.userName,
                gender: user.gender,
                profilePicturePath: user.profilePicturePath,
                isPrivate: false,
            }
        );
    }

    async followUser(userId: string, followedId: string) {
        if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(followedId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const followerObjectId = new Types.ObjectId(userId);
        const followedObjectId = new Types.ObjectId(followedId);
        if (followerObjectId.equals(followedObjectId)) {
            throw new AppError("You cannot follow yourself", 400);
        }

        const target = await this.userRepository.findUserById(followedId);
        if (!target || !target.isVerified) {
            throw new AppError("User not found", 404);
        }

        const existing = await this.userFollowRepository.findOne({
            followerId: followerObjectId,
            followedId: followedObjectId,
        });

        if (existing) {
            if (existing.status === "accepted") {
                throw new AppError("Already following this user", 409);
            }

            if (!target.isPrivate) {
                const accepted = await this.userFollowRepository.update(
                    { _id: existing._id, status: "pending" },
                    { status: "accepted" },
                    { new: true, runValidators: true }
                );
                if (accepted) return { status: accepted.status, message: "User followed successfully" };
            } else {
                throw new AppError("Follow request already pending", 409);
            }
        }

        const status = target.isPrivate ? "pending" : "accepted";
        let relation;
        try {
            relation = await this.userFollowRepository.create({
                followerId: followerObjectId,
                followedId: followedObjectId,
                status,
            });
        } catch (error: unknown) {
            if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
                throw new AppError("Follow relationship already exists", 409);
            }
            throw error;
        }

        return {
            status,
            ...(status === "pending" ? { requestId: relation._id } : {}),
            message: status === "pending" ? "Follow request sent successfully" : "User followed successfully",
        };
    }

    async unfollowUser(userId: string, followedId: string) {
        if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(followedId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const result = await this.userFollowRepository.delete({
            followerId: new Types.ObjectId(userId),
            followedId: new Types.ObjectId(followedId),
            status: "accepted",
        });

        if (result.deletedCount === 0) {
            throw new AppError("Follow relationship not found", 404);
        }

        return { message: "User unfollowed successfully" };
    }

    async getFollowers(requesterId: string, targetId: string) {
        return this.getFollowList(requesterId, targetId, "followers");
    }

    async getFollowing(requesterId: string, targetId: string) {
        return this.getFollowList(requesterId, targetId, "following");
    }

    private async getFollowList(requesterId: string, targetId: string, direction: "followers" | "following") {
        if (!Types.ObjectId.isValid(requesterId) || !Types.ObjectId.isValid(targetId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const requesterObjectId = new Types.ObjectId(requesterId);
        const targetObjectId = new Types.ObjectId(targetId);
        const target = await this.userRepository.findProfileById(targetObjectId);
        if (!target) throw new AppError("User not found", 404);
        await this.assertCanViewProfile(requesterObjectId, target);

        const relations = await this.userFollowRepository.getMany(
            direction === "followers"
                ? { followedId: targetObjectId, status: "accepted" }
                : { followerId: targetObjectId, status: "accepted" },
            { sort: { createdAt: -1, _id: -1 }, limit: 100 }
        );
        const userIds = relations.map((relation) =>
            direction === "followers" ? relation.followerId : relation.followedId
        );
        const users = await this.userRepository.findProfilesByIds(userIds);
        const usersById = new Map(users.map((user) => [user._id.toString(), user]));

        return relations.flatMap((relation) => {
            const userId = direction === "followers" ? relation.followerId : relation.followedId;
            const user = usersById.get(userId.toString());
            if (!user) return [];
            return [user.isPrivate
                ? { _id: user._id, userName: user.userName, isPrivate: true }
                : {
                    _id: user._id,
                    userName: user.userName,
                    gender: user.gender,
                    profilePicturePath: user.profilePicturePath,
                    isPrivate: false,
                }
            ];
        });
    }

    async getIncomingFollowRequests(userId: string) {
        if (!Types.ObjectId.isValid(userId)) throw new AppError("Invalid user ID", 400);

        const requests = await this.userFollowRepository.getMany(
            { followedId: new Types.ObjectId(userId), status: "pending" },
            { sort: { createdAt: -1, _id: -1 }, limit: 100 }
        );
        const senderIds = requests.map((request) => request.followerId);
        const senders = await this.userRepository.findProfilesByIds(senderIds);
        const sendersById = new Map(senders.map((sender) => [sender._id.toString(), sender]));

        return requests.flatMap((request) => {
            const sender = sendersById.get(request.followerId.toString());
            if (!sender) return [];
            return [{
                requestId: request._id,
                status: request.status,
                createdAt: request.createdAt,
                sender: sender.isPrivate
                    ? { _id: sender._id, userName: sender.userName, isPrivate: true }
                    : {
                        _id: sender._id,
                        userName: sender.userName,
                        gender: sender.gender,
                        profilePicturePath: sender.profilePicturePath,
                        isPrivate: false,
                    },
            }];
        });
    }

    async acceptFollowRequest(userId: string, requestId: string) {
        if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(requestId)) {
            throw new AppError("Invalid follow request ID", 400);
        }

        const requestObjectId = new Types.ObjectId(requestId);
        const ownerId = new Types.ObjectId(userId);
        const request = await this.userFollowRepository.findOne({ _id: requestObjectId });
        if (!request) throw new AppError("Follow request not found", 404);
        if (!request.followedId.equals(ownerId)) throw new AppError("You are not allowed to accept this request", 403);
        if (request.status !== "pending") throw new AppError("Follow request is no longer pending", 409);

        const accepted = await this.userFollowRepository.update(
            { _id: requestObjectId, followedId: ownerId, status: "pending" },
            { status: "accepted" },
            { new: true, runValidators: true }
        );
        if (!accepted) throw new AppError("Follow request is no longer pending", 409);

        return { message: "Follow request accepted successfully" };
    }

    async rejectFollowRequest(userId: string, requestId: string) {
        return this.removeFollowRequest(userId, requestId, "owner");
    }

    async cancelFollowRequest(userId: string, requestId: string) {
        return this.removeFollowRequest(userId, requestId, "follower");
    }

    private async removeFollowRequest(userId: string, requestId: string, actor: "owner" | "follower") {
        if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(requestId)) {
            throw new AppError("Invalid follow request ID", 400);
        }

        const currentUserId = new Types.ObjectId(userId);
        const requestObjectId = new Types.ObjectId(requestId);
        const request = await this.userFollowRepository.findOne({ _id: requestObjectId });
        if (!request) throw new AppError("Follow request not found", 404);

        const ownsAction = actor === "owner"
            ? request.followedId.equals(currentUserId)
            : request.followerId.equals(currentUserId);
        if (!ownsAction) {
            throw new AppError(actor === "owner"
                ? "You are not allowed to reject this request"
                : "You are not allowed to cancel this request", 403);
        }
        if (request.status !== "pending") throw new AppError("Follow request is no longer pending", 409);

        const deletion = await this.userFollowRepository.delete({
            _id: requestObjectId,
            status: "pending",
            ...(actor === "owner" ? { followedId: currentUserId } : { followerId: currentUserId }),
        });
        if (!deletion.deletedCount) throw new AppError("Follow request is no longer pending", 409);

        return { message: actor === "owner" ? "Follow request rejected successfully" : "Follow request cancelled successfully" };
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
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        if (!Types.ObjectId.isValid(friendId)) {
            throw new AppError("Invalid friend ID", 400);
        }

        const senderObjectId = new Types.ObjectId(userId);
        const receiverObjectId = new Types.ObjectId(friendId);

        if (senderObjectId.equals(receiverObjectId)) {
            throw new AppError("You cannot send a friend request to yourself", 400);
        }

        const [firstUserId, secondUserId] = [
            senderObjectId.toHexString(),
            receiverObjectId.toHexString(),
        ].sort();
        const pairKey = `${firstUserId}:${secondUserId}`;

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

        try {
            return await this.friendRequestRepository.create({
                senderId: senderObjectId,
                receiverId: receiverObjectId,
                pairKey,
            });
        } catch (error: unknown) {
            if (
                typeof error === "object" &&
                error !== null &&
                "code" in error &&
                error.code === 11000
            ) {
                throw new AppError("Friend request already sent", 400);
            }

            throw error;
        }
    }

    async getIncomingFriendRequests(userId: string) {
        if (!Types.ObjectId.isValid(userId)) {
            throw new AppError("Invalid user ID", 400);
        }

        return this.friendRequestRepository.getMany(
            {
                receiverId: new Types.ObjectId(userId),
                $or: [
                    { status: "pending" },
                    { status: { $exists: false } },
                ],
            },
            {
                sort: { createdAt: -1 },
                populate: {
                    path: "senderId",
                    select: "userName profilePicturePath",
                },
            }
        );
    }

    async cancelRequest(currentUserId: string, requestId: string) {
        if (!Types.ObjectId.isValid(currentUserId)) {
            throw new AppError("Invalid user ID", 400);
        }

        if (!Types.ObjectId.isValid(requestId)) {
            throw new AppError("Invalid friend request ID", 400);
        }

        const currentUserObjectId = new Types.ObjectId(currentUserId);
        const requestObjectId = new Types.ObjectId(requestId);
        const request = await this.friendRequestRepository.findOne({ _id: requestObjectId });

        if (!request) {
            throw new AppError("Friend request not found", 404);
        }

        if (request.senderId.toString().toLowerCase() !== currentUserObjectId.toHexString()) {
            throw new AppError("You are not allowed to cancel this request", 403);
        }

        if (request.status === "accepted") {
            throw new AppError("An accepted friend request cannot be cancelled", 409);
        }

        const deletion = await this.friendRequestRepository.delete({
            _id: requestObjectId,
            senderId: currentUserObjectId,
            $or: [
                { status: "pending" },
                { status: { $exists: false } },
            ],
        });

        if (deletion.deletedCount === 0) {
            const currentRequest = await this.friendRequestRepository.findOne({ _id: requestObjectId });

            if (!currentRequest) {
                throw new AppError("Friend request not found", 404);
            }

            if (currentRequest.senderId.toString().toLowerCase() !== currentUserObjectId.toHexString()) {
                throw new AppError("You are not allowed to cancel this request", 403);
            }

            throw new AppError("Friend request is no longer pending", 409);
        }

        return { message: "Friend request cancelled successfully" };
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
        return this.groupRepository.getMany(
            { users: { $in: [userId] } },
            {
                populate: {
                    path: "users",
                    select: "userName",
                    match: { isDeleted: { $ne: true } },
                },
            }
        );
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
