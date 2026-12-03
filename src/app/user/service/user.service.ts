import { ICloudProvider } from "../../../pkg/cloud/cloud.interface";
import { s3CloudProvider } from "../../../lib/cloud/init";
import AppError from "../../../lib/error/error";
import userRepository from "../repository/user.repository";

class UserService {
    private readonly cloudProvider: ICloudProvider = s3CloudProvider;
    private readonly userRepository = userRepository;

    async getUserProfile(userId: string) {
        const user = await this.userRepository.findUserById(userId);

        if (!user) {
            throw new AppError("User not found", 404);
        }

        return user;
    }

    async uploadProfilePicture(file: Express.Multer.File, userId: string): Promise<void> {
        const key: string = await this.cloudProvider.uploadFile(file, `users/${userId}`);

        await this.userRepository.update(
            { _id: userId },
            { profilePicturePath: key }
        );
    }

    async generatePresignedUrl(file: Partial<Express.Multer.File>, userId: string): Promise<string> {
        return this.cloudProvider.generatePresignedUrl(file, `users/${userId}`);
    }

    async deleteProfilePicture(userId: string): Promise<void> {
        const user = await this.userRepository.findUserById(userId);

        if (!user?.profilePicturePath) {
            throw new AppError("Profile picture not found", 404);
        }

        await this.cloudProvider.deleteFile(user.profilePicturePath);

        await this.userRepository.update(
            { _id: userId },
            { profilePicturePath: "" }
        );
    }
}

export default new UserService();
