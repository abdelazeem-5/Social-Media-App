import { ErrorRequestHandler, RequestHandler } from "express";
import { logger } from "../../pkg/logger/logger";
import AppError from "./error";

const globalErrorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    logger.error(err.message, {
        stack: err.stack,
        correlationId: req.correlationId
    });

    if (err instanceof AppError && err.isOperational) {
        return res.status(err.statusCode).json({
            message: err.message,
            success: false
        });
    }

    return res.status(500).json({
        message: "Something went wrong",
        success: false
    });
};

const invalidRouter: RequestHandler = (_req, _res, next) => {
    next(new AppError("Invalid router", 404));
};

export {
    globalErrorHandler,
    invalidRouter
};
