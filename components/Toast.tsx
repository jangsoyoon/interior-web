"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * 화면 아래 가운데에 잠깐 뜨는 알림 (핀터레스트의 "○○에 저장됨 · 실행 취소"처럼).
 * 어디서든 showToast(...) 로 띄우고, 레이아웃의 <Toaster /> 하나가 그린다. 새 알림이 오면 앞의 것을 바꾼다
 */
export interface ToastInput {
  /** 굵게 보이는 앞부분 (보드 이름 등). 없으면 message 만 */
  title?: string;
  message: string;
  imageUrl?: string | null;
  action?: { label: string; run: () => void | Promise<void> };
  /** 글자 링크 (예: 보드 보기) */
  link?: { label: string; href: string };
}

interface ToastItem extends ToastInput {
  id: number;
}

const SHOW_MS = 4000;
let seq = 0;
let listener: ((t: ToastItem | null) => void) | null = null;

export function showToast(toast: ToastInput) {
  listener?.({ ...toast, id: ++seq });
}

export function Toaster() {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listener = setToast;
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast((current) => (current?.id === toast.id ? null : current)), SHOW_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div key={toast.id} className={toast.imageUrl || toast.action ? "toast rich" : "toast"}>
        {toast.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="toast-thumb" src={toast.imageUrl} alt="" />
        )}
        <p className="toast-text">
          {toast.title && <strong>{toast.title}</strong>}
          <span>{toast.message}</span>
        </p>
        {toast.link && (
          <Link href={toast.link.href} className="toast-link" onClick={() => setToast(null)}>
            {toast.link.label}
          </Link>
        )}
        {toast.action && (
          <button
            type="button"
            className="toast-action"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await toast.action!.run();
              } finally {
                setBusy(false);
                setToast(null);
              }
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
