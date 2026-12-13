import "reflect-metadata";
import express, { Express } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { router } from "./route";
import { globalErrorHandler, invalidRouter } from "./lib/error/error.handler";
import { correlationId } from "./pkg/correlation/correlation-id";
import { firebaseProvider } from "./lib/notification/init";

export function createApp(): Express {
    const app: Express = express();

    app.use(cors({
        origin: "http://localhost:5500",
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
            console.error("FCM ERROR:", error);

            res.status(500).json({
                success: false,
                message: error instanceof Error ? error.message : "Unknown error"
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
