import type { Metadata } from "next";
import { MemberPage } from "./MemberPage";

export const metadata: Metadata = { title: "집 구경" };

export default async function Page({ params }: { params: Promise<{ memberId: string }> }) {
  return <MemberPage memberId={(await params).memberId} />;
}
