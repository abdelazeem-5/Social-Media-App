import { GraphQLObjectType, GraphQLID, GraphQLString, GraphQLBoolean } from "graphql";

export const GQLUserType = new GraphQLObjectType({
    name: "UserQuery",
    fields: {
        id: { type: GraphQLID },
        userName: { type: GraphQLString },
        email: { type: GraphQLString },
        isVerified: { type: GraphQLBoolean }
    }
});
