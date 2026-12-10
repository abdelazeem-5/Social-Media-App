import { config } from "dotenv";
import { z } from "zod";

config();

const schema = z.object({
    PORT: z.coerce.number().int().positive().default(3000),

    MONGODB_URL: z.string().trim().min(1),

    JWT_SECRET: z.string().trim().min(1),
    JWT_ACCESS_SECRET: z.string().trim().min(1),
    JWT_REFRESH_SECRET: z.string().trim().min(1),

    EMAIL_HOST: z.string().trim().min(1),
    EMAIL_PORT: z.coerce.number().int().positive(),

    GOOGLE_CLIENT_ID: z.string().trim().min(1),

    REDIS_HOST: z.string().trim().min(1),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASS: z.string().trim(),

    MAILJET_API_KEY: z.string().trim().min(1),
    MAILJET_API_SECRET: z.string().trim().min(1),
    MAILJET_FROM_EMAIL: z.string().trim().email(),
    MAILJET_FROM_NAME: z.string().trim().min(1),

    S3_REGION: z.string().trim().min(1),
    S3_BUCKET_NAME: z.string().trim().min(1),
    S3_ACCESS_KEY: z.string().trim().min(1),
    S3_SECRET_KEY: z.string().trim().min(1),
});

const parsed = schema.parse(process.env);

export const env = {
    port: parsed.PORT,

    db: {
        url: parsed.MONGODB_URL,
    },

    google: {
        webClientId: parsed.GOOGLE_CLIENT_ID,
    },

    redis: {
        host: parsed.REDIS_HOST,
        port: parsed.REDIS_PORT,
        password: parsed.REDIS_PASS,
    },

    nodemailer: {
        host: parsed.EMAIL_HOST,
        port: parsed.EMAIL_PORT,
        user: parsed.MAILJET_API_KEY,
        password: parsed.MAILJET_API_SECRET,
        fromEmail: parsed.MAILJET_FROM_EMAIL,
        fromName: parsed.MAILJET_FROM_NAME,
    },

    jwt: {
        secret: parsed.JWT_SECRET,
        accessSecret: parsed.JWT_ACCESS_SECRET,
        refreshSecret: parsed.JWT_REFRESH_SECRET,
    },

    mailjet: {
        apiKey: parsed.MAILJET_API_KEY,
        apiSecret: parsed.MAILJET_API_SECRET,
        fromEmail: parsed.MAILJET_FROM_EMAIL,
        fromName: parsed.MAILJET_FROM_NAME,
    },

    s3: {
        region: parsed.S3_REGION,
        bucketName: parsed.S3_BUCKET_NAME,
        accessKey: parsed.S3_ACCESS_KEY,
        secretKey: parsed.S3_SECRET_KEY,
    },
};
