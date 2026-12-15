import { Request, Response, NextFunction } from "express";
import { inject, injectable } from "tsyringe";
import AppError from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { MessageService } from "../service/message.service";

@injectable()
export class MessageController {
    constructor(
        @inject(TOKENS.MessageService)
        private readonly messageService: MessageService
    ) {}

    getPrivateMessages = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const messages = await this.messageService.getPrivateMessages(
                req.user.sub,
                req.params.id as string
            );

            res.status(200).json({
                success: true,
                message: "Private conversation retrieved successfully",
                data: messages,
            });
        } catch (error) {
            next(error);
        }
    };

    getGroupMessages = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AppError("Unauthorized", 401);
            }

            const messages = await this.messageService.getGroupMessages(
                req.user.sub,
                req.params.id as string
            );

            res.status(200).json({
                success: true,
                message: "Group conversation retrieved successfully",
                data: messages,
            });
        } catch (error) {
            next(error);
        }
    };
}