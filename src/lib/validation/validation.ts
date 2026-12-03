import { z } from "zod";
import AppError from "../error/error";

const validateBody = <T extends z.ZodType>(
    dto: T,
    body: unknown
): z.infer<T> => {

    const result = dto.safeParse(body);

    if (!result.success) {
        const errMessages = result.error.issues.map(
            (issue) => `${issue.path.join(".") || "body"}: ${issue.message}`
        );

        throw new AppError(errMessages.join(", "), 400);
    }

    return result.data;
};

export { validateBody };
