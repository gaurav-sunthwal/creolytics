import { api } from "@/lib/api";
import type { Notification, Role } from "@/types";

/** The API knows the role from the sign-in, so `role` isn't sent. */
export const notificationService = {
  list: (_role: Role) => api<{ items: Notification[]; unread: number }>("/notifications"),
  markRead: (_role: Role) => api<void>("/notifications/read", { method: "POST" }),
};
