import { getConfidenceStatus, type ConfidenceStatus } from "./bkt";

export interface GapConceptInput {
  conceptId: string;
  code: string;
  title: string;
  pKnown: number;
  evidenceCount: number;
  priorityWeight: number;
}

export interface RankedGapItem {
  conceptId: string;
  code: string;
  title: string;
  pKnown: number;
  evidenceCount: number;
  confidenceStatus: ConfidenceStatus;
  statusLabel: "weak" | "developing" | "strong" | "needs_more_assessment";
  gapScore: number;
  reason: string;
}

const evidenceFactor = (evidenceCount: number): number => {
  if (evidenceCount < 3) return 0;
  if (evidenceCount <= 5) return 0.85;
  return 1.0;
};

/**
 * Ranks concepts with sufficient evidence by gap_score = (1 - p_known) * priorityWeight * evidenceFactor.
 * Concepts with < 3 attempts are explicitly marked 'needs_more_assessment' rather than 'weak'.
 */
export const rankLearningGaps = (
  concepts: GapConceptInput[],
): RankedGapItem[] => {
  const items: RankedGapItem[] = concepts.map((c) => {
    const confidenceStatus = getConfidenceStatus(c.evidenceCount);

    if (c.evidenceCount < 3) {
      return {
        conceptId: c.conceptId,
        code: c.code,
        title: c.title,
        pKnown: c.pKnown,
        evidenceCount: c.evidenceCount,
        confidenceStatus,
        statusLabel: "needs_more_assessment",
        gapScore: 0,
        reason:
          c.evidenceCount === 0
            ? "Not assessed yet; complete diagnostic or practice items."
            : `Only ${c.evidenceCount} attempt(s) recorded; collect at least 3 attempts before labelling as weak.`,
      };
    }

    const factor = evidenceFactor(c.evidenceCount);
    const gapScore = Number(
      ((1 - c.pKnown) * c.priorityWeight * factor).toFixed(4),
    );
    const statusLabel: RankedGapItem["statusLabel"] =
      c.pKnown < 0.5 ? "weak" : c.pKnown < 0.75 ? "developing" : "strong";

    return {
      conceptId: c.conceptId,
      code: c.code,
      title: c.title,
      pKnown: c.pKnown,
      evidenceCount: c.evidenceCount,
      confidenceStatus,
      statusLabel,
      gapScore,
      reason: `Mastery ${(c.pKnown * 100).toFixed(0)}% across ${c.evidenceCount} attempts (priority ${c.priorityWeight}).`,
    };
  });

  return items.sort((a, b) => {
    if (a.statusLabel === "needs_more_assessment" && b.statusLabel !== "needs_more_assessment") {
      return 1;
    }
    if (b.statusLabel === "needs_more_assessment" && a.statusLabel !== "needs_more_assessment") {
      return -1;
    }
    if (Math.abs(b.gapScore - a.gapScore) > 1e-9) {
      return b.gapScore - a.gapScore;
    }
    return a.code.localeCompare(b.code);
  });
};
