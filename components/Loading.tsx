/**
 * 불러오는 중 표시: 글자만 두지 않고 도는 동그라미를 함께 (기다리는 중이라는 게 바로 보이게).
 *  - Loading: 한 줄 (목록·화면 자리)
 *  - Busy: 버튼·문장 안에 끼워 쓰는 작은 것
 */
export function Loading({ label = "불러오는 중", className }: { label?: string; className?: string }) {
  return (
    <p className={["loading", className].filter(Boolean).join(" ")} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </p>
  );
}

export function Busy({ label }: { label: string }) {
  return (
    <span className="busy" role="status" aria-live="polite">
      <span className="spinner sm" aria-hidden="true" />
      {label}
    </span>
  );
}
