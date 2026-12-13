import type { Request } from "express";

export interface GraphQLContext extends Record<PropertyKey, unknown> {
    user: NonNullable<Request["user"]>;
}
