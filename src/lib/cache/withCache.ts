import { RequestHandler } from "express";
import { container } from "../di/container";
import { TOKENS } from "../di/tokens";
import { ICacheProvider } from "../../pkg/cache/cache.interface";

const cacheProvider = container.resolve<ICacheProvider>(TOKENS.cacheProvider);

const withCache = (ttl = 3600): RequestHandler => {
    return async (req, res, next) => {
        if (req.method !== "GET") {
            return next();
        }

        const userScope = req.user
            ? req.user.sub
            : "public";

        const key = `cache:${userScope}:${req.originalUrl}`;

        let cached: string | null;

        try {
            cached = await cacheProvider.get(key);
        } catch (error) {
            console.error("Cache retrieval failed:", error);
            return next();
        }

        if (cached) {
            try {
                const data = JSON.parse(cached);

                res.setHeader("X-Cache", "HIT");
                return res.json(data);
            } catch (error) {
                console.error("Invalid cached data:", error);

                await cacheProvider.del(key).catch((deleteError: unknown) => {
                    console.error("Cache deletion failed:", deleteError);
                });
            }
        }

        const originalJson = res.json.bind(res);

        res.json = ((body: unknown) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                const serializedBody = JSON.stringify(body);

                if (serializedBody.length <= 1024 * 1024) {
                    void cacheProvider
                        .set(key, serializedBody, ttl)
                        .catch((error: unknown) => {
                            console.error("Cache storage failed:", error);
                        });
                }

                res.setHeader("X-Cache", "MISS");
            }

            return originalJson(body);
        }) as typeof res.json;

        next();
    };
};

export { withCache };