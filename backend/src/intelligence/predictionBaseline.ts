/**
 * Baseline Performance Prediction — Transparent Statistical Baseline
 *
 * Uses a recency-weighted average of normalized historical assessment scores.
 * Never claims calibrated exam-score prediction accuracy and returns null estimates
 * when historical evidence is absent or insufficient (< 3 records).
 */

export type PredictionEvidenceStatus =
  | "NOT_ASSESSED"
  | "INSUFFICIENT_DATA"
  | "PROVISIONAL";

export interface HistoricalAssessmentRecord {
  assessmentId?: string;
  score: number;
  maxScore: number;
  completedAt: Date | string;
}

export interface PerformanceBaselineResult {
  evidenceStatus: PredictionEvidenceStatus;
  recordCount: number;
  predictedNormalizedScore: number | null;
  predictedPercentage: number | null;
  method: string;
  disclaimer: string;
}

const validateRecord = (record: HistoricalAssessmentRecord, index: number): number => {
  if (typeof record.score !== "number" || !Number.isFinite(record.score) || record.score < 0) {
    throw new Error(`Invalid score at record index ${index}: must be a finite number >= 0.`);
  }
  if (typeof record.maxScore !== "number" || !Number.isFinite(record.maxScore) || record.maxScore <= 0) {
    throw new Error(`Invalid maxScore at record index ${index}: must be a finite number > 0.`);
  }
  if (record.score > record.maxScore) {
    throw new Error(`Invalid score at record index ${index}: score cannot exceed maxScore.`);
  }

  const timestamp = new Date(record.completedAt).getTime();
  if (!Number.isFinite(timestamp)) {
    throw new Error(`Invalid completedAt date at record index ${index}.`);
  }

  return timestamp;
};

/**
 * Computes a deterministic recency-weighted baseline estimate from past assessments.
 * Only uses historical records provided in `history` (no future data).
 */
export const predictPerformanceBaseline = (
  history: readonly HistoricalAssessmentRecord[],
): PerformanceBaselineResult => {
  const parsed = history.map((record, index) => {
    const timestamp = validateRecord(record, index);
    return {
      normalized: record.score / record.maxScore,
      timestamp,
    };
  });

  if (parsed.length === 0) {
    return {
      evidenceStatus: "NOT_ASSESSED",
      recordCount: 0,
      predictedNormalizedScore: null,
      predictedPercentage: null,
      method: "recency_weighted_moving_average",
      disclaimer: "No assessment history available; no performance estimate can be generated.",
    };
  }

  if (parsed.length < 3) {
    return {
      evidenceStatus: "INSUFFICIENT_DATA",
      recordCount: parsed.length,
      predictedNormalizedScore: null,
      predictedPercentage: null,
      method: "recency_weighted_moving_average",
      disclaimer: `Insufficient history (${parsed.length} record(s)); at least 3 completed assessments are required for a provisional baseline.`,
    };
  }

  // Sort chronologically (oldest -> newest) so recent assessments receive linearly higher weight
  const ordered = [...parsed].sort((a, b) => a.timestamp - b.timestamp);

  let weightedSum = 0;
  let weightTotal = 0;

  ordered.forEach((item, idx) => {
    const weight = idx + 1;
    weightedSum += item.normalized * weight;
    weightTotal += weight;
  });

  const predictedNormalizedScore = Number((weightedSum / weightTotal).toFixed(4));
  const predictedPercentage = Number((predictedNormalizedScore * 100).toFixed(2));

  return {
    evidenceStatus: "PROVISIONAL",
    recordCount: ordered.length,
    predictedNormalizedScore,
    predictedPercentage,
    method: "recency_weighted_moving_average",
    disclaimer:
      "Provisional baseline from historical assessment scores only; not a calibrated or guaranteed exam-score prediction.",
  };
};
