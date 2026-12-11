import type { Metadata } from "next";
import { Bookmarks } from "./Bookmarks";

export const metadata: Metadata = { title: "북마크", robots: { index: false } };

export default function Page() {
  return <Bookmarks />;
}
