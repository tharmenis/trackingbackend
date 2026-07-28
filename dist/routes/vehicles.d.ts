import { Router } from "express";
import { RealmRegistry } from "../services/realm-registry.js";
import { LiveMapFeedService } from "../services/live-map-feed.service.js";
export declare function createVehiclesRouter(feedService: LiveMapFeedService, registry: RealmRegistry): Router;
