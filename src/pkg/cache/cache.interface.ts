export interface ICacheProvider {
    get(key: string): Promise<string | null>;

    set(key: string, value: string, ttl: number): Promise<"OK">;

    del(key: string): Promise<number>;

    ttl(key: string): Promise<number>;

    rotate(
        key: string,
        currentValue: string,
        newValue: string,
        ttl: number
    ): Promise<boolean>;
}
