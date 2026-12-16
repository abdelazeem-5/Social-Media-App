import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import { container } from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import { CommentController } from "./controller/comment.controller";
import { createCommentSchema, updateCommentSchema } from "./comment.validation";
import { validate } from "../../lib/validation/validation";

const router = Router();

const commentController = container.resolve<CommentController>(TOKENS.CommentController);

router.use(authGuard);

router.post("/:postId", validate(createCommentSchema), commentController.createComment);
router.get("/post/:postId", commentController.getPostComments);
router.get("/:id", commentController.getCommentById);
router.patch("/:id", validate(updateCommentSchema), commentController.updateComment);
router.delete("/:id", commentController.deleteComment);

export default router;
