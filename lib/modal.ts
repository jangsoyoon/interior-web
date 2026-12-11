/** 팝업(dialog)을 열고 첫 버튼 대신 제목(h2[tabindex])에 초점을 둔다 (첫 칩에 파란 초점 테두리가 생기지 않게) */
export function openModal(el: HTMLDialogElement | null) {
  if (!el || el.open) return;
  el.showModal();
  el.querySelector<HTMLElement>("h2[tabindex]")?.focus();
}
