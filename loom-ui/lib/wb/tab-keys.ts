/** Arrow, Home and End keys move between the tabs of a tablist, selecting as they go. */
export function tabKeys(e: { key: string; currentTarget: HTMLElement; preventDefault(): void }) {
  const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
  const i = tabs.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  const n = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
  if (n < 0) return;
  e.preventDefault();
  tabs[n].focus();
  tabs[n].click();
}
