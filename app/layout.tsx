import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ShoppingAssistant } from "@/components/ShoppingAssistant";
import { Toaster } from "@/components/Toast";
import { SessionProvider } from "@/lib/session";
import "./globals.css";
import "./spaces.css";

const noto = Noto_Sans_KR({ weight: ["400", "500", "700", "900"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "룸메이트", template: "%s · 룸메이트" },
  description: "우리 집 사진 한 장이면 어울리는 가구 세트를 골라 드려요",
  openGraph: {
    title: "룸메이트",
    description: "우리 집 사진 한 장이면 어울리는 가구 세트를 골라 드려요",
    type: "website",
    locale: "ko_KR",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // 확장 프로그램이 html·body 에 속성을 끼워 넣어도 hydration 경고를 내지 않게 (이 태그 자신의 속성만 해당, 안쪽 태그는 아님)
    <html lang="ko" suppressHydrationWarning>
      <body className={noto.className} suppressHydrationWarning>
        <SessionProvider>
          <Header />
          <main className="main">{children}</main>
          <Footer />
          <ShoppingAssistant />
          <Toaster />
        </SessionProvider>
      </body>
    </html>
  );
}
