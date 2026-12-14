import { createCn } from "cn/config";

// Without this, merging treats our own text sizes as colours and drops them next to a text colour.
export const cn = createCn({ extend: { classGroups: { "font-size": [{ text: ["small", "title", "lead", "h2", "display", "eyebrow"] }] } } });
