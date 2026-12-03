import express, { Express } from "express";
import cookieParser from "cookie-parser";
import { router } from "./route";
import {globalErrorHandler , invalidRouter} from "./lib/error/error.handler";
import { correlationId } from "./pkg/correlation/correlation-id";

export function createApp(): Express {
    const app: Express = express();

    app.use(express.json());
    app.use(cookieParser());

    app.get("/health", (_req, res) => {
        res.status(200).json({
            success: true,
            message: "Server is healthy"
        });
    });

    app.use(correlationId);
    app.use("/api", router);
    app.use(invalidRouter);
    app.use(globalErrorHandler);

    return app;
}
