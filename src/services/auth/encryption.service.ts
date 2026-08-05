import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const NONCE_LENGTH = 12;
const SALT_LENGTH = 16; // for key derivation

/**
 * Derive a 32-byte AES key from an arbitrary-length passphrase + salt.
 */
function deriveKey(key: string, salt: Buffer): Buffer {
  return scryptSync(key, salt, KEY_LENGTH);
}

/**
 * Encrypt a string using AES-256-GCM.
 * Output format: salt:nonce:authTag:ciphertext (all base64)
 */
export function encrypt(plaintext: string, key: string): string {
  if (!key || key.length < 16) {
    throw new Error("Encryption key must be at least 16 characters");
  }

  const salt = randomBytes(SALT_LENGTH);
  const encryptionKey = deriveKey(key, salt);
  const nonce = randomBytes(NONCE_LENGTH);

  const cipher = createCipheriv(ALGORITHM, encryptionKey, nonce);

  let encrypted = cipher.update(plaintext, "utf8", "base64");
  encrypted += cipher.final("base64");

  const authTag = cipher.getAuthTag();

  return [
    salt.toString("base64"),
    nonce.toString("base64"),
    authTag.toString("base64"),
    encrypted,
  ].join(":");
}

/**
 * Decrypt a string produced by encrypt().
 */
export function decrypt(encryptedData: string, key: string): string {
  if (!key || key.length < 16) {
    throw new Error("Decryption key must be at least 16 characters");
  }

  const parts = encryptedData.split(":");
  if (parts.length !== 4) {
    throw new Error("Invalid encrypted data format");
  }

  const [saltB64, nonceB64, authTagB64, encryptedB64] = parts;

  const salt = Buffer.from(saltB64, "base64");
  const nonce = Buffer.from(nonceB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");

  const decryptionKey = deriveKey(key, salt);

  const decipher = createDecipheriv(ALGORITHM, decryptionKey, nonce);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedB64, "base64", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}