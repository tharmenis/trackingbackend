import { createPool, Pool } from "mysql2/promise";
import { decrypt } from "./encryption.service.ts";

export interface Realm {
  id: string;
  realmName: string;
  orgSlug: string;
  displayName: string | null;
  serviceAccountClientId: string;
  serviceAccountSecretEnc: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class RealmRegistryService {
  private pool: Pool;
  private masterEncryptionKey: string;

  constructor() {
    // Initialize database connection pool
    this.pool = createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectionLimit: 10,
      queueLimit: 0,
    });

    // Get master encryption key
    this.masterEncryptionKey = process.env.MASTER_ENCRYPTION_KEY || "";
    
    if (!this.masterEncryptionKey) {
      throw new Error("MASTER_ENCRYPTION_KEY environment variable is required");
    }
  }

  /**
   * Find a realm by orgSlug
   */
  async findByOrgSlug(orgSlug: string): Promise<Realm | null> {
    try {
      const [rows] = await this.pool.execute(
        'SELECT * FROM realms WHERE org_slug = ? AND enabled = TRUE LIMIT 1',
        [orgSlug]
      );
      
      if (rows.length === 0) {
        return null;
      }
      
      const row = rows[0] as any;
      return {
        id: row.id,
        realmName: row.realm_name,
        orgSlug: row.org_slug,
        displayName: row.display_name,
        serviceAccountClientId: row.service_account_client_id,
        serviceAccountSecretEnc: row.service_account_secret_enc,
        enabled: row.enabled === 1,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      };
    } catch (error) {
      console.error("Error finding realm by orgSlug:", error);
      throw new Error("Failed to find realm");
    }
  }

  /**
   * Get all enabled realms
   */
  async findAllEnabled(): Promise<Realm[]> {
    try {
      const [rows] = await this.pool.execute(
        'SELECT * FROM realms WHERE enabled = TRUE ORDER BY created_at DESC'
      );
      
      return rows.map((row: any) => ({
        id: row.id,
        realmName: row.realm_name,
        orgSlug: row.org_slug,
        displayName: row.display_name,
        serviceAccountClientId: row.service_account_client_id,
        serviceAccountSecretEnc: row.service_account_secret_enc,
        enabled: row.enabled === 1,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      }));
    } catch (error) {
      console.error("Error fetching all enabled realms:", error);
      throw new Error("Failed to fetch realms");
    }
  }

  /**
   * Get realm by realm name
   */
  async findByRealmName(realmName: string): Promise<Realm | null> {
    try {
      const [rows] = await this.pool.execute(
        'SELECT * FROM realms WHERE realm_name = ? AND enabled = TRUE LIMIT 1',
        [realmName]
      );
      
      if (rows.length === 0) {
        return null;
      }
      
      const row = rows[0] as any;
      return {
        id: row.id,
        realmName: row.realm_name,
        orgSlug: row.org_slug,
        displayName: row.display_name,
        serviceAccountClientId: row.service_account_client_id,
        serviceAccountSecretEnc: row.service_account_secret_enc,
        enabled: row.enabled === 1,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      };
    } catch (error) {
      console.error("Error finding realm by realm name:", error);
      throw new Error("Failed to find realm");
    }
  }

  /**
   * Create or update a realm
   */
  async upsertRealm(realmData: {
    realmName: string;
    orgSlug: string;
    displayName?: string;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: string;
    enabled?: boolean;
  }): Promise<Realm> {
    try {
      // First check if realm exists
      const existingRealm = await this.findByRealmName(realmData.realmName);
      
      if (existingRealm) {
        // Update existing realm
        const [result] = await this.pool.execute(
          `UPDATE realms 
           SET org_slug = ?, display_name = ?, service_account_client_id = ?, 
               service_account_secret_enc = ?, enabled = ?, updated_at = NOW()
           WHERE realm_name = ?`,
          [
            realmData.orgSlug,
            realmData.displayName || null,
            realmData.serviceAccountClientId,
            realmData.serviceAccountSecretEnc,
            realmData.enabled !== undefined ? realmData.enabled : true,
            realmData.realmName
          ]
        );
        
        // Fetch the updated realm
        const updatedRealm = await this.findByRealmName(realmData.realmName);
        if (!updatedRealm) {
          throw new Error("Failed to fetch updated realm");
        }
        return updatedRealm;
      } else {
        // Create new realm
        const [result] = await this.pool.execute(
          `INSERT INTO realms 
           (realm_name, org_slug, display_name, service_account_client_id, 
            service_account_secret_enc, enabled) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            realmData.realmName,
            realmData.orgSlug,
            realmData.displayName || null,
            realmData.serviceAccountClientId,
            realmData.serviceAccountSecretEnc,
            realmData.enabled !== undefined ? realmData.enabled : true
          ]
        );
        
        // Fetch the newly created realm
        const newRealm = await this.findByRealmName(realmData.realmName);
        if (!newRealm) {
          throw new Error("Failed to fetch created realm");
        }
        return newRealm;
      }
    } catch (error) {
      console.error("Error upserting realm:", error);
      throw new Error("Failed to upsert realm");
    }
  }

  /**
   * Get decrypted service account secret for a realm
   */
  async getDecryptedSecret(realm: Realm): Promise<string> {
    try {
      return decrypt(realm.serviceAccountSecretEnc, this.masterEncryptionKey);
    } catch (error) {
      console.error("Error decrypting service account secret:", error);
      throw new Error("Failed to decrypt service account secret");
    }
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    await this.pool.end();
  }
}