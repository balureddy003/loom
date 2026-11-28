/* GENERATED from schemas/api/health.schema.json by scripts/generate.mjs. Do not edit. */

/**
 * GET /api/v1/health. Does not read the factory files.
 */
export interface HealthResponse {
status: "ok"
apiVersion: "1"
readOnly: true
factory: string
}
