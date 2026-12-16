import { Server } from "socket.io";
import type { DefaultEventsMap } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { socketAuth, type SocketData } from "./socket.auth";
import { logger } from "../../pkg/logger/logger";
import {registerMessage} from "../../app/message/socket-io/socket"
import { cacheProvider } from "../cache/init";
import { container } from "../di/container";
import { TOKENS } from "../di/tokens";
import { FriendListRepository } from "../../app/user/repository/friend-list.repository";

function getUserSocketCount(io: Server, userId: string): number {
    return io.sockets.adapter.rooms.get(`user:${userId}`)?.size ?? 0;
}

async function notifyFriends(
    io: Server,
    friendListRepository: FriendListRepository,
    userId: string,
    event: "presence:online" | "presence:offline",
    expectedConnectionState: "connected" | "disconnected"
) {
    try {
        const friendships = await friendListRepository.getMany({
            $or: [
                { userId },
                { friendId: userId },
            ],
        });

        const friendIds = new Set<string>();
        for (const friendship of friendships) {
            const rowUserId = friendship.userId.toString();
            const rowFriendId = friendship.friendId.toString();
            const friendId = rowUserId === userId ? rowFriendId : rowUserId;

            if (friendId !== userId) friendIds.add(friendId);
        }

        const stillInExpectedState = expectedConnectionState === "connected"
            ? getUserSocketCount(io, userId) > 0
            : getUserSocketCount(io, userId) === 0;

        if (!stillInExpectedState || friendIds.size === 0) return;

        io.to([...friendIds].map((friendId) => `user:${friendId}`))
            .emit(event, { userId });
    } catch (error) {
        logger.error("Could not notify friends about user presence", {
            userId,
            event,
            error: error instanceof Error ? error.message : error,
        });
    }
}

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
    const friendListRepository = container.resolve<FriendListRepository>(TOKENS.FriendListRepository);

    io.on("connection", (socket) => {
        logger.info("Socket connected", { socketId: socket.id });
        socket.use((_packet, next) => {
            const sessionId = socket.data.user?.sessionId;

            if (!sessionId) {
                next(new Error("Authentication required"));
                socket.disconnect(true);
                return;
            }

            void cacheProvider.get(`auth:session:${sessionId}`).then((session) => {
                if (!session) {
                    next(new Error("Session expired or revoked"));
                    socket.disconnect(true);
                    return;
                }

                next();
            }).catch(() => {
                next(new Error("Authentication service unavailable"));
                socket.disconnect(true);
            });
        });

        socket.on("disconnect", (reason) => {
            logger.disconnect("Socket disconnected", {
                socketId: socket.id,
                reason,
            });
        });

        const userId = socket.data.user.sub;
        const userRoom = `user:${userId}`;
        socket.join(userRoom);

        if (getUserSocketCount(io, userId) === 1) {
            void notifyFriends(
                io,
                friendListRepository,
                userId,
                "presence:online",
                "connected"
            );
        }

        socket.on("disconnecting", () => {
            if (getUserSocketCount(io, userId) === 1) {
                void notifyFriends(
                    io,
                    friendListRepository,
                    userId,
                    "presence:offline",
                    "disconnected"
                );
            }
        });

        registerMessage(socket, io);
    });

    return io;
}
