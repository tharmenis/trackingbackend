import crypto from "crypto";
/**
 * Simple in-memory realm registry for the prototype.
 * In future this should be backed by a real database table.
 */
export class RealmRegistry {
    constructor(initial = []) {
        this.realms = [];
        this.realms = initial;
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
    add(record) {
        this.realms.push(record);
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
}
export default RealmRegistry;
