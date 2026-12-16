import { z } from "zod";
import { Gender } from "../../lib/enum/enum";

export const updateProfileSchema = z.strictObject({
    userName: z.string().trim().min(2).max(20).optional(),
    gender: z.nativeEnum(Gender).optional(),
    isPrivate: z.boolean().optional(),
}).refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    "At least one profile field must be provided"
);

export const searchUsersSchema = z.strictObject({
    q: z.string().trim().min(1).max(50),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
