import multer, { diskStorage, FileFilterCallback } from "multer";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";

interface MulterOptions {
    allowedTypes?: string[];
    maxFileSize?: number;
}

const multerUpload = ({
    allowedTypes = ["image/jpeg", "image/png"],
    maxFileSize = 5 * 1024 * 1024,
}: MulterOptions = {}) => {

    const uploadPath = path.resolve("uploads");

    if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
    }

    return multer({
        limits: {
            fileSize: maxFileSize,
        },

        fileFilter: (_req, file, cb: FileFilterCallback) => {
            if (!allowedTypes.includes(file.mimetype)) {
                return cb(new Error("Invalid file type"));
            }

            cb(null, true);
        },

        storage: diskStorage({
            destination: uploadPath,

            filename: (_req, file, cb) => {
                const extension = path.extname(file.originalname).toLowerCase();

                cb(null, `${crypto.randomUUID()}${extension}`);
            },
        }),
    });
};

const uploadSingleFile = (
    fieldName: string,
    options: MulterOptions = {}
) => {
    return multerUpload(options).single(fieldName);
};

const uploadFilesArray = (
    fieldName: string,
    maxCount: number,
    options: MulterOptions = {}
) => {
    return multerUpload(options).array(fieldName, maxCount);
};

const uploadFields = (
    fields: multer.Field[],
    options: MulterOptions = {}
) => {
    return multerUpload(options).fields(fields);
};

export {
    uploadSingleFile,
    uploadFilesArray,
    uploadFields,
};
