export function realResolve(p: string, depth?: number): string;
export function cleanTarget(action: string, target: string, repoRoot: string): string | null;
export function protectedPaths(policyFile: string, repoRoot: string): string[];
export function symlinkOutside(command: string, repoRoot: string): { link: string; target: string; reason: string } | null;
