import crypto from "crypto";

export interface RealmRecord {
  id: string;
  realmName: string;
  orgSlug: string;
  displayName?: string;
  publicClientId?: string;
  serviceAccountClientId: string;
  serviceAccountSecretEnc: Buffer; // encrypted secret
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Simple in-memory realm registry for the prototype.
 * In future this should be backed by a real database table.
 */
export class RealmRegistry {
  private realms: RealmRecord[] = [];

  constructor(initial: RealmRecord[] = []) {
    this.realms = initial;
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

  add(record: RealmRecord): void {
    this.realms.push(record);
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
}

export default RealmRegistry;
