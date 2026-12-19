// How many cases are saved on this phone, for the home screen's My Cases link.
// Pure functions with the storage and event target passed in, so they are
// unit-tested in Node. The home screen reads them with useSyncExternalStore.
import { CASES_KEY, listCases, type StorageLike } from "./cases";

/** Number of saved cases. 0 when storage is missing, blocked or damaged. */
export function countCases(storage: StorageLike | null): number {
  try {
    return listCases(storage).length;
  } catch {
    return 0;
  }
}

type EventSource = Pick<EventTarget, "addEventListener" | "removeEventListener">;

/** Call onChange when another tab changes the saved cases. Returns unsubscribe. */
export function subscribeToCases(target: EventSource, onChange: () => void): () => void {
  const onStorage = (event: Event) => {
    const key = (event as StorageEvent).key;
    // key is null when storage was cleared.
    if (key === CASES_KEY || key === null) onChange();
  };
  target.addEventListener("storage", onStorage);
  return () => target.removeEventListener("storage", onStorage);
}
