import { localize } from "./translate";

const attrs = ["aria-label", "placeholder", "title", "aria-description", "aria-valuetext", "alt"];
const excluded =
  "script,style,noscript,pre,code,kbd,samp,.xterm,[contenteditable],[translate=no],[data-testid=prompt-highlights]";
const content = ".chat-md,.prose-optio,.whitespace-pre-wrap,[data-role=tool],[data-role=thinking]";

function attribute(el: Element, name: string) {
  const value = el.getAttribute(name);
  if (!value) return;
  const next = localize(value);
  if (next !== value) el.setAttribute(name, next);
}

function translateNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement;
    if (!parent || parent.closest(excluded + ",textarea,option:not([value])")) return;
    const text = node.nodeValue;
    if (!text || !/[a-zA-Z]/.test(text)) return;
    if (
      text.trim() === "Added" &&
      parent.closest("[data-testid=local-transcript] li")?.querySelector("strong")?.textContent !==
        "Escape"
    )
      return;
    const next = localize(text, !!parent.closest(content));
    if (next !== text) node.nodeValue = next;
  } else if (node instanceof Element) {
    if (node.closest(excluded)) return;
    for (const name of attrs) attribute(node, name);
    for (const child of node.childNodes) translateNode(child);
  }
}

// Keep the preview local. Never rewrite control values, DOM structure, or API payloads.
// Process only changed subtrees, including overlays and streamed React updates.
export function installJapanesePreview() {
  const observer = new MutationObserver((records) => {
    for (const change of records) {
      if (
        change.type === "attributes" &&
        change.attributeName &&
        change.target instanceof Element
      ) {
        if (!change.target.closest(excluded)) attribute(change.target, change.attributeName);
      } else if (change.type === "characterData") translateNode(change.target);
      else for (const child of change.addedNodes) translateNode(child);
    }
  });
  translateNode(document.body);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: attrs,
  });
  return () => observer.disconnect();
}
