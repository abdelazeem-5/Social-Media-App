import { RequestHandler } from "express";
import AppError from "../error/error";
import { cacheProvider } from "../cache/init";

interface IdempotencyOptions {
    strict?: boolean;
    ttl?: number;
}

const idempotency = ({
    strict = true,
    ttl = 3600
}: IdempotencyOptions = {}): RequestHandler => {

    return async (req, res, next) => {
        try {
            const rawKey = req.headers["idempotency-key"];
            const idempotencyKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;

            if (!idempotencyKey) {
                if (strict) {
                    throw new AppError("Missing idempotency key", 400);
                }

                return next();
            }

            if (idempotencyKey.length > 128) {
                throw new AppError("Idempotency key is too long", 400);
            }

            const userScope = req.user?.sub ?? "anonymous";

            const key = `idempotency:${userScope}:${req.method}:${req.originalUrl}:${idempotencyKey}`;

            const cached = await cacheProvider.get(key);

            if (cached) {
                const previous = JSON.parse(cached) as {
                    statusCode: number;
                    body: unknown;
                };

                res.setHeader("Idempotency-Replayed", "true");

                return res.status(previous.statusCode).json(previous.body);
            }

            const originalJson = res.json.bind(res);

            res.json = ((body: unknown) => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    void cacheProvider
                        .set(
                            key,
                            JSON.stringify({
                                statusCode: res.statusCode,
                                body
                            }),
                            ttl
                        )
                        .catch((error: unknown) => {
                            console.error("Idempotency cache error:", error);
                        });
                }

                return originalJson(body);
            }) as typeof res.json;

            next();

        } catch (error) {
            next(error);
        }
    };
};

export { idempotency };
