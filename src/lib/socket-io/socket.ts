import { Server } from "socket.io";
import type { DefaultEventsMap } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { socketAuth, type SocketData } from "./socket.auth";
import { logger } from "../../pkg/logger/logger";

export function initSocket(httpServer: HttpServer) {
    const io = new Server<
        DefaultEventsMap,
        DefaultEventsMap,
        DefaultEventsMap,
        SocketData
    >(httpServer, {
        cors: {
            origin: "http://localhost:5500",
            credentials: true,
        },
    });

    io.use(socketAuth);

    io.on("connection", (socket) => {
        logger.info("Socket connected", { socketId: socket.id });
        socket.on("disconnect", (reason) => {
            logger.disconnect("Socket disconnected", {
                socketId: socket.id,
                reason,
            });
        });
    });

    return io;
}
