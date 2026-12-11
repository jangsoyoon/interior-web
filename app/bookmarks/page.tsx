import { redirect } from "next/navigation";

/** 북마크는 마이페이지 탭으로 옮겼다 (예전 주소로 들어와도 그곳으로) */
export default function Page() {
  redirect("/me?tab=bookmarks");
}
