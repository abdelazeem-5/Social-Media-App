import "reflect-metadata";
import express, { Express } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { router } from "./route";
import { globalErrorHandler, invalidRouter } from "./lib/error/error.handler";
import { correlationId } from "./pkg/correlation/correlation-id";
import { firebaseProvider } from "./lib/notification/init";
import { logger } from "./pkg/logger/logger";
import { COOKIE_AUTH_ALLOWED_ORIGINS } from "./lib/auth/guard";

export function createApp(): Express {
    const app: Express = express();

    app.use(cors({
        origin: [...COOKIE_AUTH_ALLOWED_ORIGINS],
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        allowedHeaders: ["Content-Type", "Authorization"],
    }));

    app.use(express.json());
    app.use(cookieParser());

    app.post("/api/notifications/test", async (req, res) => {
        try {
            const { token } = req.body;

            await firebaseProvider.send(
                token,
                "Test Notification",
                "Hello! This is your first push notification."
            );

            res.status(200).json({
                success: true,
                message: "Notification sent successfully"
            });

        } catch (error) {
            logger.error("FCM test notification failed", {
                errorName: error instanceof Error ? error.name : "UnknownError",
            });

            res.status(500).json({
                success: false,
                message: "Notification could not be sent"
            });
        }
    });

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
