export interface AttemptTrendInput {
  isCorrect: boolean;
  submittedAt: Date | string;
}

export interface PerformanceTrendResult {
  status: "not_enough_data" | "simulation";
  attemptCount: number;
  recentAccuracy: number | null;
  movingAverage: number | null;
  note: string;
}

/**
 * Simple historical trend baseline (never claims real-world exam score prediction).
 */
export const computePerformanceTrend = (
  attempts: AttemptTrendInput[],
  windowSize = 5,
): PerformanceTrendResult => {
  if (attempts.length < 3) {
    return {
      status: "not_enough_data",
      attemptCount: attempts.length,
      recentAccuracy: null,
      movingAverage: null,
      note: "Not enough data: at least 3 graded attempts are required to compute a trend.",
    };
  }

  const ordered = [...attempts].sort(
    (a, b) =>
      new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime(),
  );

  const totalCorrect = ordered.filter((a) => a.isCorrect).length;
  const recentSlice = ordered.slice(-windowSize);
  const recentCorrect = recentSlice.filter((a) => a.isCorrect).length;

  return {
    status: "simulation",
    attemptCount: ordered.length,
    recentAccuracy: Number((totalCorrect / ordered.length).toFixed(3)),
    movingAverage: Number((recentCorrect / recentSlice.length).toFixed(3)),
    note: `Prototype trend over last ${recentSlice.length} attempt(s); not a calibrated exam-score prediction.`,
  };
};
