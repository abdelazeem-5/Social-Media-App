import { Router } from "express";
import authRouter from "./app/auth/auth.route";
import userRouter from "./app/user/user.route";
import commentRouter from "./app/comment/comment.route";
import postRouter from "./app/post/post.route";
import messageRouter from "./app/message/message.route";
import { GQLHandler } from "./graphql/graphql";
import { authGuard } from "./lib/auth/guard";

const router = Router();

router.use("/auth", authRouter);
router.use("/user", userRouter);
router.use("/comment", commentRouter);
router.use("/post", postRouter);
router.use("/message", messageRouter);
router.all("/graphql", authGuard, GQLHandler);


export { router };
