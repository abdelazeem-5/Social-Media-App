import { container } from "tsyringe";
import { AuthService } from "../../app/auth/service/auth.service";
import { AuthController } from "../../app/auth/controller/auth.controller";
import { UserRepository } from "../../app/user/repository/user.repository";
import { UserService } from "../../app/user/service/user.service";
import { UserController } from "../../app/user/controller/user.controller";
import { PostRepository } from "../../app/post/repository/post.repository";
import { PostService } from "../../app/post/service/post.service";
import { PostController } from "../../app/post/controller/post.controller";
import { CommentRepository } from "../../app/comment/repository/comment.repositoy";
import { CommentService } from "../../app/comment/service/comment.service";
import { CommentController } from "../../app/comment/controller/comment.controller";
import { TOKENS } from "./tokens";
import { s3CloudProvider } from "../cloud/init";
import { cacheProvider } from "../cache/init";
import {mailjetProvider , nodemailerProvider , firebaseProvider} from "../notification/init";

import { BlockedListRepository } from "../../app/user/repository/block-list.repository";
import { FriendListRepository } from "../../app/user/repository/friend-list.repository";
import { FriendRequestRepository } from "../../app/user/repository/friend-requests.repository";
import { MessageRepository } from "../../app/message/repository/message.repository";
import { GroupRepository } from "../../app/user/repository/group.repository";
import { UserFollowRepository } from "../../app/user/repository/user-follow.repository";
import { MessageService } from "../../app/message/service/message.service";
import { MessageController } from "../../app/message/controller/message.controller";


// Repositories
container.registerSingleton(TOKENS.UserRepository, UserRepository);
container.registerSingleton(TOKENS.PostRepository, PostRepository);
container.registerSingleton(TOKENS.CommentRepository, CommentRepository);
container.registerSingleton(TOKENS.BlockedListRepository, BlockedListRepository);
container.registerSingleton(TOKENS.FriendListRepository, FriendListRepository);
container.registerSingleton(TOKENS.FriendRequestRepository, FriendRequestRepository);
container.registerSingleton(TOKENS.MessageRepository, MessageRepository);
container.registerSingleton(TOKENS.GroupRepository, GroupRepository);
container.registerSingleton(TOKENS.UserFollowRepository, UserFollowRepository);

// Services
container.registerSingleton(TOKENS.AuthService, AuthService);
container.registerSingleton(TOKENS.UserService, UserService);
container.registerSingleton(TOKENS.PostService, PostService);
container.registerSingleton(TOKENS.CommentService, CommentService);
container.registerSingleton(TOKENS.MessageService, MessageService);

// Controllers
container.registerSingleton(TOKENS.AuthController, AuthController);
container.registerSingleton(TOKENS.UserController, UserController);
container.registerSingleton(TOKENS.PostController, PostController);
container.registerSingleton(TOKENS.CommentController, CommentController);
container.registerSingleton(TOKENS.MessageController, MessageController);

// Providers
container.registerInstance(TOKENS.CloudProvider, s3CloudProvider);
container.registerInstance(TOKENS.cacheProvider, cacheProvider);
container.registerInstance(TOKENS.NodemailerProvider, nodemailerProvider);
container.registerInstance(TOKENS.MailjetProvider, mailjetProvider);
container.registerInstance(TOKENS.FirebaseProvider, firebaseProvider);

export { container };
