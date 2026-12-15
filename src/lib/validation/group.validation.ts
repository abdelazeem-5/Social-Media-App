import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Each user ID must be a valid MongoDB ObjectId");

export const createGroupSchema = z.strictObject({
    name: z.string().trim().min(1, "Group name is required"),
    users: z.array(objectId).optional()
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
