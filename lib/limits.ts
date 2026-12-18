// Size limits shared by the browser and the API routes (BRIEF 7 A1 guardrails).

/** Largest photo accepted after downscaling and re-encoding: 4 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Longest typed or pasted message accepted by /api/extract. */
export const MAX_TEXT_CHARS = 2000;
