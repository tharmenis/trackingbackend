import crypto from "crypto";
import { Prisma, type Realm as PrismaRealm } from "../generated/client";
import { prisma } from "../db/prisma.js";

export interface RealmRecord {
  id: string;
  realmName: string;
  orgSlug: string;
  displayName?: string;
  serviceAccountClientId: string;
  serviceAccountSecretEnc: Buffer; // encrypted secret
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * MySQL-backed realm registry with an in-memory cache for fast lookups.
 */
export class RealmRegistry {
  private realms: RealmRecord[] = [];
  private readonly db: RealmDatabase;
  private readonly listeners = new Set<() => void>();

  constructor(db: RealmDatabase = prisma) {
    this.db = db;
  }

  async load(): Promise<void> {
    const records = await this.db.realm.findMany();
    this.realms = records.map(mapRealmRow);
    this.emitChange();
  }

  list(): RealmRecord[] {
    return this.realms.slice();
  }

  findByOrgSlug(orgSlug: string): RealmRecord | undefined {
    return this.realms.find((r) => r.orgSlug === orgSlug && r.enabled);
  }

  findByRealmName(realmName: string): RealmRecord | undefined {
    return this.realms.find((r) => r.realmName === realmName && r.enabled);
  }

  async add(record: RealmRecord): Promise<RealmRecord> {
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

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  // Helpers for encrypting/decrypting secrets using AES-256-GCM
  static encryptSecret(plain: string, masterKey: string): Buffer {
    const iv = crypto.randomBytes(12);
    const key = crypto.createHash("sha256").update(masterKey).digest();
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, encrypted]);
  }

  static decryptSecret(enc: Buffer, masterKey: string): string {
    const key = crypto.createHash("sha256").update(masterKey).digest();
    const iv = enc.slice(0, 12);
    const tag = enc.slice(12, 28);
    const encrypted = enc.slice(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  }

  private upsertCache(record: RealmRecord): void {
    const index = this.realms.findIndex((realm) => realm.realmName === record.realmName);
    if (index >= 0) {
      this.realms[index] = record;
      return;
    }

    this.realms.push(record);
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        console.error("Realm registry listener failed", error);
      }
    }
  }
}

interface RealmDatabase {
  realm: {
    findMany(): Promise<PrismaRealm[]>;
    upsert(args: {
      where: Prisma.RealmWhereUniqueInput;
      create: Prisma.RealmCreateInput;
      update: Prisma.RealmUpdateInput;
    }): Promise<PrismaRealm>;
  };
}

function mapRealmRow(row: PrismaRealm): RealmRecord {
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

function toBuffer(value: Uint8Array | Buffer): Buffer {
  return Buffer.isBuffer(value) ? value : Buffer.from(value);
}

function toCreateInput(record: RealmRecord): Prisma.RealmCreateInput {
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

function toUpdateInput(record: RealmRecord): Prisma.RealmUpdateInput {
  return {
    orgSlug: record.orgSlug,
    displayName: record.displayName ?? null,
    serviceAccountClientId: record.serviceAccountClientId,
    serviceAccountSecretEnc: toPrismaBytes(record.serviceAccountSecretEnc),
    enabled: record.enabled,
  };
}

function toPrismaBytes(value: Buffer): Uint8Array<ArrayBuffer> {
  return new Uint8Array(value) as Uint8Array<ArrayBuffer>;
}

export default RealmRegistry;
