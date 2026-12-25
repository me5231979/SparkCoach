// The coaches this learner can run. Platform builds: the org's published coaches, downloaded from the Spark API
// and cached in storage (spark.content). Offline/test builds: processes bundled at build time.
import type { Process, Theme } from "@spark/core";
import { DEFAULT_THEME } from "@spark/core";
import { API_ORIGIN, PROCESSES } from "../generated/content.ts";

export { hostAllowed, patternFor } from "./hosts.ts";
export const PLATFORM = !!API_ORIGIN;
export type Published = Process & { version?: number };
export type ContentCache = { hash: string; processes: Published[]; approvedDomains: string[]; theme: Theme; at: number };

export const bundled = (): Published[] => PROCESSES as Published[];
export const fromCache = (c: ContentCache | null): Published[] => (PLATFORM ? c?.processes ?? [] : bundled());
export const themeFrom = (c: ContentCache | null): Theme => c?.theme ?? DEFAULT_THEME;
