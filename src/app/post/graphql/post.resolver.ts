import { container } from "../../../lib/di/container";
import { TOKENS } from "../../../lib/di/tokens";
import { PostService } from "../service/post.service";
import type { GraphQLContext } from "../../../graphql/context";
import { updatePostSchema } from "../validation/post.validation";
import { validateBody } from "../../../lib/validation/validation";
import { UserService } from "../../user/service/user.service";
import type { IPost } from "../../../lib/interface/post.interface";

interface AddPostArgs {
    input: {
        content: string;
        allowComments?: boolean;
    };
}

interface UpdatePostArgs {
    input: {
        postId: string;
        content?: string;
        allowedComments?: boolean;
    };
}

const postService = container.resolve<PostService>(TOKENS.PostService);
const userService = container.resolve<UserService>(TOKENS.UserService);

export async function resolvePostUser(
    post: Pick<IPost, "userId">,
    _args: unknown,
    context: GraphQLContext
) {
    return userService.getProfileById(context.user.sub, post.userId.toString());
}

export async function getPostsResolver(
    _parent: unknown,
    _args: unknown,
    context: GraphQLContext
) {
    return postService.getAllPosts(context.user.sub);
}

export async function addPostResolver(
    _parent: unknown,
    args: AddPostArgs,
    context: GraphQLContext
) {
    const post = await postService.createPost(
        args.input.content,
        context.user.sub,
        args.input.allowComments
    );

    return {
        message: "Post created successfully",
        success: true,
        data: post,
    };
}

export async function updatePostResolver(
    _parent: unknown,
    args: UpdatePostArgs,
    context: GraphQLContext
) {
    const data = validateBody(updatePostSchema, {
        content: args.input.content,
        allowedComments: args.input.allowedComments,
    });

    const post = await postService.updatePost(
        args.input.postId,
        context.user.sub,
        data
    );

    return {
        message: "Post updated successfully",
        success: true,
        data: post,
    };
}
