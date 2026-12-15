import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { FriendList } from "../model/friend-list.model";
import { IFriendList } from "../../../lib/interface/friend-list.interface";

export class FriendListRepository extends AbstractRepository<IFriendList> {
  constructor() {
    super(FriendList);
  }

  async ensureFriendship(userId: IFriendList["userId"], friendId: IFriendList["friendId"]) {
    const filter = { userId, friendId };

    try {
      const relationship = await this.update(
        filter,
        { userId, friendId },
        { upsert: true, new: true, runValidators: true }
      );

      if (relationship) return relationship;
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        const existingRelationship = await this.findOne(filter);
        if (existingRelationship) return existingRelationship;
      }

      throw error;
    }

    const existingRelationship = await this.findOne(filter);
    if (existingRelationship) return existingRelationship;

    throw new Error("FriendList upsert did not return or create the expected relationship");
  }
}
