"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** 확인 창에 띄울 내용. danger: 되돌릴 수 없는 일 (확인 버튼을 빨갛게) */
export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

/**
 * 브라우저 기본 confirm 대신 쓰는 확인 창.
 * const [confirmDialog, confirm] = useConfirm(); ... if (!(await confirm({ title: "..." }))) return; ... {confirmDialog}
 */
export function useConfirm(): [React.ReactNode, (options: ConfirmOptions) => Promise<boolean>] {
  const [asking, setAsking] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setAsking({ options, resolve })),
    [],
  );
  const answer = (ok: boolean) => {
    asking?.resolve(ok);
    setAsking(null);
  };
  return [asking ? <ConfirmDialog options={asking.options} onAnswer={answer} /> : null, confirm];
}

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (ok: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const answered = useRef(false);
  const body = useRef<HTMLDivElement>(null);
  const answer = (ok: boolean) => {
    if (answered.current) return;
    answered.current = true;
    onAnswer(ok);
  };

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    // 브라우저가 첫 버튼에 포커스 링을 띄우지 않게 창 본문에 포커스 (Tab 으로 버튼으로 가고, Esc 는 취소)
    body.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="settings-dialog confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => e.target === e.currentTarget && answer(false)}
      onCancel={(e) => {
        e.preventDefault();
        answer(false);
      }}
    >
      <div ref={body} className="settings-body" tabIndex={-1}>
        <h2 id="confirm-dialog-title" className="confirm-dialog-title">
          {options.title}
        </h2>
        {options.text && <p className="confirm-dialog-text">{options.text}</p>}
        <div className="confirm-dialog-actions">
          <button type="button" className="button outline" onClick={() => answer(false)}>
            {options.cancelLabel ?? "취소"}
          </button>
          <button
            type="button"
            className={options.danger ? "button confirm-dialog-danger" : "button"}
            onClick={() => answer(true)}
          >
            {options.confirmLabel ?? "확인"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
