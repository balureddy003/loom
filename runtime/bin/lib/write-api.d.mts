import type { FastifyInstance } from "fastify";
export const BODY_LIMIT: number;
export const RATE_PER_MINUTE: number;
export function registerWriteApi(app: FastifyInstance, options: { root: string; factory: string; token: string; now?: () => Date }): { routes: string[]; costSources: string[] };
