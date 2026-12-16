import { IUser } from "../../../lib/interface/user.interface";
import {AbstractRepository} from "../../../lib/db/abstract.repository";
import { UserModel} from "../model/user.model";
import { injectable } from "tsyringe";
import { Types } from "mongoose";
import type { UpdateProfileInput } from "../user.validation";

@injectable()

export class UserRepository extends AbstractRepository<IUser> {

    constructor() {
    super(UserModel);
    }

    async findByEmail(email:string) {
        return UserModel.findOne({ email });
    }

    async findUserById(userId: string) {
        return UserModel.findOne({ _id: userId, isDeleted: { $ne: true } })
            .select("-password -isDeleted -FCMTokens");
    }

    async updateProfile(userId: string, data: UpdateProfileInput) {
        return UserModel.findOneAndUpdate(
            { _id: userId, isDeleted: { $ne: true } },
            data,
            { new: true, runValidators: true }
        ).select("-password -isDeleted -FCMTokens");
    }

    async findProfileById(userId: Types.ObjectId) {
        return UserModel.findOne({ _id: userId, isDeleted: { $ne: true } })
            .select("userName gender profilePicturePath isPrivate");
    }

    async findProfilesByIds(userIds: Types.ObjectId[]) {
        return UserModel.find({ _id: { $in: userIds }, isDeleted: { $ne: true }, isVerified: true })
            .select("userName gender profilePicturePath isPrivate");
    }

    async searchUsers(query: string, currentUserId: Types.ObjectId, excludedIds: Types.ObjectId[] = []) {
        const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        return UserModel.find({
            _id: { $nin: [currentUserId, ...excludedIds] },
            userName: { $regex: escapedQuery, $options: "i" },
            isDeleted: { $ne: true },
            isVerified: true,
        })
            .select("userName gender profilePicturePath isPrivate")
            .sort({ userName: 1, _id: 1 })
            .limit(20);
    }
}

export default new UserRepository();
