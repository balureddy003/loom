/* GENERATED from schemas/api/floor.schema.json by scripts/generate.mjs. Do not edit. */

/**
 * GET /api/v1/floor. Stations in factory order with occupancy, limits, lamps and bins, resolved through the view definition.
 */
export interface FloorResponse {
meta: Meta
view: {
/**
 * file when factories/<id>/views/floor.yaml was read, derived when built-in defaults apply.
 */
source: ("file" | "derived")
asOf: (string | null)
estimated: false
layout: "line"
costWarnAt: number
modes: {
now: boolean
replay: (boolean | string)
sample: boolean
whatIf: boolean
}
kpis: string[]
}
stations: {
id: string
name: string
index: number
workCenter: (string | null)
workerKind: ("agent" | "human" | null)
limit: LabeledNumber
count: number
orderIds: string[]
over: (boolean | null)
lamp: LabeledLamp
/**
 * True when the view definition marks this station as a quality gate (default: its gates include acceptance-test).
 */
qualityGate: boolean
gates: string[]
}[]
bins: {
id: string
label: string
states: string[]
count: number
orderIds: string[]
}[]
/**
 * Orders whose station is unknown and that fit no bin. Never guessed into a station.
 */
unplaced: {
count: number
orderIds: string[]
}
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
 * A station lamp: idle (nothing here), go (below the limit), warn (at the limit), stop (over the limit). Carries the provenance of the value. When source is unknown the value is null: a missing value is never guessed.
 */
export interface LabeledLamp {
value: ("idle" | "go" | "warn" | "stop" | null)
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
export interface WipStation {
id: string
count: number
limit: LabeledNumber
/**
 * Derived: count above limit. Null when the limit is unknown.
 */
over: (boolean | null)
}
