import { api, apiEnabled } from "@/lib/api";
import type { SharedAudience } from "@/lib/share";

type Link = { name: string; handle: string; platform: string; expiresAt: number };
type Answers = { token: string; rates: Record<string, number>; audience: SharedAudience; email: string; phone: string; agreed: boolean };
const needsApi = <T,>(call: () => Promise<T>): Promise<T> => (apiEnabled ? call() : Promise.reject(new Error("This page needs the API.")));

/** The creator's own link. No account: the token is the key, and it goes in the body so it stays out of logs. */
export const shareService = {
  open: (token: string) => needsApi(() => api<Link>("/creator-link/open", { method: "POST", json: { token } })),
  send: (answers: Answers) => needsApi(() => api<void>("/creator-link/share", { method: "POST", json: answers })),
};
