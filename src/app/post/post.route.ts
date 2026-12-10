import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import { container } from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import { PostController } from "./controller/post.controller";
import { validate } from "../../lib/validation/validation";
import {createPostSchema , updatePostSchema} from "./validation/post.validation";

const router = Router();

const postController = container.resolve<PostController>(TOKENS.PostController);

router.use(authGuard);

router.post("/", validate(createPostSchema), postController.createPost);
router.get("/", postController.getAllPosts);
router.get("/:id", postController.getPostById);
router.patch("/:id", validate(updatePostSchema), postController.updatePost);
router.delete("/:id", postController.deletePost);

export default router;
