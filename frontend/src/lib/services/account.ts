import { api } from "@/lib/api";
import type { Client, Invoice, Member, Notification, PlanName, Role, Settings } from "@/types";

type Summary = { client: Client; plan: Settings["plans"][number]; used: number; usage: { day: string; count: number }[]; invoices: Invoice[] };

type Checkout = { orderId: string; keyId: string; amount: number; item: string; name: string | null; email: string | null; phone: string | null };
type Paid = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayCheckout = new (options: object) => { open: () => void };

/** Razorpay's checkout script, loaded only when someone pays. */
function loadCheckout(): Promise<RazorpayCheckout> {
  const ready = () => (window as unknown as { Razorpay?: RazorpayCheckout }).Razorpay;
  if (ready()) return Promise.resolve(ready()!);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => (ready() ? resolve(ready()!) : reject(new Error("The payment window didn't load. Refresh and try again.")));
    script.onerror = () => { script.remove(); reject(new Error("The payment window didn't load. Check your connection and try again.")); };
    document.body.append(script);
  });
}

export const billingService = {
  summary: () => api<Summary>("/billing"),
  /**
   * Pays for a plan in Razorpay's window. `opening` runs just before it shows (close any dialog: it would block clicks).
   * Resolves with the new plan once our server has confirmed the payment, or null if the person closed the window.
   */
  buyPlan: async (plan: PlanName, yearly: boolean, opening: () => void) => {
    const order = await api<Checkout>("/billing/plan", { method: "POST", json: { plan, yearly } });
    const Razorpay = await loadCheckout();
    opening();
    const paid = await new Promise<Paid | null>((resolve) => {
      new Razorpay({
        key: order.keyId, order_id: order.orderId, amount: order.amount, currency: "INR", name: "Creolytics", description: order.item,
        prefill: { name: order.name ?? "", email: order.email ?? "", contact: order.phone ?? "" },
        // A failed attempt keeps the window open so the person can try another way to pay.
        handler: resolve, modal: { ondismiss: () => resolve(null), confirm_close: true },
      }).open();
    });
    if (!paid) return null;
    // The server checks the signature and asks Razorpay itself; the webhook adds the credits too if this call is lost.
    return api<{ plan: PlanName; credits: number }>("/billing/verify", { method: "POST", json: { orderId: paid.razorpay_order_id, paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature } });
  },
};

type SetUp = { jobRole: string; type: Client["type"]; phone?: string };

export const accountService = {
  setUp: (answers: SetUp) => api<void>("/account/setup", { method: "POST", json: answers }),
  get: () => api<{ client: Client; members: Member[] }>("/account"),
  save: (company: string, phone?: string) => api<void>("/account", { method: "PATCH", json: { company, phone } }),
  invite: (name: string, email: string) => api<void>("/account/members", { method: "POST", json: { name, email } }),
  removeMember: (memberId: string) => api<void>(`/account/members/${encodeURIComponent(memberId)}`, { method: "DELETE" }),
};

/** The API knows the role from the sign-in, so `role` isn't sent. */
export const notificationService = {
  list: (_role: Role) => api<{ items: Notification[]; unread: number }>("/notifications"),
  markRead: (_role: Role) => api<void>("/notifications/read", { method: "POST" }),
};
