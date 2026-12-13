import { GraphQLError, GraphQLBoolean, GraphQLNonNull, GraphQLObjectType, GraphQLSchema, GraphQLString } from "graphql";
import { createHandler } from "graphql-http/lib/use/express";
import { GQLUserType } from "../app/user/graphql/user.type";
import { GQLUserResolver } from "../app/user/graphql/user.resolver";
import { addPostResolver, updatePostResolver } from "../app/post/graphql/post.resolver";
import { GQLPostResponse  } from "../app/post/graphql/post.type";
import type { GraphQLContext } from "./context";
import AppError from "../lib/error/error";
import { logger } from "../pkg/logger/logger";

const loggedGraphQLErrors = new WeakSet<Error>();

function formatGraphQLError(error: Readonly<GraphQLError | Error>): GraphQLError {
    const graphQLError = error instanceof GraphQLError ? error : undefined;
    const originalError = graphQLError?.originalError;
    let message: string;

    if (originalError instanceof AppError && originalError.isOperational) {
        message = originalError.message;
    } else if (graphQLError && !originalError && !graphQLError.path) {
        // Parse and validation errors are safe, client-correctable GraphQL errors.
        message = graphQLError.message;
    } else {
        message = "Internal server error";

        // Execution errors have a GraphQL path; request syntax/validation errors do not.
        if (graphQLError?.path) {
            const errorToLog = originalError ?? graphQLError;

            if (!loggedGraphQLErrors.has(errorToLog)) {
                loggedGraphQLErrors.add(errorToLog);
                logger.error("Unexpected GraphQL execution error", {
                    errorName: errorToLog.name,
                    errorMessage: errorToLog.message,
                    stack: errorToLog.stack,
                });
            }
        }
    }

    return new GraphQLError(message, {
        nodes: graphQLError?.nodes,
        source: graphQLError?.source,
        positions: graphQLError?.positions,
        path: graphQLError?.path,
    });
}

const query = new GraphQLObjectType({
    name: "RootQuery",
    fields: {
        user: {
            type: GQLUserType,
            resolve: GQLUserResolver
        }
    }
});

const mutation = new GraphQLObjectType({
    name: "RootMutation",
    fields: {
        addPost: {
            resolve: addPostResolver,
            args: {
                content: { type: new GraphQLNonNull(GraphQLString) },
                allowComments: { type: GraphQLBoolean }
            },
            type: GQLPostResponse
        },
        updatePost: {
            type: GQLPostResponse,
            args: {
                postId: { type: new GraphQLNonNull(GraphQLString) },
                content: { type: GraphQLString },
                allowedComments: { type: GraphQLBoolean },
            },
            resolve: updatePostResolver,
        }
    }
});

const schema = new GraphQLSchema({
    query: query,
    mutation: mutation
});

export const GQLHandler = createHandler<GraphQLContext>({
    schema,
    formatError: formatGraphQLError,
    context: (request): GraphQLContext => ({
        user: request.raw.user!,
    }),
});
