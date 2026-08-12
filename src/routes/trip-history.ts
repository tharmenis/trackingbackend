// src/routes/trip-history.ts
//
// GET /api/trip-history/:imei?dates=<preset-or-human-range>
//   - production path, realm comes from the verified JWT via validateTokenAndExtractRealm
//
// GET /api/trip-history/:imei/dev?dates=<...>&realm=<realm-name>
//   - development-only, NO auth middleware. Realm is taken directly from the query
//     string instead of a token, but the service account for that realm is still
//     resolved the normal way (serviceAccountTokenService -> realm registry in MySQL),
//     so it exercises the same OpenRemote call path as production.
//   - only mounted when NODE_ENV !== "production" (see enableDevRoute below) so it
//     can't accidentally ship live. Mounting it does not need explicit protection on
//     top of that, but treat this as a temporary testing aid, not a real second path.

import { Router } from "express";
import { validateTokenAndExtractRealm } from "../middleware/extract-realm-from-token.js";
import {
  parseDatesParam,
  assertWithinMaxRange,
  InvalidDateRangeError,
} from "../services/date-range.service.js";
import {
  TripHistoryService,
  TripHistoryError,
} from "../services/trip-history.service.js";

const MAX_RANGE_DAYS = Number(process.env.ROUTE_HISTORY_MAX_RANGE_DAYS ?? 7);

interface ServiceAccountTokenService {
  getTokenForRealm(realm: string): Promise<string>;
}

interface CreateTripHistoryRouterOptions {
  /** Mounts the unauthenticated /dev variant. Defaults to NODE_ENV !== "production". */
  enableDevRoute?: boolean;
}

function toSingleString(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function fetchTrips(
  tripHistoryService: TripHistoryService,
  serviceAccountTokenService: ServiceAccountTokenService,
  imei: string,
  realm: string,
  datesParam: unknown,
) {
  if (typeof datesParam !== "string") {
    throw {
      status: 400,
      message: "Missing or invalid 'dates' query parameter",
    };
  }

 

   if (typeof imei !== "string") {
    throw {
      status: 400,
      message: "Missing or invalid 'imei' path parameter",
    };
  }

  let range;
  try {
    range = parseDatesParam(datesParam);
    assertWithinMaxRange(range, MAX_RANGE_DAYS);
  } catch (err) {
    if (err instanceof InvalidDateRangeError) {
      throw { status: 400, message: err.message };
    }
    throw err;
  }

  try {
    const serviceAccountToken =
      await serviceAccountTokenService.getTokenForRealm(realm);
    return await tripHistoryService.getTrips(
      imei,
      realm,
      range.from,
      range.to,
      serviceAccountToken,
    );
  } catch (err) {
    if (err instanceof TripHistoryError) {
      throw { status: err.status, message: err.message };
    }
    throw {
      status: 503,
      message: "Trip history service unavailable",
      cause: err,
    };
  }
}

export function createTripHistoryRouter(
  tripHistoryService: TripHistoryService,
  serviceAccountTokenService: ServiceAccountTokenService,
  options: CreateTripHistoryRouterOptions = {},
): Router {
  const router = Router();
  const enableDevRoute =
    options.enableDevRoute ?? process.env.NODE_ENV !== "production";

  router.get(
    "/trip-history/:imei",
    validateTokenAndExtractRealm,
    async (req, res) => {
      if (!req.realm) {
        return res.status(401).json({ error: "Realm not found in token" });
      }
      const imei = toSingleString(req.params.imei);
      if (!imei) {
        return res
          .status(400)
          .json({ error: "Missing required 'imei' path parameter" });
      }
      try {
        const trips = await fetchTrips(
          tripHistoryService,
          serviceAccountTokenService,
          imei,
          req.realm,
          req.query.dates,
        );
        
        return res.status(200).json(trips);
      } catch (err: any) {
        if (err?.cause) console.error("Trip history error:", err.cause);
        return res
          .status(err?.status ?? 500)
          .json({ error: err?.message ?? "Unexpected error" });
      }
    },
  );

  if (enableDevRoute) {
    console.warn(
      "[trip-history] Unauthenticated dev route mounted at GET /api/trip-history/:imei/dev — do not enable this in production.",
    );

    router.get("/trip-history/:imei/dev", async (req, res) => {
      const imei = toSingleString(req.params.imei);
      if (!imei) {
        return res
          .status(400)
          .json({ error: "Missing required 'imei' path parameter" });
      }
      const realm = req.query.realm;
      if (typeof realm !== "string" || !realm.trim()) {
        return res
          .status(400)
          .json({ error: "Missing required 'realm' query parameter" });
      }
      try {
        const trips = await fetchTrips(
          tripHistoryService,
          serviceAccountTokenService,
          imei,
          realm,
          req.query.dates,
        );
        return res.status(200).json(trips);
      } catch (err: any) {
        if (err?.cause) console.error("Trip history error:", err.cause);
        return res
          .status(err?.status ?? 500)
          .json({ error: err?.message ?? "Unexpected error" });
      }
    });
  }

  return router;
}

// --- Mounting in index.ts, same as vehicles.ts ---
//
// import { createTripHistoryRouter } from "./routes/trip-history.js";
// import { TripHistoryService } from "./services/trip-history.service.js";
//
// const tripHistoryService = new TripHistoryService(openRemoteUrl);
// app.use("/api", createTripHistoryRouter(tripHistoryService, serviceAccountTokenService));
