import { Router } from "express";
import { container } from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import { authGuard } from "../../lib/auth/guard";
import { MessageController } from "./controller/message.controller";

const router = Router();
const messageController = container.resolve<MessageController>(TOKENS.MessageController);

router.get("/private/:id", authGuard, messageController.getPrivateMessages);
router.get("/group/:id", authGuard, messageController.getGroupMessages);

export default router;
