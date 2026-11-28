/* GENERATED from schemas/api/cost.schema.json by scripts/generate.mjs. Do not edit. */

/**
 * GET /api/v1/cost. Actual cost against ceiling for every order, from ledger actuals and order ceilings.
 */
export interface CostResponse {
meta: Meta
unit: LabeledString
warnAt: LabeledNumber
orders: {
id: string
title: LabeledString
cost: Cost
}[]
totals: {
actual: LabeledNumber
ceiling: LabeledNumber
ordersWithActual: number
ordersWithoutActual: number
}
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
export interface Cost {
ceiling: LabeledNumber
actual: LabeledNumber
ratio: LabeledNumber1
level: LabeledLevel
}
/**
 * A number. Carries the provenance of the value. When source is unknown the value is null: a missing value is never guessed.
 */
export interface LabeledNumber1 {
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
 * A cost level: ok, warn (at or above the warn threshold, up to the ceiling) or over (above the ceiling). Carries the provenance of the value. When source is unknown the value is null: a missing value is never guessed.
 */
export interface LabeledLevel {
value: ("ok" | "warn" | "over" | null)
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
