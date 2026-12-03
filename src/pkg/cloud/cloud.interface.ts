// export interface ICloudProvider {
//     uploadFile(file: Express.Multer.File, path: string): Promise<string>;

//     deleteFile(key: string): Promise<void>;

//     getFile(key: string): Promise<Buffer>;

//     generatePresignedUrl(key: string, expiresIn: number): Promise<string>;
// }

export interface ICloudProvider {
    uploadFile(file: Express.Multer.File, path: string): Promise<string>;

    deleteFile(key: string): Promise<void>;

    getFile(key: string): Promise<Buffer>;

    generatePresignedUrl(file: Partial<Express.Multer.File> , path: string): Promise<string>;
}