import { Router } from "express";
import { multerUploadSingle } from "../../lib/media/multer";
import userController from "./controller/user.controller";
import { authGuard } from "../../lib/auth/guard";

const router = Router();

router.get("/profile", authGuard, userController.getUserProfile);
router.post("/upload-profile-pic", authGuard, multerUploadSingle("pp"), userController.uploadProfilePicture);
router.post("/get-presigned-url", authGuard, userController.generatePresignedUrl);
router.delete("/profile-pic", authGuard, userController.deleteProfilePicture);

export default router;