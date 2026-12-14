import { demoUsers } from "@/config/site";
import { act, getSnapshot } from "@/lib/db";
import { DEMO_CLIENT_ID, isUnlocked, type Action } from "@/lib/store";
import { maskHandle, maskName } from "@/lib/format";
import type { ClientCreator, Creator, State } from "@/types";

// The real API takes these from the signed-in session.
export const CLIENT = DEMO_CLIENT_ID;
export const ANALYST = demoUsers.analyst.name;
export const ADMIN = demoUsers.admin.name;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let lastWrite = 0;

/** A fake GET. Takes 300 to 600ms, but skips the wait right after a save so people see their own change at once. */
export async function read<T>(pick: (state: State) => T): Promise<T> {
  if (Date.now() - lastWrite > 1000) await sleep(300 + Math.random() * 300);
  return pick(getSnapshot().data);
}

/** A fake POST. Throws `refused` when the rules don't allow the action. */
export async function write(action: Action, refused: string | ((state: State) => string) = "That didn't go through. Refresh and try again."): Promise<void> {
  await sleep(300);
  const before = getSnapshot().data;
  lastWrite = Date.now();
  if (!act(action)) throw new Error(typeof refused === "string" ? refused : refused(before));
}

/** Masks a creator the way the API will: contact details never leave the service until the client has paid. */
export function forClient(s: State, c: Creator, clientId = CLIENT): ClientCreator {
  const { email, phone, notes, dmProof: _proof, reviewComment: _comment, report: _report, ...rest } = c;
  if (isUnlocked(s, clientId, c.id)) return { ...rest, handle: `@${c.handle}`, unlocked: true, email, phone, notes };
  return { ...rest, name: maskName(c.name), handle: maskHandle(c.handle), unlocked: false };
}

export const creatorsByIds = (s: State, ids: string[]) => ids.flatMap((id) => s.creators.find((c) => c.id === id) ?? []);
export const isLive = (c: Creator) => c.status === "live";
export const newest = <T extends { at: number }>(rows: T[]) => [...rows].sort((a, b) => b.at - a.at);

/** Counts per calendar day for the last `days` days, oldest first. */
export function perDay(times: number[], days: number) {
  const midnight = new Date().setHours(0, 0, 0, 0);
  return Array.from({ length: days }, (_, i) => {
    const start = new Date(midnight);
    start.setDate(start.getDate() - (days - 1 - i));
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return {
      day: start.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      count: times.filter((t) => t >= start.getTime() && t < end.getTime()).length,
    };
  });
}
