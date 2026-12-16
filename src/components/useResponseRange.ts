import { useState } from "react";
import { liveFrequencySpan, type FrequencyScale, type FrequencySpan } from "../lib/plot-scales";

// A manual view during audition belongs to this slider position only. The
// next movement resumes tracking, and the saved sweep survives a reset.
export function useResponseRange(base: FrequencySpan, scale: FrequencyScale,
  cutoff?: number, band?: { lower: number; upper: number }, ceiling = Infinity) {
  const [manual, setManual] = useState<{ cutoff: number; range: FrequencySpan }>();
  const custom = manual && manual.cutoff === cutoff && manual.range.max <= ceiling
    && (scale === "linear" || manual.range.min > 0) ? manual.range : undefined;
  if (manual && !custom) setManual(undefined);
  if (cutoff === undefined) return { range: base };
  const range = custom ?? liveFrequencySpan(base, scale, cutoff, band, ceiling);
  return { range, override: (range: FrequencySpan) => setManual({ cutoff, range }) };
}
