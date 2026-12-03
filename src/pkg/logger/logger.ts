interface LogMetadata {
    [key: string]: unknown;
}

type LogLevel = "error" | "debug" | "info";

class Logger {
    private static instance: Logger;

    private constructor() {
        if (Logger.instance) {
            return Logger.instance;
        }
    }

    log(
        level: LogLevel,
        message: string,
        metaData: LogMetadata = {}
    ): void {
        const messageObj = {
            level,
            message,
            timestamp: Date.now(),
            ...metaData
        };

        console.log(JSON.stringify(messageObj));
    }

    error(message: string, metaData: LogMetadata = {}): void {
        this.log("error", message, metaData);
    }

    debug(message: string, metaData: LogMetadata = {}): void {
        this.log("debug", message, metaData);
    }

    info(message: string, metaData: LogMetadata = {}): void {
        this.log("info", message, metaData);
    }

    static getInstance(): Logger {
        if (!Logger.instance) {
            Logger.instance = new Logger();
        }

        return Logger.instance;
    }
}

export const logger = Logger.getInstance();
