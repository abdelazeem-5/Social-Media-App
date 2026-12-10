import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import { container } from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import { CommentController } from "./controller/comment.controller";

const router = Router();

const commentController = container.resolve<CommentController>(TOKENS.CommentController);

router.use(authGuard);

router.post("/:postId", commentController.createComment);
router.get("/post/:postId", commentController.getPostComments);
router.get("/:id", commentController.getCommentById);
router.patch("/:id", commentController.updateComment);
router.delete("/:id", commentController.deleteComment);

export default router;