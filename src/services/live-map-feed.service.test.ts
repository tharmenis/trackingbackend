import { beforeEach, describe, expect, it, vi } from "vitest";
import { LiveMapFeedService } from "./live-map-feed.service.js";
import { LivePositionStore } from "./live-position-store.js";
import { RealmRegistry, type RealmRecord } from "./realm-registry.js";
import { AssetService } from "./asset.service.js";
import { AuthService } from "./auth.service.js";
import { VehicleStatus } from "../types.js";

class FakeSocket {
  readyState = 1;
  send = vi.fn();
  close = vi.fn();
  terminate = vi.fn();
  ping = vi.fn();
  private readonly listeners = new Map<string, Array<(...args: Array<unknown>) => void>>();

  on(event: "open" | "message" | "close" | "error" | "pong", listener: (...args: Array<unknown>) => void) {
    const existing = this.listeners.get(event) ?? [];
    existing.push(listener);
    this.listeners.set(event, existing);
    return this;
  }

  emit(event: "open" | "message" | "close" | "error" | "pong", ...args: Array<unknown>) {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(...args);
    }
  }
}

function makeRealm(): RealmRecord {
  const now = new Date().toISOString();
  return {
    id: "realm-1",
    realmName: "realm-a",
    orgSlug: "realm-a",
    displayName: "Realm A",
    serviceAccountClientId: "client-a",
    serviceAccountSecretEnc: RealmRegistry.encryptSecret("secret-a", "master-key"),
    enabled: true,
    createdAt: now,
    updatedAt: now,
  };
}

describe("LiveMapFeedService", () => {
  const assetService = {
    fetchVehiclesForRealm: vi.fn(),
  } as unknown as AssetService;
  const authService = {
    getTokenFor: vi.fn(),
  } as unknown as AuthService;
  const registry = {
    list: vi.fn(),
    subscribe: vi.fn(),
    findByRealmName: vi.fn(),
  } as unknown as RealmRegistry;

  let sockets: Array<FakeSocket>;
  let store: LivePositionStore;

  beforeEach(() => {
    sockets = [];
    store = new LivePositionStore();
    vi.clearAllMocks();
    process.env.MASTER_ENCRYPTION_KEY = "master-key";
    vi.mocked(authService.getTokenFor).mockResolvedValue("token-123");
    vi.mocked(assetService.fetchVehiclesForRealm).mockResolvedValue([
      {
        id: "asset-1",
        name: "Vehicle A",
        type: "CarAsset",
        location: { lat: 52.1, lng: 4.3 },
        speed: 15,
        heading: 90,
        status: VehicleStatus.ONLINE,
        lastUpdated: 1717200000000,
      },
    ]);
    vi.mocked(registry.list).mockReturnValue([makeRealm()]);
    vi.mocked(registry.subscribe).mockReturnValue(vi.fn());
  });

  it("seeds from OpenRemote and applies websocket updates", async () => {
    const service = new LiveMapFeedService(
      assetService,
      authService,
      registry,
      store,
      {
        openRemoteUrl: "https://openremote.example.com",
        webSocketFactory: () => {
          const socket = new FakeSocket();
          sockets.push(socket);
          return socket;
        },
        random: () => 0,
        now: () => Date.parse("2026-07-21T10:00:00.000Z"),
      },
    );

    await service.syncWithRegistry();

    expect(vi.mocked(assetService.fetchVehiclesForRealm)).toHaveBeenCalledTimes(1);
    expect(service.hasSeed("realm-a")).toBe(true);
    expect(sockets).toHaveLength(1);

    sockets[0].emit("open");
    expect(sockets[0].send).toHaveBeenCalledWith(
      expect.stringContaining("SUBSCRIBE:"),
    );

    sockets[0].emit(
      "message",
      Buffer.from(
        `TRIGGERED:${JSON.stringify({
          events: [
            {
              assetId: "asset-1",
              attributeName: "location",
              location: { type: "Point", coordinates: [4.8, 52.3] },
              timestamp: 1717203600000,
            },
          ],
        })}`,
      ),
    );

    expect(service.getAssetsForRealm("realm-a")[0]).toEqual(
      expect.objectContaining({
        location: { lat: 52.3, lng: 4.8 },
        lastUpdated: 1717203600000,
      }),
    );
    expect(service.getRealmSummary("realm-a").eventsProcessed).toBe(1);

    service.stop();
  });
});