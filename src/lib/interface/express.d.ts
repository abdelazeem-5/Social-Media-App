import { Express } from "express";

declare global {
    namespace Express {
        interface Request {
            correlationId: string;

            user?: {
                sub: string;
                email: string;
                userName: string;
            };

            file?: Express.Multer.File;
        }
    }
}

export {};