/* GENERATED from schemas/api/wip.schema.json by scripts/generate.mjs. Do not edit. */

/**
 * GET /api/v1/wip. Work in progress against the limits in operations.yaml.
 */
export interface WipResponse {
meta: Meta
wip: Wip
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
export interface Wip {
total: {
count: number
limit: LabeledNumber
over: (boolean | null)
/**
 * Order states counted as in progress.
 */
states: string[]
}
stations: WipStation[]
openPrsPerWorkCenter: LabeledNumber
/**
 * True when the total or any station is over its limit.
 */
anyBreach: boolean
}
/**
 * A number. Carries the provenance of the value. When source is unknown the value is null: a missing value is never guessed.
 */
export interface LabeledNumber {
value: (number | null)
/**
 * file: a plain value read from a factory file. annotation: an optional field a person or tool wrote into the ledger. derived: computed by the reader from other values. unknown: not recorded, the value is null.
 */
source: ("file" | "derived" | "annotation" | "unknown")
/**
 * When the underlying file was last modified (file, annotation) or when the inputs were read (derived). Null when unknown.
 */
asOf: (string | null)
/**
 * True when the number or text is an estimate, not a measurement.
 */
estimated: boolean
}
export interface WipStation {
id: string
count: number
limit: LabeledNumber
/**
 * Derived: count above limit. Null when the limit is unknown.
 */
over: (boolean | null)
}
