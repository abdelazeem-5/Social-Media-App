import { GraphQLID, GraphQLObjectType, GraphQLString } from "graphql";

interface MessageSource {
    _id?: unknown;
    text?: string;
    from?: unknown;
    to?: unknown;
    onModel?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

export const GQLMessageSenderType = new GraphQLObjectType({
    name: "MessageSender",
    fields: {
        _id: { type: GraphQLID },
        userName: { type: GraphQLString },
    },
});

export const GQLMessageType = new GraphQLObjectType<MessageSource>({
    name: "Message",
    fields: {
        _id: { type: GraphQLID },
        text: { type: GraphQLString },
        from: { type: GQLMessageSenderType },
        to: { type: GraphQLID },
        onModel: { type: GraphQLString },
        createdAt: {
            type: GraphQLString,
            resolve: (message: { createdAt?: Date }) => message.createdAt?.toISOString(),
        },
        updatedAt: {
            type: GraphQLString,
            resolve: (message: { updatedAt?: Date }) => message.updatedAt?.toISOString(),
        },
    },
});
