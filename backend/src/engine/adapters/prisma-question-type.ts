/**
 * Boundary guard aligning the Intelligence Engine's `QuestionType` contract
 * with Prisma's `QuestionType` enum (`MCQ` | `SHORT_ANSWER`).
 *
 * The engine keeps `TRUE_FALSE` in its type contract for future support, while
 * the current PostgreSQL/Prisma schema does not support it. This helper fails
 * explicitly before database persistence instead of silently mapping
 * `TRUE_FALSE` to `MCQ`.
 */

import type { QuestionType as PrismaQuestionType } from "@prisma/client";
import type { QuestionType as EngineQuestionType } from "../types/engine.types";

/**
 * Converts an engine `QuestionType` to a Prisma-supported `QuestionType`.
 *
 * @throws {RangeError} If `questionType` is `"TRUE_FALSE"` or any value unsupported by Prisma.
 */
export const toPrismaQuestionType = (
    questionType: EngineQuestionType,
): PrismaQuestionType => {
    if (questionType === "MCQ" || questionType === "SHORT_ANSWER") {
        return questionType;
    }

    throw new RangeError(
        `Unsupported Prisma QuestionType "${String(questionType)}": current database schema supports only "MCQ" and "SHORT_ANSWER". Do not silently map "TRUE_FALSE" to "MCQ".`,
    );
};
