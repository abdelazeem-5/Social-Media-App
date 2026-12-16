import Redis from "ioredis";
import { ICacheProvider } from "./cache.interface";

interface IRedisConfig {
    host: string;
    port: number;
    password: string;
}

export class RedisCacheProvider implements ICacheProvider {
    private client: Redis;
    private readonly connectionPromise: Promise<void>;

    constructor(config: IRedisConfig) {
        this.client = new Redis({
            host: config.host,
            port: config.port,
            password: config.password,
            lazyConnect: true,
            maxLoadingRetryTime: 3
        });

    this.client.on("error", (err: Error): void => 
        console.log("redis server error:", err.message));

    this.connectionPromise = this.client.connect().then(() => undefined);

    }

    async waitUntilReady(): Promise<void> {
        await this.connectionPromise;
    }

    async close(): Promise<void> {
        if (this.client.status === "ready") {
            await this.client.quit();
            return;
        }

        this.client.disconnect();
    }

    async set(key: string, value: string, ttl: number): Promise<"OK"> {
        return this.client.set(key, value, "EX", ttl);
    }

    async get(key: string): Promise<string | null> {
        return this.client.get(key);
    }

    async del(key: string): Promise<number> {
        return this.client.del(key);
    }

    async delIfValue(key: string, expectedValue: string): Promise<boolean> {
        const script = `
            local current = redis.call("GET", KEYS[1])

            if current == ARGV[1] then
                return redis.call("DEL", KEYS[1])
            end

            return 0
        `;

        const result = await this.client.eval(script, 1, key, expectedValue);
        return result === 1;
    }

    async decrementCounter(
        key: string,
        initialValue: number,
        ttlSeconds: number
    ): Promise<number> {
        const script = `
            local current = redis.call("GET", KEYS[1])
            local initial = tonumber(ARGV[1])
            local ttl = tonumber(ARGV[2])

            if not current then
                local remaining = initial - 1
                redis.call("SET", KEYS[1], remaining, "EX", ttl)
                return remaining
            end

            local count = tonumber(current)
            if not count then
                return redis.error_reply("Counter value is not numeric")
            end

            if count <= 0 then
                return 0
            end

            local remaining = count - 1
            local remainingTtl = redis.call("PTTL", KEYS[1])
            if remainingTtl <= 0 then
                remainingTtl = ttl * 1000
            end

            redis.call("SET", KEYS[1], remaining, "PX", remainingTtl)
            return remaining
        `;

        const result = await this.client.eval(
            script,
            1,
            key,
            initialValue,
            ttlSeconds
        );

        return Number(result);
    }

    async ttl(key: string): Promise<number> {
        return this.client.ttl(key);
    }

    async sAdd(key: string, value: string): Promise<number> {
        return this.client.sadd(key, value);
    }

    async sRem(key: string, value: string): Promise<number> {
        return this.client.srem(key, value);
    }

    async sMembers(key: string): Promise<string[]> {
        return this.client.smembers(key);
    }

    async sIsMember(key: string, value: string): Promise<boolean> {
        const result = await this.client.sismember(key, value);
        return result === 1;
    }

    async rotate(
        key: string,
        currentValue: string,
        newValue: string,
        ttl: number
    ): Promise<boolean> {
        const script = `
            local current = redis.call("GET", KEYS[1])

            if current == ARGV[1] then
                redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3])
                return 1
            end

            return 0
        `;

    const result = await this.client.eval(script, 1, key, currentValue, newValue, ttl);

        return result === 1;
    }
}
