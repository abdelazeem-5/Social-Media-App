import { Router } from "express";
import { multerUploadSingle } from "../../lib/media/multer";
import { container } from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import { UserController } from "./controller/user.controller";
import { authGuard } from "../../lib/auth/guard";
import { validate } from "../../lib/validation/validation";
import { createGroupSchema } from "../../lib/validation/group.validation";
import { updateProfileSchema } from "./user.validation";

const router = Router();
const userController = container.resolve<UserController>(TOKENS.UserController);

router.get("/profile", authGuard, userController.getUserProfile);
router.patch("/profile", authGuard, validate(updateProfileSchema), userController.updateUserProfile);
router.post("/upload-profile-pic", authGuard, multerUploadSingle("pp"), userController.uploadProfilePicture);
router.post("/get-presigned-url", authGuard, userController.generatePresignedUrl);
router.delete("/profile-pic", authGuard, userController.deleteProfilePicture);

router.post("/create-friend-request", authGuard, userController.createFriendRequest);
router.get("/friend-requests/incoming", authGuard, userController.getIncomingFriendRequests);
router.delete("/friend-request/:requestId", authGuard, userController.cancelRequest);
router.patch("/friend-request/accept/:requestId", authGuard, userController.acceptRequest);
router.patch("/friend-request/decline/:requestId", authGuard, userController.declineRequest);
router.post("/block-user", authGuard, userController.blockUser);
router.delete("/block-user/:blockedUserId", authGuard, userController.unblockUser);
router.post("/group", authGuard, validate(createGroupSchema), userController.createGroup);
router.get("/groups", authGuard, userController.getGroups);
router.get('/friends', authGuard, userController.getFriends);

router.get("/search", authGuard, userController.searchUsers);
router.get("/suggestions", authGuard, userController.getUserSuggestions);
router.get("/follow-requests/incoming", authGuard, userController.getIncomingFollowRequests);
router.patch("/follow-requests/:requestId/accept", authGuard, userController.acceptFollowRequest);
router.patch("/follow-requests/:requestId/reject", authGuard, userController.rejectFollowRequest);
router.delete("/follow-requests/:requestId", authGuard, userController.cancelFollowRequest);
router.post("/:userId/follow", authGuard, userController.followUser);
router.delete("/:userId/follow", authGuard, userController.unfollowUser);
router.get("/:userId/followers", authGuard, userController.getFollowers);
router.get("/:userId/following", authGuard, userController.getFollowing);
router.get("/:userId/profile", authGuard, userController.getProfileById);

export default router;
