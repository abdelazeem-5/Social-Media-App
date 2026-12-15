import http from "http";
import mongoose from "mongoose";
import { createApp } from "./app";
import { env } from "./lib/config/env";
import { logger } from "./pkg/logger/logger";
import connectDB from "./lib/db/mongoose";
import {initSocket} from "./lib/socket-io/socket"
import { cacheProvider } from "./lib/cache/init";

const app = createApp();
const server = http.createServer(app);

const io = initSocket(server);


async function startServer() {
    try {
        await cacheProvider.waitUntilReady();
        logger.info("Redis connected successfully");

        await connectDB();

        await new Promise<void>((resolve, reject) => {
            const onError = (error: Error) => {
                server.off("listening", onListening);
                reject(error);
            };
            const onListening = () => {
                server.off("error", onError);
                logger.info(`Server listening on ${env.port}`);
                resolve();
            };

            server.once("error", onError);
            server.once("listening", onListening);
            server.listen(env.port);
        });
    } catch (error) {
        logger.error("Application startup failed", {
            error: error instanceof Error ? error.message : error
        });
        process.exit(1);
    }
}

let isShuttingDown = false;

async function shutdown() {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.info("Shutdown requested");

    try {
        await io.close();
        await mongoose.disconnect();
        await cacheProvider.close();
        logger.info("Application dependencies disconnected");
        process.exit(0);
    } catch (error) {
        logger.error("Shutdown failed", {
            error: error instanceof Error ? error.message : error
        });
        process.exit(1);
    }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
