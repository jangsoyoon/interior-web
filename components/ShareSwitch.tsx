"use client";

/**
 * 집 구경 공개 스위치 (사진 한 장 단위). 올릴 때·올린 뒤 어디서나 같은 모양으로 쓴다.
 * 글자는 "집 구경에 올리기" 하나만 (켜짐/꺼짐은 스위치가 보여 준다). compact: 카드처럼 좁은 곳에서는 "집 구경"
 */
export function ShareSwitch({
  checked,
  onChange,
  disabled,
  compact,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <label
      className={compact ? "share-switch compact" : "share-switch"}
      title={checked ? "집 구경에 올라가 있어요. 끄면 나만 봐요" : "켜면 다른 사람도 집 구경에서 이 사진을 볼 수 있어요"}
    >
      <span className="share-switch-text">{compact ? "집 구경" : "집 구경에 올리기"}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="share-switch-track" aria-hidden="true" />
    </label>
  );
}
