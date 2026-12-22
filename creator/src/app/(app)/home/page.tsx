import type { Metadata } from "next";
import { Home } from "@/components/home";

export const metadata: Metadata = { title: "Overview" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Home />;
}
