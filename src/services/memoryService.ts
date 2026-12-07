import type { DetectedObject, MemoryItem } from "@/types/sightsync";

const KEY = "sightsync-memory-v2";

export function loadMemory(): MemoryItem[] {
  try {
    const value = window.localStorage.getItem(KEY);
    if (!value) return [];
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as MemoryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveMemoryItems(items: MemoryItem[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Storage is optional; the current session remains usable.
  }
}

export function rememberObject(
  object: DetectedObject,
  place: string,
  current: MemoryItem[],
): MemoryItem[] {
  const normalized = object.label.toLowerCase();
  const nextItem: MemoryItem = {
    id: normalized.replace(/\s+/g, "-"),
    item: object.label,
    place,
    position:
      object.position === "center"
        ? "ahead"
        : object.position === "left"
          ? "left"
          : "right",
    score: object.score,
    lastSeenAt: new Date().toISOString(),
  };

  const next = [
    nextItem,
    ...current.filter((entry) => entry.item.toLowerCase() !== normalized),
  ];

  saveMemoryItems(next);
  return next;
}
