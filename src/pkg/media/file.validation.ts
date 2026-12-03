import { RequestHandler } from "express";
import { fileTypeFromBuffer } from "file-type";
import fs from "node:fs/promises";
import AppError from "../../lib/error/error";

export const allowedFields = {
    images: ["image/png", "image/jpeg"],
    files: ["application/pdf", "application/msword"],
    videos: ["video/mp4"],
    audios: ["audio/mpeg"],
};

const fileValidation = (
    allowedTypes: string[] = allowedFields.images
): RequestHandler => {
    return async (req, res, next) => {
        try {
            if (!req.file) {
                throw new AppError("No file uploaded", 400);
            }

            if (req.file.size > 5 * 1024 * 1024) {
                throw new AppError("File size exceeds the allowed limit", 400);
            }

            const filePath = req.file.path;

            try {
                const buffer = await fs.readFile(filePath);
                const type = await fileTypeFromBuffer(buffer);

                if (!type || !allowedTypes.includes(type.mime)) {
                    throw new AppError("Invalid file type", 400);
                }
            } catch (error) {
                await fs.unlink(filePath).catch(() => undefined);
                throw error;
            }

            next();
        } catch (error) {
            next(error);
        }
    };
};

export { fileValidation };
