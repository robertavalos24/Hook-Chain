import type { RequestHandler } from "express";

/**
 * Standard browser protections sent with every response.
 *
 * - Strict-Transport-Security: browsers remember to use HTTPS only (production).
 * - frame-ancestors / X-Frame-Options: other sites cannot embed the store or the
 *   studio desk in a frame (clickjacking). Production only, so the Google AI
 *   Studio preview, which frames the dev server, keeps working.
 * - X-Content-Type-Options: browsers do not guess file types.
 * - Referrer-Policy: other sites see only hookandchain.co, never full order URLs.
 * - Permissions-Policy: the site never asks for camera, microphone or location.
 */
export function securityHeaders(): RequestHandler {
  const isProduction = process.env.NODE_ENV === "production";

  return (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

    if (isProduction) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000");
      res.setHeader("X-Frame-Options", "SAMEORIGIN");
      res.setHeader("Content-Security-Policy", "frame-ancestors 'self'");
    }

    next();
  };
}
