import { redirect } from "next/navigation";

// Old bookmarks return to the existing Discover preview.
export default function Demo() {
  redirect("/#profile");
}
