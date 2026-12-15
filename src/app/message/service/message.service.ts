import { inject, injectable } from "tsyringe";
import { Types } from "mongoose";
import AppError from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { OnModel } from "../../../lib/interface/message.interface";
import type { MessageRepository } from "../repository/message.repository";
import type { GroupRepository } from "../../user/repository/group.repository";
import type { FriendListRepository } from "../../user/repository/friend-list.repository";

@injectable()
export class MessageService {
    constructor(
        @inject(TOKENS.MessageRepository)private readonly messageRepository: MessageRepository,
        @inject(TOKENS.GroupRepository)private readonly groupRepository: GroupRepository,
        @inject(TOKENS.FriendListRepository)private readonly friendListRepository: FriendListRepository
    ) {}

    async getPrivateMessages(userId: string, friendId: string) {
        if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(friendId)) {
            throw new AppError("Invalid user ID", 400);
        }

        const currentUserId = new Types.ObjectId(userId);
        const otherUserId = new Types.ObjectId(friendId);

        if (currentUserId.equals(otherUserId)) {
            throw new AppError("A private conversation requires another user", 400);
        }

        const [outgoingFriendship, incomingFriendship] = await Promise.all([
            this.friendListRepository.findOne({
                userId: currentUserId,
                friendId: otherUserId,
            }),
            this.friendListRepository.findOne({
                userId: otherUserId,
                friendId: currentUserId,
            }),
        ]);

        if (!outgoingFriendship || !incomingFriendship) {
            throw new AppError("Private conversation is unavailable", 403);
        }

        const messages = await this.messageRepository.getMany(
            {
                onModel: OnModel.User,
                $or: [
                    { from: currentUserId, to: otherUserId },
                    { from: otherUserId, to: currentUserId },
                ],
            },
            {
                sort: { createdAt: 1, _id: 1 },
                populate: { path: "from", select: "userName" },
            }
        );

        return messages;
    }

    async getGroupMessages(userId: string, groupId: string) {
        if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(groupId)) {
            throw new AppError("Invalid ID", 400);
        }

        const currentUserId = new Types.ObjectId(userId);
        const groupObjectId = new Types.ObjectId(groupId);

        const group = await this.groupRepository.findOne({
            _id: groupObjectId,
            users: currentUserId,
        });

        if (!group) {
            throw new AppError("Group not found", 404);
        }

        const messages = await this.messageRepository.getMany(
            {
                onModel: OnModel.Group,
                to: groupObjectId,
            },
            {
                sort: { createdAt: 1, _id: 1 },
                populate: { path: "from", select: "userName" },
            }
        );

        return messages;
    }
}