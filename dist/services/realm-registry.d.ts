import { Prisma, type Realm as PrismaRealm } from "../generated/client";
export interface RealmRecord {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName?: string;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: Buffer;
    enabled: boolean;
    createdAt: string;
    updatedAt: string;
}
/**
 * MySQL-backed realm registry with an in-memory cache for fast lookups.
 */
export declare class RealmRegistry {
    private realms;
    private readonly db;
    private readonly listeners;
    constructor(db?: RealmDatabase);
    load(): Promise<void>;
    list(): RealmRecord[];
    findByOrgSlug(orgSlug: string): RealmRecord | undefined;
    findByRealmName(realmName: string): RealmRecord | undefined;
    add(record: RealmRecord): Promise<RealmRecord>;
    subscribe(listener: () => void): () => void;
    static encryptSecret(plain: string, masterKey: string): Buffer;
    static decryptSecret(enc: Buffer, masterKey: string): string;
    private upsertCache;
    private emitChange;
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
export default RealmRegistry;
