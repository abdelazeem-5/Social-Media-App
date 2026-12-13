import { container } from "../../../lib/di/container";
import { TOKENS } from "../../../lib/di/tokens";
import { PostService } from "../service/post.service";
import type { GraphQLContext } from "../../../graphql/context";
import { updatePostSchema } from "../validation/post.validation";
import { validateBody } from "../../../lib/validation/validation";

interface AddPostArgs {
    content: string;
    allowComments?: boolean;
}

interface UpdatePostArgs {
    postId: string;
    content?: string;
    allowedComments?: boolean;
}

const postService = container.resolve<PostService>(TOKENS.PostService);

export async function addPostResolver(
    _parent: unknown,
    args: AddPostArgs,
    context: GraphQLContext
) {
    const post = await postService.createPost(
        args.content,
        context.user.sub,
        args.allowComments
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
        content: args.content,
        allowedComments: args.allowedComments,
    });

    const post = await postService.updatePost(
        args.postId,
        context.user.sub,
        data
    );

    return {
        message: "Post updated successfully",
        success: true,
        data: post,
    };
}
