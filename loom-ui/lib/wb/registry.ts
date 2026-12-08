import type { ComponentType } from "react";

/**
 * Component registry. A view or panel is referenced by a string id, never imported by the shell.
 * Core views register themselves in components/wb/register.tsx; extensions contribute ids the same way.
 * Extensions get a narrow props contract, not the store.
 */
export interface ExtProps { selection: string | null; config: Record<string, string> }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry = new Map<string, ComponentType<any>>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerComponent(id: string, c: ComponentType<any>) { registry.set(id, c); }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getComponent(id: string): ComponentType<any> | undefined { return registry.get(id); }
