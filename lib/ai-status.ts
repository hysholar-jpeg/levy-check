// Browser side: ask the server once per page load whether AI is on.
// Any failure (offline, error, odd answer) counts as "off", so the app falls
// back to the no-AI path instead of making calls that will fail.

let pending: Promise<boolean> | null = null;

export function parseAiStatus(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { available?: unknown }).available === true
  );
}

export function getAiStatus(fetcher: typeof fetch = fetch): Promise<boolean> {
  if (pending) return pending;
  pending = fetcher("/api/ai-status", { cache: "no-store" })
    .then(async (res) => (res.ok ? parseAiStatus(await res.json()) : false))
    .catch(() => false)
    .then((available) => {
      // Ask again next time if the answer was "off" (it may have been a network blip).
      if (!available) pending = null;
      return available;
    });
  return pending;
}

/** For tests only. */
export function resetAiStatusForTests(): void {
  pending = null;
}
