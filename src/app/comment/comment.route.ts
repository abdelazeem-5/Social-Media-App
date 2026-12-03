import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import commentController from "./controller/comment.controller";

const router = Router();

router.post("/:postId", authGuard, commentController.createComment);
router.get("/post/:postId", authGuard, commentController.getPostComments);
router.get("/:id", authGuard, commentController.getCommentById);
router.patch("/:id", authGuard, commentController.updateComment);
router.delete("/:id", authGuard, commentController.deleteComment);

export default router;
