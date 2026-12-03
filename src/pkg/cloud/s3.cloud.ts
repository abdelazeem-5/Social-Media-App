import { ICloudProvider } from "./cloud.interface";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
} from "@aws-sdk/client-s3";
import { toSeconds } from "../utils/time";

interface S3Config {
    region: string;
    accessKey: string;
    secretAccessKey: string;
    bucketName: string;
}

export class S3CloudProvider implements ICloudProvider {
    private client: S3Client;
    private readonly bucketName: string;

    constructor(config: S3Config) {
        this.client = new S3Client({
            region: config.region,
            credentials: {
                accessKeyId: config.accessKey,
                secretAccessKey: config.secretAccessKey,
            },
        });

        this.bucketName = config.bucketName;
    }

    async uploadFile(file: Express.Multer.File , path: string): Promise<string> {
        const key = `${path}/${new Date().toISOString()}-${file.originalname}`;

        const command = new PutObjectCommand({
            Bucket: this.bucketName,
            Body: file.buffer,
            ContentType: file.mimetype,
            Key: key,
        });

        await this.client.send(command);
        return key;
    }

    async deleteFile(key: string): Promise<void> {
        const command = new DeleteObjectCommand({
            Bucket: this.bucketName,
            Key: key,
        });

        await this.client.send(command);
    }

    async getFile(key: string): Promise<Buffer> {
        const command = new GetObjectCommand({
            Bucket: this.bucketName,
            Key: key,
        });

        const response = await this.client.send(command);

        if (!response.Body) {
            throw new Error("File not found");
        }

        const file = await response.Body.transformToByteArray();

        return Buffer.from(file);
    }

    async generatePresignedUrl(file: Partial<Express.Multer.File> , path: string): Promise<string> {
        const key = `${path}/${new Date().toISOString()}-${file.originalname}`;

        const command = new PutObjectCommand({
            Bucket: this.bucketName,
            Key: key,
            ContentType: file.mimetype,
        });

        return await getSignedUrl(this.client, command, { expiresIn: toSeconds({ time: 1, unit: "minutes" }) });
    }
}


