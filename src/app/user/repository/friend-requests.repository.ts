import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { FriendRequest } from "../model/request.model";
import { IFriendRequest } from "../../../lib/interface/request.interface";

export class FriendRequestRepository extends AbstractRepository<IFriendRequest> {
  constructor() {
    super(FriendRequest);
  }
}