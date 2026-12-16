import { Server, Socket } from "socket.io";
import { container } from "../../../lib/di/container";
import { TOKENS } from "../../../lib/di/tokens";
import { MessageService } from "../service/message.service";
import AppError from "../../../lib/error/error";

interface PrivateMessage {
    text: string;
    to: string;
}

interface GroupMessage {
    text: string;
    groupId: string;
}

interface TypingPayload {
    to?: string;
    groupId?: string;
}

interface SendAcknowledgement {
    (result: { ok: true } | { ok: false; error: string }): void;
}

export function registerMessage(socket: Socket, io: Server) {
    const messageService = container.resolve<MessageService>(TOKENS.MessageService);
    const senderId = socket.data.user.sub;

    const broadcastTyping = async (data: TypingPayload, isTyping: boolean) => {
        const isGroup = typeof data?.groupId === "string";
        const targetId = isGroup ? data.groupId : data?.to;

        try {
            const recipientIds = await messageService.getTypingRecipients(
                senderId,
                isGroup ? "group" : "private",
                targetId
            );

            if (recipientIds.length === 0) return;

            io.to(recipientIds.map((recipientId) => `user:${recipientId}`)).emit("typing", {
                from: {
                    _id: senderId,
                    userName: socket.data.user.userName,
                },
                ...(isGroup ? { groupId: targetId } : {}),
                isTyping,
            });
        } catch {
        }
    };

    socket.on("typing", (data: TypingPayload) => {
        void broadcastTyping(data, true);
    });

    socket.on("typing:stop", (data: TypingPayload) => {
        void broadcastTyping(data, false);
    });

    socket.on("private:send", async (data: PrivateMessage, acknowledge?: SendAcknowledgement) => {
        try {
            const message = await messageService.sendPrivateMessage(senderId, data?.to, data?.text);

            io.to(`user:${data.to}`)
                .to(`user:${senderId}`)
                .emit("private:message", message.toJSON());

            acknowledge?.({ ok: true });
        } catch (error) {
            acknowledge?.({
                ok: false,
                error: error instanceof AppError && error.isOperational
                    ? error.message
                    : "Message could not be sent.",
            });
        }
    });

    socket.on("group:send", async (data: GroupMessage, acknowledge?: SendAcknowledgement) => {
        try {
            const { message, memberIds } = await messageService.sendGroupMessage(
                senderId,
                data?.groupId,
                data?.text
            );

            const memberRooms = memberIds.map((memberId) => `user:${memberId}`);
            io.to(memberRooms).emit("group:message", message.toJSON());

            acknowledge?.({ ok: true });
        } catch (error) {
            acknowledge?.({
                ok: false,
                error: error instanceof AppError && error.isOperational
                    ? error.message
                    : "Message could not be sent.",
            });
        }
    });
}
