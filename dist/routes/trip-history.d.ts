import { Router } from "express";
import { TripHistoryService } from "../services/trip-history.service.js";
interface ServiceAccountTokenService {
    getTokenForRealm(realm: string): Promise<string>;
}
interface CreateTripHistoryRouterOptions {
    /** Mounts the unauthenticated /dev variant. Defaults to NODE_ENV !== "production". */
    enableDevRoute?: boolean;
}
export declare function createTripHistoryRouter(tripHistoryService: TripHistoryService, serviceAccountTokenService: ServiceAccountTokenService, options?: CreateTripHistoryRouterOptions): Router;
export {};
