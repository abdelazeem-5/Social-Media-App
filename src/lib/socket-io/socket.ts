import { DefaultEventsMap, Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { socketAuth, SocketData } from "./socket.auth";



export function initSocket(httpServer: HttpServer) {

    const io = new Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>(httpServer, {
        cors: {
            origin: "http://localhost:5500",
            credentials: true,
        }
    });

    io.use(socketAuth);

    io.on('connection', (socket) => {
        console.log('✅ new user connected' ,  "  ID:⚡", socket.id, "⚡");
    });
}
