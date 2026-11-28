/* GENERATED from schemas/api/needs.schema.json by scripts/generate.mjs. Do not edit. */

/**
 * GET /api/v1/needs. What needs a human: annotated needs, waiting orders, WIP breaches, cost warnings, human stations.
 */
export interface NeedsResponse {
meta: Meta
items: {
kind: ("needs-human" | "waiting-for" | "wip-breach" | "cost-warning" | "cost-over" | "at-human-station")
orderId: (string | null)
stationId: (string | null)
what: string
why: string
/**
 * file: a plain value read from a factory file. annotation: an optional field a person or tool wrote into the ledger. derived: computed by the reader from other values. unknown: not recorded, the value is null.
 */
source: ("file" | "derived" | "annotation" | "unknown")
asOf: (string | null)
estimated: boolean
}[]
}
export interface Meta {
apiVersion: "1"
factory: string
/**
 * When this response was read from the files.
 */
asOf: string
/**
 * Problems found in the files. A bad file never stops the response.
 */
warnings: Warning[]
}
export interface Warning {
file: string
code: string
message: string
}
