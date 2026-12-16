import { GraphQLBoolean, GraphQLID, GraphQLInputObjectType, GraphQLNonNull, GraphQLObjectType, GraphQLString } from "graphql/type";
import { GQLPostUserType } from "../../user/graphql/user.type";
import { resolvePostUser } from "./post.resolver";
import type { IPost } from "../../../lib/interface/post.interface";

export const GQLPostType = new GraphQLObjectType<IPost>({
    name: "PostQuery",
    fields: {
        id: { type: GraphQLID },
        content: { type: GraphQLString },
        allowComments: {
            type: GraphQLBoolean,
            resolve: (post: { allowedComments?: boolean }) => post.allowedComments,
        },
        user: { type: GQLPostUserType, resolve: resolvePostUser }
    }
});

export const AddPostInput = new GraphQLInputObjectType({
    name: "AddPostInput",
    fields: {
        content: { type: new GraphQLNonNull(GraphQLString) },
        allowComments: { type: GraphQLBoolean },
    },
});

export const UpdatePostInput = new GraphQLInputObjectType({
    name: "UpdatePostInput",
    fields: {
        postId: { type: new GraphQLNonNull(GraphQLString) },
        content: { type: GraphQLString },
        allowedComments: { type: GraphQLBoolean },
    },
});

export const GQLPostResponse = new GraphQLObjectType({
    name: "PostResponse",
    fields: {
        message: { type: GraphQLString },
        success: { type: GraphQLBoolean },
        data: { type: GQLPostType }
    }
});
