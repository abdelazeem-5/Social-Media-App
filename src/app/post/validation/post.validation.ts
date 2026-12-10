import { z } from "zod";

const content = z.string().trim().min(1).max(200);

export const createPostSchema = z.strictObject({
    content,
    allowedComments: z.boolean().optional(),
});

export const updatePostSchema = z.strictObject({
    content: content.optional(),
    allowedComments: z.boolean().optional()}).refine(
    (data) => data.content !== undefined || data.allowedComments !== undefined,
        {
            message: "At least one field (content, allowedComments) is required",
        }
    );