import { RequestHandler } from "express";
import { ZodType } from "zod";
import { validateBody } from "./validation";

const validate = (schema: ZodType): RequestHandler => {
    return (req, _res, next) => {
        try {
            req.body = validateBody(schema, req.body);
            next();
        } catch (error) {
            next(error);
        }
    };
};

export { validate };