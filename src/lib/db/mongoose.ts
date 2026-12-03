// import mongoose from "mongoose";
// import { env } from "../config/env";

// mongoose.connect(env.db.url);


import mongoose from "mongoose";
import { env } from "../config/env";
import { logger } from "../../pkg/logger/logger";

const connectDB = async (): Promise<void> => {
    try {
        await mongoose.connect(env.db.url);
        logger.info("MongoDB connected successfully");
    } catch (error) {
        logger.error("MongoDB connection failed", {
            error: error instanceof Error ? error.message : error
        });
        throw error;
    }
};

export default connectDB;