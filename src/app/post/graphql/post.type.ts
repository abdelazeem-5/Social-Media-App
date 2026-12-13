import { GraphQLBoolean, GraphQLID, GraphQLObjectType, GraphQLString } from "graphql/type";
import { GQLUserType } from "../../user/graphql/user.type";

export const GQLPostType = new GraphQLObjectType({
    name: "PostQuery",
    fields: {
        id: { type: GraphQLID },
        content: { type: GraphQLString },
        allowComments: {
            type: GraphQLBoolean,
            resolve: (post: { allowedComments?: boolean }) => post.allowedComments,
        },
        user: { type: GQLUserType }
    }
});

export const GQLPostResponse = new GraphQLObjectType({
    name: "PostResponse",
    fields: {
        message: { type: GraphQLString },
        success: { type: GraphQLBoolean },
        data: { type: GQLPostType }
    }
});
