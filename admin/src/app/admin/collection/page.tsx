import type { Metadata } from "next";
import { CollectionStatus } from "@/components/admin/collection";

export const metadata: Metadata = { title: "Collection" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <CollectionStatus />;
}
