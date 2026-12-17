import { api } from "@/lib/api";
import type { Client, ClientCreator, ListRequest, Shortlist } from "@/types";

/** `locked`: with the admin or approved. `cost`: credits to unlock everyone still locked. */
type List = Shortlist & { creators: ClientCreator[]; request?: ListRequest; locked: boolean; cost: number };
const id = encodeURIComponent;

export const shortlistService = {
  all: () => api<List[]>("/lists"),
  create: (name: string, creatorIds: string[] = []) => api<void>("/lists", { method: "POST", json: { name, creatorIds } }),
  rename: (listId: string, name: string) => api<void>(`/lists/${id(listId)}`, { method: "PATCH", json: { name } }),
  remove: (listId: string) => api<void>(`/lists/${id(listId)}`, { method: "DELETE" }),
  add: (listId: string, creatorIds: string[]) => api<void>(`/lists/${id(listId)}/creators`, { method: "POST", json: { creatorIds } }),
  removeCreator: (listId: string, creatorId: string) => api<void>(`/lists/${id(listId)}/creators/${id(creatorId)}`, { method: "DELETE" }),
  note: (listId: string, creatorId: string, note: string) => api<void>(`/lists/${id(listId)}/notes/${id(creatorId)}`, { method: "PUT", json: { note } }),
};

export const requestService = {
  mine: () => api<ListRequest[]>("/requests"),
  approvedList: (requestId: string) => api<{ request: ListRequest; client: Client; creators: ClientCreator[] }>(`/requests/${id(requestId)}/list`),
  create: (listId: string, campaign: string, purpose: string, startDate: string) => api<void>(`/lists/${id(listId)}/request`, { method: "POST", json: { campaign, purpose, startDate } }),
};
