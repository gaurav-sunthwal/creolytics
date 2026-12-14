import { isListLocked, latestRequest, stillLocked } from "@/lib/store";
import { api, apiEnabled } from "@/lib/api";
import { CLIENT, creatorsByIds, forClient, newest, read, write } from "./core";

const FROZEN = "This list is with our team or already approved, so it can't be changed.";

const mockShortlistService = {
  all: () =>
    read((s) =>
      s.lists
        .filter((l) => l.clientId === CLIENT)
        .map((l) => ({
          ...l,
          creators: creatorsByIds(s, l.creatorIds).map((c) => forClient(s, c)),
          request: latestRequest(s, l.id),
          locked: isListLocked(s, l.id),
          cost: stillLocked(s, CLIENT, l.creatorIds).length,
        })),
    ),
  create: (name: string, creatorIds: string[] = []) => write({ type: "createList", clientId: CLIENT, name, creatorIds }),
  rename: (listId: string, name: string) => write({ type: "renameList", listId, name }),
  remove: (listId: string) => write({ type: "deleteList", listId }, "A list that is under review can't be deleted."),
  add: (listId: string, creatorIds: string[]) => write({ type: "addToList", listId, creatorIds }, "Those creators are already on this list."),
  removeCreator: (listId: string, creatorId: string) => write({ type: "removeFromList", listId, creatorId }, FROZEN),
  note: (listId: string, creatorId: string, note: string) => write({ type: "setListNote", listId, creatorId, note }),
};

const mockRequestService = {
  mine: () =>
    read((s) => newest(s.requests.filter((r) => r.clientId === CLIENT))),
  /** Contact details come back only for an approved list. */
  approvedList: (requestId: string) =>
    read((s) => {
      const request = s.requests.find((r) => r.id === requestId && r.clientId === CLIENT);
      if (!request) throw new Error("This list doesn't exist.");
      if (request.status !== "approved") throw new Error("This list hasn't been approved yet.");
      return { request, client: s.clients.find((c) => c.id === CLIENT)!, creators: creatorsByIds(s, request.creatorIds).map((c) => forClient(s, c)) };
    }),
  create: (listId: string, campaign: string, purpose: string, startDate: string) =>
    write({ type: "requestList", listId, campaign, purpose, startDate }, (s) =>
      s.clients.find((c) => c.id === CLIENT)?.status === "active" ? FROZEN : "Your account is under review, so requests are paused.",
    ),
};

type R<T extends (...a: never[]) => unknown> = Awaited<ReturnType<T>>;
const id = encodeURIComponent;

const apiShortlistService: typeof mockShortlistService = {
  all: () => api<R<typeof mockShortlistService.all>>("/lists"),
  create: (name, creatorIds = []) => api<void>("/lists", { method: "POST", json: { name, creatorIds } }),
  rename: (listId, name) => api<void>(`/lists/${id(listId)}`, { method: "PATCH", json: { name } }),
  remove: (listId) => api<void>(`/lists/${id(listId)}`, { method: "DELETE" }),
  add: (listId, creatorIds) => api<void>(`/lists/${id(listId)}/creators`, { method: "POST", json: { creatorIds } }),
  removeCreator: (listId, creatorId) => api<void>(`/lists/${id(listId)}/creators/${id(creatorId)}`, { method: "DELETE" }),
  note: (listId, creatorId, note) => api<void>(`/lists/${id(listId)}/notes/${id(creatorId)}`, { method: "PUT", json: { note } }),
};

const apiRequestService: typeof mockRequestService = {
  mine: () => api<R<typeof mockRequestService.mine>>("/requests"),
  approvedList: (requestId) => api<R<typeof mockRequestService.approvedList>>(`/requests/${id(requestId)}/list`),
  create: (listId, campaign, purpose, startDate) => api<void>(`/lists/${id(listId)}/request`, { method: "POST", json: { campaign, purpose, startDate } }),
};

export const shortlistService = apiEnabled ? apiShortlistService : mockShortlistService;
export const requestService = apiEnabled ? apiRequestService : mockRequestService;
