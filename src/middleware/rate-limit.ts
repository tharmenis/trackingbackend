// Simple in-memory rate limiter for IP addresses
class RateLimiter {
  private limits: Map<string, { count: number; resetTime: number }> = new Map();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number = 10, windowMs: number = 60 * 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  /**
   * Check if an IP is allowed to make a request
   * @param ip The client IP address
   * @returns true if the request is allowed, false if rate limited
   */
  check(ip: string): boolean {
    const now = Date.now();
    const limit = this.limits.get(ip);
    
    // If no existing limit for this IP, create one
    if (!limit) {
      this.limits.set(ip, { count: 1, resetTime: now + this.windowMs });
      return true;
    }
    
    // Check if window has expired
    if (now > limit.resetTime) {
      this.limits.set(ip, { count: 1, resetTime: now + this.windowMs });
      return true;
    }
    
    // Check if we've exceeded the limit
    if (limit.count >= this.maxRequests) {
      return false;
    }
    
    // Increment counter
    limit.count++;
    return true;
  }

  /**
   * Clear all rate limits (for testing or cleanup)
   */
  clear(): void {
    this.limits.clear();
  }
}

// Create a global rate limiter instance
const realmResolutionLimiter = new RateLimiter(10, 60 * 1000); // 10 requests per minute

/**
 * Rate limiting middleware for realm resolution endpoint
 */
export function realmResolutionRateLimit(req: any, res: any, next: any) {
  const ip = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
  
  if (!realmResolutionLimiter.check(ip)) {
    return res.status(429).json({ 
      error: "Too many requests. Please try again later." 
    });
  }
  
  next();
}