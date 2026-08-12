/**
 * Encrypt a string using AES-256-GCM.
 * Output format: salt:nonce:authTag:ciphertext (all base64)
 */
export declare function encrypt(plaintext: string, key: string): string;
/**
 * Decrypt a string produced by encrypt().
 */
export declare function decrypt(encryptedData: string, key: string): string;
