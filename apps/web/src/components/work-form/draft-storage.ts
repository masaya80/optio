import type { WorkDraft } from "./model";

// A draft can contain private instructions. Keep it in the current tab only.
// Credentials and minted webhook secrets live outside WorkDraft.
export function readDraft(key: string): WorkDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return draft?.location &&
      draft.trigger &&
      draft.event &&
      draft.agent &&
      draft.agentOptions &&
      draft.settings &&
      Array.isArray(draft.dependsOn) &&
      typeof draft.prompt === "string"
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function saveDraft(key: string, draft: WorkDraft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Avoid restoring stale content if the new version exceeds the quota.
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Storage is disabled. The form is still usable.
    }
  }
}
