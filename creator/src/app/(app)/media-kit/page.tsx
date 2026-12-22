import type { Metadata } from "next";
import { MediaKit } from "@/components/media-kit";

export const metadata: Metadata = { title: "Media kit" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <MediaKit />;
}
