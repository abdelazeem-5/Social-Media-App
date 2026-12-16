import { GraphQLObjectType, GraphQLID, GraphQLString, GraphQLBoolean, GraphQLInt } from "graphql";

export const GQLUserType = new GraphQLObjectType({
    name: "UserQuery",
    fields: {
        id: { type: GraphQLID },
        userName: { type: GraphQLString },
        email: { type: GraphQLString },
        isVerified: { type: GraphQLBoolean }
    }
});

export const GQLPostUserType = new GraphQLObjectType({
    name: "PostUser",
    fields: {
        id: { type: GraphQLID },
        userName: { type: GraphQLString },
        gender: { type: GraphQLInt },
        profilePicturePath: { type: GraphQLString },
        isPrivate: { type: GraphQLBoolean },
    },
});
