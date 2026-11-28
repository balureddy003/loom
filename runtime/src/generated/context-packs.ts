/* GENERATED from schemas/api/context-packs.schema.json by scripts/generate.mjs. Do not edit. */

/**
 * GET /api/v1/context-packs. The context packs the factory lists, with quality and freshness.
 */
export interface ContextPacksResponse {
meta: Meta
packs: {
id: string
file: (string | null)
fileStatus: ("ok" | "missing" | "invalid")
title: (string | null)
owner: (string | null)
version: LabeledString
quality: LabeledNumber
qualityEvaluatedAt: LabeledString
reviewedAt: LabeledString
maxAgeDays: LabeledNumber
stale: LabeledBoolean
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
/**
 * A string. Carries the provenance of the value. When source is unknown the value is null: a missing value is never guessed.
 */
export interface LabeledString {
value: (string | null)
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
/**
 * A boolean. Carries the provenance of the value. When source is unknown the value is null: a missing value is never guessed.
 */
export interface LabeledBoolean {
value: (boolean | null)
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
