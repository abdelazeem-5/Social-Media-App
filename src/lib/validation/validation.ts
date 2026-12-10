import { Request, Response, NextFunction, RequestHandler } from "express";
import { z } from "zod";
import AppError from "../error/error";

const validateBody = <T extends z.ZodType>(dto: T, body: unknown): z.infer<T> => {

    const result = dto.safeParse(body);

    if (!result.success) {
        const errMessages = result.error.issues.map(
            (issue) => `${issue.path.join(".") || "body"}: ${issue.message}`
        );

        throw new AppError(errMessages.join(", "), 400);
    }

    return result.data;
};

const validate = (dto: z.ZodType): RequestHandler => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            req.body = validateBody(dto, req.body);
            next();
        } catch (error) {
            next(error);
        }
    };
};

export { validateBody, validate };
