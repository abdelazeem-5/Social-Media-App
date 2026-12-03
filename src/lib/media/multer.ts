import multer from "multer";

export function multerUpload(): multer.Multer {
    return multer({
        storage: multer.memoryStorage(),
        limits: {
            fileSize: 5 * 1024 * 1024,
        },
    });
}

export function multerUploadSingle(fieldName: string) {
    return multerUpload().single(fieldName);
}

export function multerUploadArray(
    fieldName: string,
    maxCount: number
) {
    return multerUpload().array(fieldName, maxCount);
}
