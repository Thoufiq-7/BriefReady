import type { TextSpan, VagueSpan } from "../types/audit";

export interface RenderedSegment {
  key: string;
  text: string;
  start: number;
  end: number;
  isHighlighted: boolean;
  highlightTone?: "confirmed" | "unclear" | "contradiction";
  vague?: VagueSpan;
  piiToken?: string;
}

const PII_TOKEN_RE = /\[(EMAIL|PHONE|URL|HANDLE)_\d+\]/g;

/**
 * Split source text into clean non-overlapping segments for safe React rendering
 * with simultaneous active quote highlights, amber vague-term underlines, and PII token chips.
 */
export function buildHighlightedSegments(params: {
  text: string;
  activeSpans: TextSpan[];
  highlightTone?: "confirmed" | "unclear" | "contradiction";
  vagueSpans: VagueSpan[];
  useSanitizedOffsets: boolean;
}): RenderedSegment[] {
  const { text, activeSpans, highlightTone, vagueSpans, useSanitizedOffsets } = params;
  if (!text) return [];

  const points = new Set<number>([0, text.length]);

  const validActive = activeSpans
    .map((s) => ({
      start: Math.max(0, Math.min(text.length, s.start)),
      end: Math.max(0, Math.min(text.length, s.end)),
    }))
    .filter((s) => s.end > s.start);

  for (const s of validActive) {
    points.add(s.start);
    points.add(s.end);
  }

  const mappedVague = vagueSpans
    .map((v) => {
      const span = useSanitizedOffsets ? v.sanitized_span : v.original_span;
      return {
        vague: v,
        start: Math.max(0, Math.min(text.length, span.start)),
        end: Math.max(0, Math.min(text.length, span.end)),
      };
    })
    .filter((item) => item.end > item.start);

  for (const item of mappedVague) {
    points.add(item.start);
    points.add(item.end);
  }

  const piiMatches: Array<{ start: number; end: number; token: string }> = [];
  if (useSanitizedOffsets) {
    PII_TOKEN_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = PII_TOKEN_RE.exec(text)) !== null) {
      piiMatches.push({ start: m.index, end: m.index + m[0].length, token: m[0] });
      points.add(m.index);
      points.add(m.index + m[0].length);
    }
  }

  const sortedPoints = Array.from(points).sort((a, b) => a - b);
  const segments: RenderedSegment[] = [];

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const start = sortedPoints[i];
    const end = sortedPoints[i + 1];
    if (end <= start) continue;

    const isHighlighted = validActive.some((s) => start >= s.start && end <= s.end);
    const vagueMatch = mappedVague.find((item) => start >= item.start && end <= item.end);
    const piiMatch = piiMatches.find((item) => start >= item.start && end <= item.end);

    segments.push({
      key: `${start}-${end}`,
      text: text.slice(start, end),
      start,
      end,
      isHighlighted,
      highlightTone: isHighlighted ? highlightTone : undefined,
      vague: vagueMatch?.vague,
      piiToken: piiMatch?.token,
    });
  }

  return segments;
}
