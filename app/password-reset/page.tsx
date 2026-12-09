import type { Metadata } from "next";
import { PasswordResetForm } from "./PasswordResetForm";

export const metadata: Metadata = { title: "비밀번호 찾기", robots: { index: false } };

export default function PasswordResetPage() {
  return <PasswordResetForm />;
}
