/* Tiny DOM helpers for Letterboxd's own markup (text only - never innerHTML). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export const count = (n: number) => Math.round(n).toLocaleString("en-US");
