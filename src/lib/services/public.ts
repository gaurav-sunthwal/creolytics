import { mockProfile } from "@/lib/instagram";
import { setRole } from "@/lib/db";
import type { Role } from "@/types";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Free tools, forms and sign-in: everything that works without an account. */
export const toolService = {
  profile: async (handle: string) => {
    await wait(1100);
    return mockProfile(handle);
  },
};

export const leadService = {
  /** TODO connect to a CRM or inbox. Nothing is sent in this build. */
  submit: async (_kind: "contact" | "demo", _fields: Record<string, string>) => wait(500),
};

export const authService = {
  signIn: async (role: Role) => {
    await wait(300);
    setRole(role);
  },
  /** TODO create a real workspace. The demo opens the sample client instead. */
  signUp: async (_fields: Record<string, string>) => {
    await wait(500);
    setRole("client");
  },
  resetPassword: async (_email: string) => wait(500),
  signOut: () => setRole(null),
};
