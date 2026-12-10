import { IUser } from "../../../lib/interface/user.interface";
import {AbstractRepository} from "../../../lib/db/abstract.repository";
import { UserModel} from "../model/user.model";
import { injectable } from "tsyringe";

@injectable()

export class UserRepository extends AbstractRepository<IUser> {

    constructor() {
    super(UserModel);
    }

    async findByEmail(email:string) {
        return UserModel.findOne({ email });
    }

    async findUserById(userId: string) {
    return UserModel.findById(userId).select("-password -isDeleted");
    }
}

export default new UserRepository();