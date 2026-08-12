import { Request, Response, NextFunction } from "express";
declare global {
    namespace Express {
        interface Request {
            realm?: string;
        }
    }
}
export declare const validateTokenAndExtractRealm: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
