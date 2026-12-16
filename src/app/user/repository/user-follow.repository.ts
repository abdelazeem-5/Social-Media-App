import { injectable } from "tsyringe";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IUserFollow } from "../../../lib/interface/user-follow.interface";
import { UserFollow } from "../model/user-follow.model";

@injectable()
export class UserFollowRepository extends AbstractRepository<IUserFollow> {
    constructor() {
        super(UserFollow);
    }
}
