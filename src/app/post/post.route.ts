import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import postController from "./controller/post.controller";

const router = Router();

router.post("/", authGuard, postController.createPost);
router.get("/", authGuard, postController.getAllPosts);
router.get("/:id", authGuard, postController.getPostById);
router.patch("/:id", authGuard, postController.updatePost);
router.delete("/:id", authGuard, postController.deletePost);

export default router;
