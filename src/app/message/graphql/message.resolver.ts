import { container } from "../../../lib/di/container";
import { TOKENS } from "../../../lib/di/tokens";
import type { GraphQLContext } from "../../../graphql/context";
import { MessageService } from "../service/message.service";

const messageService = container.resolve<MessageService>(TOKENS.MessageService);

interface PrivateMessagesArgs {
    friendId: string;
}

interface GroupMessagesArgs {
    groupId: string;
}

export async function getPrivateMessagesResolver(
    _parent: unknown,
    args: PrivateMessagesArgs,
    context: GraphQLContext
) {
    return messageService.getPrivateMessages(context.user.sub, args.friendId);
}

export async function getGroupMessagesResolver(
    _parent: unknown,
    args: GroupMessagesArgs,
    context: GraphQLContext
) {
    return messageService.getGroupMessages(context.user.sub, args.groupId);
}
