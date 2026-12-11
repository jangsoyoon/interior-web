"use client";

import { useEffect } from "react";
import { signalAnalyzing } from "@/lib/assistant";

/** 분석 대기 화면에 넣어 두면, 떠 있는 동안 도우미가 작아지고 "기다리는 동안 물어보세요"를 띄운다 */
export function AnalyzingSignal() {
  useEffect(() => {
    signalAnalyzing(true);
    return () => signalAnalyzing(false);
  }, []);
  return null;
}
