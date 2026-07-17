import axios from "axios";
import { VehicleStatus } from "../types.js";
import { RealmRegistry } from "./realm-registry.js";
/** Threshold in ms — if last update is older than this, vehicle is offline */
const OFFLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes
/**
 * Parse a single OpenRemote asset JSON object into our VehicleAsset model.
 */
export function parseAsset(asset, now = Date.now()) {
    const location = extractLocation(asset.attributes?.location);
    const speed = extractNumber(asset.attributes?.speed);
    const heading = extractNumber(asset.attributes?.direction ?? asset.attributes?.heading);
    const lastUpdated = extractTimestamp(asset.attributes);
    const status = determineStatus(lastUpdated, now);
    return {
        id: asset.id,
        name: asset.name,
        type: asset.type,
        location,
        speed,
        heading,
        status,
        lastUpdated,
    };
}
function extractLocation(attr) {
    if (!attr || !attr.value)
        return null;
    const val = attr.value;
    // GeoJSON Point: { type: "Point", coordinates: [lng, lat] }
    if (val.type === "Point" && Array.isArray(val.coordinates) && val.coordinates.length >= 2) {
        const [lng, lat] = val.coordinates;
        if (typeof lat === "number" && typeof lng === "number" && isFinite(lat) && isFinite(lng)) {
            return { lat, lng };
        }
    }
    return null;
}
function extractNumber(attr) {
    if (!attr || attr.value == null)
        return null;
    const num = Number(attr.value);
    return isFinite(num) ? num : null;
}
function extractTimestamp(attributes) {
    if (!attributes)
        return 0;
    let latest = 0;
    for (const key of Object.keys(attributes)) {
        const ts = attributes[key]?.timestamp;
        if (typeof ts === "number" && ts > latest) {
            latest = ts;
        }
    }
    return latest;
}
function determineStatus(lastUpdated, now) {
    if (lastUpdated === 0)
        return VehicleStatus.OFFLINE;
    return now - lastUpdated <= OFFLINE_THRESHOLD_MS ? VehicleStatus.ONLINE : VehicleStatus.OFFLINE;
}
/**
 * Service that queries OpenRemote
 * for vehicle assets via the backend proxy pattern.
 */
export class AssetService {
    constructor(authService, config) {
        this.authService = authService;
        this.openRemoteUrl = config?.openRemoteUrl || process.env.OPENREMOTE_URL || "";
    }
    async fetchVehiclesForRealm(realm) {
        const assets = await this.fetchAssetsForRealm(realm, ["ThingAsset", "CarAsset", "VehicleAsset"]);
        const now = Date.now();
        return assets.map((asset) => parseAsset(asset, now));
    }
    async fetchAssetsForRealm(realm, types) {
        const masterKey = process.env.MASTER_ENCRYPTION_KEY;
        if (!masterKey) {
            throw new Error("MASTER_ENCRYPTION_KEY is required to decrypt service account credentials");
        }
        const clientSecret = RealmRegistry.decryptSecret(realm.serviceAccountSecretEnc, masterKey);
        const token = await this.authService.getTokenFor({
            openRemoteUrl: this.openRemoteUrl,
            realm: realm.realmName,
            clientId: realm.serviceAccountClientId,
            clientSecret,
        });
        const url = `${this.openRemoteUrl}/api/${realm.realmName}/asset/query`;
        const response = await axios.post(url, {
            types,
        }, {
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
        });
        return response.data;
    }
}
