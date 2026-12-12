"use client";

import { MySpaces } from "./MySpaces";
import { mySpaces, type MySpace } from "@/lib/spaces";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { myReviews, type MyReview } from "@/lib/reviewers";
import { cancelOrder, deleteReview, getOrders, getWrittenReviews, hasInProgress, type MyReview as WrittenOne, type Order, type WrittenReview } from "@/lib/orders";
import { ReviewEditor, type ReviewTarget } from "@/components/ReviewEditor";
import { useConfirm } from "@/components/ConfirmDialog";
import { getBookmarks, loadBookmarks, useCartCount, type ProductSummary } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { AccountSection } from "./AccountSection";
import { AvatarFace } from "@/components/MemberAvatar";
import { MyBookmarks, MyOrders, MyReviews, purchaseCount, reviewCount } from "./MyShopping";
import { Loading } from "@/components/Loading";

export type MyTab = "orders" | "reviews" | "bookmarks" | "spaces";

/**
 * 탭 순서: 내 공간(무엇을 꾸밀지) → 구매 기록(산 것) → 내 리뷰(산 뒤) → 북마크(마음에 둔 상품).
 * 처음 들어오면 내 공간
 */
const TABS: { key: MyTab; label: string }[] = [
  { key: "spaces", label: "내 공간" },
  { key: "orders", label: "구매 기록" },
  { key: "reviews", label: "내 리뷰" },
  { key: "bookmarks", label: "북마크" },
];

const tabOf = (value: string | null): MyTab => (TABS.some((t) => t.key === value) ? (value as MyTab) : "spaces");

/**
 * 마이페이지 (오늘의집·쿠팡처럼 왼쪽 프로필 + 오른쪽 탭): 구매 기록 · 내 리뷰 · 북마크.
 * 계정 설정(닉네임·로그인 방법·로그아웃·탈퇴)은 프로필의 톱니바퀴를 누르면 뜨는 창에서 한다.
 * 탭은 주소(?tab=)에 남겨서 뒤로 가기·새로 고침해도 그대로다. 장바구니는 쇼핑몰들처럼 따로(/cart) 두고 여기서는 바로가기만
 */
export function MyPage() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = tabOf(params.get("tab"));
  const justOrdered = params.get("ordered") === "1";
  const { member } = useSession();
  const leaving = useRef(false);
  const cartCount = useCartCount(!!member);
  const [reviews, setReviews] = useState<MyReview[] | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [written, setWritten] = useState<WrittenReview[] | null>(null);
  const [editing, setEditing] = useState<{ target: ReviewTarget; initial: WrittenOne | null } | null>(null);
  const [confirmDialog, confirm] = useConfirm();
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<ProductSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [spaces, setSpaces] = useState<MySpace[] | null>(null);
  const [spacesError, setSpacesError] = useState<string | null>(null);
  const settings = useRef<HTMLDialogElement>(null);

  // 리뷰를 쓰거나 지우면 직접 쓴 리뷰와 학습 데이터 리뷰(지운 것은 hidden)를 함께 다시 읽는다
  const refreshReviews = () => {
    getWrittenReviews().then(setWritten).catch(() => undefined);
    myReviews().then(setReviews).catch(() => undefined);
  };
  const removeReview = async (itemId: string) => {
    if (!(await confirm({ title: "이 리뷰를 삭제할까요?", text: "삭제하면 되돌릴 수 없어요.", confirmLabel: "삭제", danger: true }))) return false;
    try {
      await deleteReview(itemId);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "리뷰를 삭제하지 못했어요");
      return false;
    }
    refreshReviews();
    return true;
  };

  useEffect(() => {
    if (member === null && !leaving.current) router.replace(`/login?next=${encodeURIComponent(`/me?tab=${tab}`)}`);
  }, [member, router, tab]);

  useEffect(() => {
    if (!member) return;
    let stopped = false;
    // 못 불러온 것을 "구매한 상품이 없어요"로 보이면 안 되므로 따로 알린다
    const failed = () => !stopped && setReviewsError("구매 기록·리뷰를 불러오지 못했어요. 잠시 후 다시 시도해 주세요");
    myReviews()
      .then((list) => !stopped && setReviews(list))
      .catch(failed);
    getOrders()
      .then((list) => !stopped && setOrders(list))
      .catch(failed);
    getWrittenReviews()
      .then((list) => !stopped && setWritten(list))
      .catch(failed);
    getBookmarks()
      .then((list) => {
        if (stopped) return;
        setBookmarks(list);
        return loadBookmarks(list.map((p) => p.itemId));
      })
      .catch((e: unknown) => !stopped && setError(e instanceof Error ? e.message : "북마크를 불러오지 못했어요"));
    mySpaces()
      .then((list) => !stopped && setSpaces(list))
      .catch(() => !stopped && setSpacesError("내 공간을 불러오지 못했어요. 잠시 후 다시 시도해 주세요"));
    return () => {
      stopped = true;
    };
  }, [member]);

  // 배송 중인 주문이 있으면 구매 기록 탭에서 15초마다 다시 읽는다 (시연용 배송 단계가 서버에서 넘어간다)
  const active = tab === "orders" && hasInProgress(orders);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      getOrders().then(setOrders).catch(() => undefined);
    }, 15_000);
    return () => clearInterval(timer);
  }, [active]);

  if (!member) return <Loading label="불러오는 중" className="center" />;

  const go = (next: MyTab) => router.replace(`/me?tab=${next}`, { scroll: false });
  const count = (n: number | null | undefined) => (n == null ? "" : n.toLocaleString());
  // 개수는 탭 이름 옆에만 (왼쪽에 같은 숫자 칸을 따로 두지 않는다)
  const counts: Record<MyTab, number | undefined> = {
    orders: purchaseCount(orders, reviews),
    reviews: reviewCount(written, reviews),
    bookmarks: bookmarks?.length,
    spaces: spaces?.length,
  };
  const joined = new Date(member.joinedAt);

  return (
    <div className="page-lg mypage">
      <aside className="mypage-side">
        <div className="mypage-profile">
          <button
            type="button"
            className="mypage-gear"
            aria-label="계정 설정"
            title="계정 설정"
            onClick={() => settings.current?.showModal()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </button>
          {/* 마이페이지는 보여 주기만, 사진·닉네임 바꾸기는 톱니바퀴(계정 설정) 한 곳에서. 얼굴을 눌러도 설정이 열린다 */}
          <button type="button" className="mypage-avatar" aria-label="프로필 사진 바꾸기 (계정 설정)" onClick={() => settings.current?.showModal()}>
            <AvatarFace url={member.avatarUrl} size={64} />
          </button>
          <p className="mypage-nickname">{member.nickname}</p>
          <p className="muted small-text">
            {`${joined.getFullYear()}.${joined.getMonth() + 1}.${joined.getDate()}`} 가입
          </p>
        </div>
        <Link href="/cart" className="mypage-cart">
          <span>장바구니</span>
          <span>
            {count(cartCount)} <span aria-hidden="true">›</span>
          </span>
        </Link>
        <Link href="/boards" className="mypage-cart">
          <span>내 보드</span>
          <span aria-hidden="true">›</span>
        </Link>
      </aside>

      <section className="mypage-main">
        <nav className="mypage-tabs" role="tablist" aria-label="마이페이지">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={tab === t.key ? "on" : undefined}
              onClick={() => go(t.key)}
            >
              {t.label}
              <span className="mypage-tab-count">{count(counts[t.key])}</span>
            </button>
          ))}
        </nav>

        {reviewsError && (tab === "orders" || tab === "reviews") && <p className="alert">{reviewsError}</p>}
        {!reviewsError && tab === "orders" && (
          <MyOrders
            orders={orders}
            history={reviews}
            written={written}
            justOrdered={justOrdered}
            onCancel={async (orderId) => {
              await cancelOrder(orderId);
              setOrders(await getOrders());
            }}
            onWrite={(target, initial) => setEditing({ target, initial })}
            onDelete={removeReview}
          />
        )}
        {!reviewsError && tab === "reviews" && (
          <MyReviews
            written={written}
            history={reviews}
            focus={params.get("item")}
            onWrite={(target, initial) => setEditing({ target, initial })}
            onDelete={removeReview}
          />
        )}
        <ReviewEditor
          target={editing?.target ?? null}
          initial={editing?.initial ?? null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refreshReviews();
          }}
        />
        {confirmDialog}
        {tab === "bookmarks" && <MyBookmarks items={bookmarks} error={error} />}
        {tab === "spaces" && <MySpaces spaces={spaces} error={spacesError} onChange={setSpaces} />}
      </section>

      {/* 계정 설정 창: <dialog> 라서 Esc·바깥 포커스 막기를 브라우저가 해 준다. 바깥(배경)을 눌러도 닫힌다 */}
      <dialog
        ref={settings}
        className="settings-dialog"
        aria-labelledby="settings-title"
        onClick={(e) => e.target === e.currentTarget && settings.current?.close()}
      >
        <div className="settings-body">
          <div className="settings-head">
            <h2 id="settings-title" className="title-sm">
              계정 설정
            </h2>
            <button type="button" className="settings-close" aria-label="닫기" onClick={() => settings.current?.close()}>
              ×
            </button>
          </div>
          <AccountSection onLeaving={() => (leaving.current = true)} />
        </div>
      </dialog>
    </div>
  );
}
