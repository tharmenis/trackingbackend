import crypto from "crypto";
import type { NextFunction, Request, Response, Router } from "express";
import { Router as createRouter } from "express";
import { RealmRegistry } from "../services/realm-registry.js";

type AdminRealmBody = {
  realmName?: unknown;
  orgSlug?: unknown;
  displayName?: unknown;
  serviceAccountClientId?: unknown;
  serviceAccountSecret?: unknown;
  enabled?: unknown;
};

function isString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function toOptionalString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  return value;
}

function toOptionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "boolean") {
    return undefined;
  }
  return value;
}

function constantTimeEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function requireAdminToken(req: Request, res: Response, next: NextFunction): void {
  const configuredToken = process.env.ADMIN_REGISTRY_TOKEN;

  if (!configuredToken) {
    res.status(500).json({ error: "missing_admin_registry_token" });
    return;
  }

  const authorization = req.header("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!token || !constantTimeEquals(token, configuredToken)) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }

  next();
}

export function createAdminRouter(registry: RealmRegistry): Router {
  const router = createRouter();

  router.post("/realms", requireAdminToken, async (req: Request, res: Response) => {
    const body = req.body as AdminRealmBody;
    const errors: string[] = [];

    const realmName = isString(body.realmName) ? body.realmName.trim() : "";
    const orgSlug = isString(body.orgSlug) ? body.orgSlug.trim() : "";
    const serviceAccountClientId = isString(body.serviceAccountClientId) ? body.serviceAccountClientId.trim() : "";
    const serviceAccountSecret = isString(body.serviceAccountSecret) ? body.serviceAccountSecret : "";
    const displayName = toOptionalString(body.displayName);
    const enabled = toOptionalBoolean(body.enabled) ?? true;

    if (!realmName) errors.push("realmName is required");
    if (!orgSlug) errors.push("orgSlug is required");
    if (!serviceAccountClientId) errors.push("serviceAccountClientId is required");
    if (!serviceAccountSecret) errors.push("serviceAccountSecret is required");

    if (errors.length > 0) {
      res.status(400).json({ error: "invalid_payload", details: errors });
      return;
    }

    const masterKey = process.env.MASTER_ENCRYPTION_KEY;
    if (!masterKey) {
      res.status(500).json({ error: "missing_master_encryption_key" });
      return;
    }

    try {
      const now = new Date().toISOString();

      const saved = await registry.add({
        id: crypto.randomUUID(),
        realmName,
        orgSlug,
        displayName,
        serviceAccountClientId,
        serviceAccountSecretEnc: RealmRegistry.encryptSecret(serviceAccountSecret, masterKey),
        enabled,
        createdAt: now,
        updatedAt: now,
      });

      res.status(200).json({
        id: saved.id,
        realmName: saved.realmName,
        orgSlug: saved.orgSlug,
        displayName: saved.displayName,
        serviceAccountClientId: saved.serviceAccountClientId,
        enabled: saved.enabled,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      });
    } catch (error: any) {
      if (error?.code === "P2002") {
        res.status(409).json({ error: "realm_conflict" });
        return;
      }

      console.error("Failed to upsert realm registry entry", error);
      res.status(500).json({ error: "failed_to_save_realm" });
    }
  });

  return router;
}