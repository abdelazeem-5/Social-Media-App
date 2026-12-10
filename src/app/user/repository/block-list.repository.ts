import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { BlockedList } from "../model/blocked-list.model";
import { IBlockedList } from "../../../lib/interface/block-list.interface";

export class BlockedListRepository extends AbstractRepository<IBlockedList> {
  constructor() {
    super(BlockedList);
  }
}