import { z } from "zod";

/** An Indian mobile, with or without +91. The API checks it again and stores it as +91 and ten digits. */
export const mobile = z.string().trim().refine((v) => /^(\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s()-]/g, "")), "Enter a 10-digit Indian mobile number.");
