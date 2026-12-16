export interface ICacheProvider {
    waitUntilReady(): Promise<void>;

    close(): Promise<void>;

    get(key: string): Promise<string | null>;

    set(key: string, value: string, ttl: number): Promise<"OK">;

    del(key: string): Promise<number>;

    delIfValue(key: string, expectedValue: string): Promise<boolean>;

    decrementCounter(key: string, initialValue: number, ttlSeconds: number): Promise<number>;

    ttl(key: string): Promise<number>;

    rotate(key: string, currentValue: string, newValue: string, ttl: number): Promise<boolean>;

    sAdd(key: string, value: string): Promise<number>;

    sRem(key: string, value: string): Promise<number>;

    sMembers(key: string): Promise<string[]>;

    sIsMember(key: string, value: string): Promise<boolean>;
}
