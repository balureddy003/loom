export class SandboxProfileError extends Error { readonly code: "sandbox-profile"; }
export function sandboxUnavailableReason(options?: { platform?: string; env?: Record<string, string | undefined> }): string | null;
export function assertSandboxSupported(options?: { platform?: string; env?: Record<string, string | undefined> }): void;
export function sandboxFromPolicy(doc: unknown): { enabled: true; failIfUnavailable: true; allowUnsandboxedCommands: false; excludedCommands: string[]; filesystem: { denyRead: string[] }; network: { allowedDomains: string[] } };
export function loadSandboxSettings(file: string): ReturnType<typeof sandboxFromPolicy>;
