import { z } from "zod";

const commentContentSchema = z
    .string({ error: "Comment content is required" })
    .trim()
    .min(1, { error: "Comment content is required" });

export const createCommentSchema = z.strictObject({
    content: commentContentSchema,
});

export const updateCommentSchema = z.strictObject({
    content: commentContentSchema,
});
