import http from "http";
import mongoose from "mongoose";
import { createApp } from "./app";
import { env } from "./lib/config/env";
import { logger } from "./pkg/logger/logger";
import connectDB from "./lib/db/mongoose";

const app = createApp();
const server = http.createServer(app);

async function startServer(): Promise<void> {
    try {
        await connectDB();

        server.listen(env.port, () => {
            logger.info(`Server listening on ${env.port}`);
        });
    } catch (error) {
        logger.error("Application startup failed", {
            error: error instanceof Error ? error.message : error
        });
        process.exit(1);
    }
}

async function shutdown(): Promise<void> {
    logger.info("Shutdown requested");

    server.close(async () => {
        try {
            await mongoose.disconnect();
            logger.info("Database disconnected");
            process.exit(0);
        } catch (error) {
            logger.error("Shutdown failed", {
                error: error instanceof Error ? error.message : error
            });
            process.exit(1);
        }
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
