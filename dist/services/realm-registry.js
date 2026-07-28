import crypto from "crypto";
import { prisma } from "../db/prisma.js";
/**
 * MySQL-backed realm registry with an in-memory cache for fast lookups.
 */
export class RealmRegistry {
    constructor(db = prisma) {
        this.realms = [];
        this.listeners = new Set();
        this.db = db;
    }
    async load() {
        const records = await this.db.realm.findMany();
        this.realms = records.map(mapRealmRow);
        this.emitChange();
    }
    list() {
        return this.realms.slice();
    }
    findByOrgSlug(orgSlug) {
        return this.realms.find((r) => r.orgSlug === orgSlug && r.enabled);
    }
    findByRealmName(realmName) {
        return this.realms.find((r) => r.realmName === realmName && r.enabled);
    }
    async add(record) {
        const saved = await this.db.realm.upsert({
            where: { realmName: record.realmName },
            create: toCreateInput(record),
            update: toUpdateInput(record),
        });
        const mapped = mapRealmRow(saved);
        this.upsertCache(mapped);
        this.emitChange();
        return mapped;
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
    // Helpers for encrypting/decrypting secrets using AES-256-GCM
    static encryptSecret(plain, masterKey) {
        const iv = crypto.randomBytes(12);
        const key = crypto.createHash("sha256").update(masterKey).digest();
        const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
        const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
        const tag = cipher.getAuthTag();
        return Buffer.concat([iv, tag, encrypted]);
    }
    static decryptSecret(enc, masterKey) {
        const key = crypto.createHash("sha256").update(masterKey).digest();
        const iv = enc.slice(0, 12);
        const tag = enc.slice(12, 28);
        const encrypted = enc.slice(28);
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return decrypted.toString("utf8");
    }
    upsertCache(record) {
        const index = this.realms.findIndex((realm) => realm.realmName === record.realmName);
        if (index >= 0) {
            this.realms[index] = record;
            return;
        }
        this.realms.push(record);
    }
    emitChange() {
        for (const listener of this.listeners) {
            try {
                listener();
            }
            catch (error) {
                console.error("Realm registry listener failed", error);
            }
        }
    }
}
function mapRealmRow(row) {
    return {
        id: row.id,
        realmName: row.realmName,
        orgSlug: row.orgSlug,
        displayName: row.displayName ?? undefined,
        serviceAccountClientId: row.serviceAccountClientId,
        serviceAccountSecretEnc: toBuffer(row.serviceAccountSecretEnc),
        enabled: row.enabled,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
    };
}
function toBuffer(value) {
    return Buffer.isBuffer(value) ? value : Buffer.from(value);
}
function toCreateInput(record) {
    return {
        id: record.id,
        realmName: record.realmName,
        orgSlug: record.orgSlug,
        displayName: record.displayName ?? null,
        serviceAccountClientId: record.serviceAccountClientId,
        serviceAccountSecretEnc: toPrismaBytes(record.serviceAccountSecretEnc),
        enabled: record.enabled,
    };
}
function toUpdateInput(record) {
    return {
        orgSlug: record.orgSlug,
        displayName: record.displayName ?? null,
        serviceAccountClientId: record.serviceAccountClientId,
        serviceAccountSecretEnc: toPrismaBytes(record.serviceAccountSecretEnc),
        enabled: record.enabled,
    };
}
function toPrismaBytes(value) {
    return new Uint8Array(value);
}
export default RealmRegistry;
