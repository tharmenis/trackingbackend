import { describe, it, expect, vi } from "vitest";
import { createCachedVehicleFetcher } from "./vehicle-position-cache.service.js";
import { VehicleStatus } from "../types.js";
function makeVehicles(n = 1) {
    return Array.from({ length: n }, (_, i) => ({
        id: `vehicle-${i}`,
        name: `Vehicle ${i}`,
        type: "CarAsset",
        location: { lat: 39.6 + i, lng: 19.7 + i },
        speed: 50 + i,
        heading: 90,
        signal: 80,
        status: VehicleStatus.ONLINE,
        lastUpdated: Date.now(),
        imei: `imei-${i}`,
    }));
}
/** A deferred that lets the test control when the underlying fetch resolves. */
function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}
/** A controllable clock for the cache's TTL logic. */
function makeClock() {
    let t = 0;
    return {
        now: () => t,
        advance: (ms) => {
            t += ms;
        },
    };
}
describe("createCachedVehicleFetcher", () => {
    const TTL = 1000;
    it("N concurrent calls for the same realm within TTL result in exactly 1 upstream call", async () => {
        const fetchVehicles = vi.fn(async () => makeVehicles(1));
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL);
        const results = await Promise.all([
            cached("realm-a", "t1"),
            cached("realm-a", "t2"),
            cached("realm-a", "t3"),
        ]);
        expect(fetchVehicles).toHaveBeenCalledTimes(1);
        expect(fetchVehicles).toHaveBeenCalledWith("realm-a", "t1");
        expect(results).toHaveLength(3);
        expect(results[0]).toEqual(results[1]);
        expect(results[0]).toEqual(results[2]);
    });
    it("a call after TTL expiry triggers a fresh upstream call", async () => {
        const clock = makeClock();
        const fetchVehicles = vi.fn(async () => makeVehicles(1));
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL, clock.now);
        await cached("realm-a", "t1");
        // First call is served from cache.
        await cached("realm-a", "t2");
        expect(fetchVehicles).toHaveBeenCalledTimes(1);
        // Advance past TTL, then the next call must go upstream again.
        clock.advance(TTL + 1);
        await cached("realm-a", "t3");
        expect(fetchVehicles).toHaveBeenCalledTimes(2);
    });
    it("an upstream rejection propagates to all waiting callers and leaves the cache unpopulated", async () => {
        const d = deferred();
        const fetchVehicles = vi.fn(() => d.promise);
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL);
        const p1 = cached("realm-a", "t1");
        const p2 = cached("realm-a", "t2");
        d.reject(new Error("upstream down"));
        await expect(p1).rejects.toThrow("upstream down");
        await expect(p2).rejects.toThrow("upstream down");
        expect(fetchVehicles).toHaveBeenCalledTimes(1);
        // Cache left unpopulated: the next call must go upstream again.
        const d2 = deferred();
        fetchVehicles.mockReturnValueOnce(d2.promise);
        const p3 = cached("realm-a", "t3");
        d2.resolve(makeVehicles(1));
        await expect(p3).resolves.toHaveLength(1);
        expect(fetchVehicles).toHaveBeenCalledTimes(2);
    });
    it("two different realms polled concurrently never share a cache entry or in-flight promise", async () => {
        const da = deferred();
        const db = deferred();
        const fetchVehicles = vi
            .fn()
            .mockReturnValueOnce(da.promise)
            .mockReturnValueOnce(db.promise);
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL);
        const pa = cached("realm-a", "t");
        const pb = cached("realm-b", "t");
        expect(fetchVehicles).toHaveBeenCalledTimes(2);
        da.resolve(makeVehicles(1));
        db.resolve(makeVehicles(2));
        const [ra, rb] = await Promise.all([pa, pb]);
        expect(ra).toHaveLength(1);
        expect(rb).toHaveLength(2);
    });
    it("a request after TTL expiry while another poll is in flight joins the in-flight promise", async () => {
        const clock = makeClock();
        // First poll resolves and warms the cache.
        const fetchVehicles = vi.fn(async () => makeVehicles(1));
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL, clock.now);
        await cached("realm-a", "t1");
        // Advance past TTL; start a slow refresh, then a second request lands.
        clock.advance(TTL + 1);
        const d = deferred();
        fetchVehicles.mockReturnValueOnce(d.promise);
        const p1 = cached("realm-a", "t2");
        const p2 = cached("realm-a", "t3");
        // Both must be awaiting the SAME in-flight promise — no second upstream call.
        expect(fetchVehicles).toHaveBeenCalledTimes(2);
        d.resolve(makeVehicles(3));
        const [r1, r2] = await Promise.all([p1, p2]);
        expect(r1).toHaveLength(3);
        expect(r2).toHaveLength(3);
        expect(fetchVehicles).toHaveBeenCalledTimes(2);
    });
    it("a failed refresh evicts a previous warm entry — next request goes upstream", async () => {
        const clock = makeClock();
        const fetchVehicles = vi.fn(async () => makeVehicles(1));
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL, clock.now);
        // Warm the cache.
        await cached("realm-a", "t1");
        expect(fetchVehicles).toHaveBeenCalledTimes(1);
        // Advance past TTL, then a refresh fails.
        clock.advance(TTL + 1);
        fetchVehicles.mockRejectedValueOnce(new Error("boom"));
        await expect(cached("realm-a", "t2")).rejects.toThrow("boom");
        // The failed refresh must NOT leave the stale warm entry: next call goes upstream.
        fetchVehicles.mockResolvedValueOnce(makeVehicles(5));
        const result = await cached("realm-a", "t3");
        expect(result).toHaveLength(5);
        expect(fetchVehicles).toHaveBeenCalledTimes(3);
    });
    it("a token-fetch rejection (outside the cache) propagates per-request and is not deduped", async () => {
        // This case is about the ROUTE boundary: the cache wraps only fetchVehicles.
        // Here we simulate the route calling getTokenForRealm (which rejects) BEFORE
        // reaching the cache — the cache must never see that call, and each request
        // fails independently.
        const fetchVehicles = vi.fn(async () => makeVehicles(1));
        const cached = createCachedVehicleFetcher(fetchVehicles, TTL);
        const getTokenForRealm = vi
            .fn()
            .mockRejectedValueOnce(new Error("token down"))
            .mockRejectedValueOnce(new Error("token down"));
        const attempt = async () => {
            const token = await getTokenForRealm();
            return cached("realm-a", token);
        };
        await expect(attempt()).rejects.toThrow("token down");
        await expect(attempt()).rejects.toThrow("token down");
        // The cache never saw an upstream call (token fetch is outside it).
        expect(fetchVehicles).not.toHaveBeenCalled();
        expect(getTokenForRealm).toHaveBeenCalledTimes(2);
    });
});
