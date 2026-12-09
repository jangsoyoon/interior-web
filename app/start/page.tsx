import type { Metadata } from "next";
import { StartForm } from "./StartForm";

export const metadata: Metadata = {
  title: "사진으로 시작",
  description: "방 사진 한 장을 올리면 분위기와 가구를 읽고 어울리는 가구 세트를 추천해요",
};

export default function StartPage() {
  return <StartForm />;
}
