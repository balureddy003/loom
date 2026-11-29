export const MANIFEST_FILE: string;
export const BODY_DIR: string;
export class TemplateError extends Error {
  problems: string[];
  constructor(problems: string[]);
}
export function isSafeRelativePath(p: unknown): boolean;
export function validateTemplate(templateDir: string): { manifest: Record<string, unknown> | null; problems: string[]; texts: Map<string, string> };
export function instantiate(options: { templateDir: string; target: string; params?: Record<string, string | number | boolean>; allowNonEmpty?: boolean }): string[];

export function renderTemplateFile(options: { templateDir: string; file: string; params?: Record<string, string | number | boolean> }): string;
