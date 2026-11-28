import type { Snapshot } from "../reader/index.js";
import { costBody, factoryBody, floorBody, needsBody, ordersBody, packsBody, wipBodyFull } from "./project.js";

export interface RouteDef {
  /** Fastify path, relative to /api/v1. */
  path: string;
  openApiPath: string;
  operationId: string;
  summary: string;
  /** Base name of the schema file in runtime/schemas/api (without .schema.json). */
  schema: string;
  /** Builds the body from a snapshot; undefined means "no snapshot needed" (health, openapi). */
  body?: (s: Snapshot) => unknown;
}

const p = (path: string) => `/api/v1${path}`;

export const ROUTES: RouteDef[] = [
  { path: "/health", openApiPath: p("/health"), operationId: "getHealth", summary: "Liveness and read-only flag", schema: "health" },
  { path: "/factory", openApiPath: p("/factory"), operationId: "getFactory", summary: "The factory template and operating state", schema: "factory", body: factoryBody },
  { path: "/floor", openApiPath: p("/floor"), operationId: "getFloor", summary: "Stations, occupancy, limits, lamps and bins", schema: "floor", body: floorBody },
  { path: "/orders", openApiPath: p("/orders"), operationId: "listOrders", summary: "All orders", schema: "orders", body: ordersBody },
  { path: "/orders/:id", openApiPath: p("/orders/{id}"), operationId: "getOrder", summary: "One order", schema: "order" },
  { path: "/cost", openApiPath: p("/cost"), operationId: "getCost", summary: "Cost against ceiling", schema: "cost", body: costBody },
  { path: "/wip", openApiPath: p("/wip"), operationId: "getWip", summary: "Work in progress against limits", schema: "wip", body: wipBodyFull },
  { path: "/context-packs", openApiPath: p("/context-packs"), operationId: "listContextPacks", summary: "Context packs with quality and freshness", schema: "context-packs", body: packsBody },
  { path: "/needs", openApiPath: p("/needs"), operationId: "getNeeds", summary: "What needs a human", schema: "needs", body: needsBody },
  { path: "/openapi.json", openApiPath: p("/openapi.json"), operationId: "getOpenApi", summary: "This document", schema: "openapi" },
];
