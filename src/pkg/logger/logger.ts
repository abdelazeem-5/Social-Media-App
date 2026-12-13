
interface LogMetadata {
    [key: string]: unknown;
}

type LogLevel = "error" | "debug" | "info" | "disconnect";

class Logger {
    private static instance: Logger;

    private constructor() {}

    log(
        level: LogLevel,
        message: string,
        metaData: LogMetadata = {}
    ): void {
        const metadata = Object.entries(metaData)
            .map(([key, value]) => `${key}: ${value}`)
            .join("  |  ");

        const icon =
            level === "error" ? "❌" :
            level === "disconnect" ? "⚠️" :
            "✅";

        console.log(
            `${icon} ${message}${metadata ? `  |  ${metadata}` : ""}`
        );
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

    disconnect(message: string, metaData: LogMetadata = {}): void {
        this.log("disconnect", message, metaData);
    }

    static getInstance(): Logger {
        if (!Logger.instance) {
            Logger.instance = new Logger();
        }

        return Logger.instance;
    }
}

export const logger = Logger.getInstance();
