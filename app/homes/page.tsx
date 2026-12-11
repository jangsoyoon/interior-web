import type { Metadata } from "next";
import { Homes } from "./Homes";

export const metadata: Metadata = { title: "집 구경" };

export default function HomesPage() {
  return <Homes />;
}
