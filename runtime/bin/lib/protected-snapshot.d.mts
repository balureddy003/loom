export const GATE_PROTECTED_PATHS: readonly string[];
export const DEFAULT_PROTECTED_PATHS: readonly string[];
export function protectedPathList(extra?: string[]): string[];
export function parseProtectedPaths(value: string): string[];
export function protectedRootFor(root: string): string;
export function snapshotProtected(root: string, paths: readonly string[]): Map<string, string>;
export function diffProtected(before: Map<string, string>, after: Map<string, string>): string[];
