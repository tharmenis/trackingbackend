import { describe, expect, it } from "vitest";
import { LivePositionStore } from "./live-position-store.js";
import { VehicleStatus } from "../types.js";
function makeAsset(overrides = {}) {
    return {
        id: "asset-1",
        name: "Vehicle A",
        type: "CarAsset",
        location: { lat: 52.1, lng: 4.3 },
        speed: 25,
        heading: 90,
        status: VehicleStatus.ONLINE,
        lastUpdated: 1717200000000,
        ...overrides,
    };
}
describe("LivePositionStore", () => {
    it("keeps realm partitions isolated and rejects older events", () => {
        const store = new LivePositionStore();
        store.replaceSnapshot("realm-a", [makeAsset()], "2026-07-21T10:00:00.000Z");
        store.replaceSnapshot("realm-b", [makeAsset({ id: "asset-b", name: "Vehicle B" })], "2026-07-21T10:00:00.000Z");
        const updated = store.upsertEvent("realm-a", "asset-1", { location: { lat: 53.2, lng: 5.4 }, lastUpdated: 1717203600000 }, "2026-07-21T10:01:00.000Z");
        const ignored = store.upsertEvent("realm-a", "asset-1", { location: { lat: 10, lng: 10 }, lastUpdated: 1717200000000 }, "2026-07-21T10:02:00.000Z");
        expect(updated).toBe(true);
        expect(ignored).toBe(false);
        expect(store.getAssets("realm-a")).toEqual([
            expect.objectContaining({
                id: "asset-1",
                location: { lat: 53.2, lng: 5.4 },
                lastUpdated: 1717203600000,
            }),
        ]);
        expect(store.getAssets("realm-b")).toEqual([
            expect.objectContaining({
                id: "asset-b",
                location: { lat: 52.1, lng: 4.3 },
            }),
        ]);
        expect(store.getSummary("realm-a").seeded).toBe(true);
        expect(store.getSummary("realm-a").dataAsOf).toBe("2026-07-21T10:01:00.000Z");
    });
});
