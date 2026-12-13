import { container } from "../../../lib/di/container";
import { TOKENS } from "../../../lib/di/tokens";
import { UserService } from "../service/user.service";
import type { GraphQLContext } from "../../../graphql/context";

const userService = container.resolve<UserService>(TOKENS.UserService);

export const GQLUserResolver = async function (
    _parent: unknown,
    _args: unknown,
    context: GraphQLContext
) {
    return userService.getUserProfile(context.user.sub);
};
