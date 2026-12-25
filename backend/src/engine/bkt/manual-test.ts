
import { runBKT } from "./bkt-engine";
import { predictCorrectProbability } from "./bkt-predict";
import { updateBKTModel } from "./bkt-update";
import { DEFAULT_BKT_PARAMS } from "../config/algorithm-params";

const approxEqual = (
    actual: number,
    expected: number,
    tolerance = 1e-10,
): boolean => Math.abs(actual - expected) < tolerance;

const logResult = (name: string, passed: boolean): void => {
    console.log(`${name}: ${passed ? "PASS" : "FAIL"}`);
};

let passedTests = 0;
let failedTests = 0;

const check = (name: string, passed: boolean): void => {
    logResult(name, passed);

    if (passed) {
        passedTests++;
    } else {
        failedTests++;
    }
};

// TEST 1: Initial Mastery
console.log("\n--- TEST 1: INITIAL STATE ---");

const initial = runBKT({
    studentId: "student-1",
    conceptId: "math-1",
    answers: [],
});

console.log("Initial Mastery:", initial.knowledge.bktModel.probMastery);
console.log("Prediction:", initial.predictedCorrectProbability);

check("Initial Mastery = 0.2", approxEqual(initial.knowledge.bktModel.probMastery, 0.2));
check("Initial Prediction = 0.34", approxEqual(initial.predictedCorrectProbability, 0.34));
check("Initial Attempts = 0", initial.knowledge.totalAttempts === 0);

// TEST 2: One Correct Answer
console.log("\n--- TEST 2: ONE CORRECT ANSWER ---");

const correct = runBKT({
    studentId: "student-1",
    conceptId: "math-1",
    answers: [true],
});

console.log("Mastery:", correct.knowledge.bktModel.probMastery);
console.log("Prediction:", correct.predictedCorrectProbability);
console.log("Attempts:", correct.knowledge.totalAttempts);
console.log("Correct Attempts:", correct.knowledge.correctAttempts);

check("Correct Mastery = 0.6", approxEqual(correct.knowledge.bktModel.probMastery, 0.6));
check("Correct Prediction = 0.62", approxEqual(correct.predictedCorrectProbability, 0.62));
check("Attempts = 1", correct.knowledge.totalAttempts === 1);
check("Correct Attempts = 1", correct.knowledge.correctAttempts === 1);

// TEST 3: One Incorrect Answer
console.log("\n--- TEST 3: ONE INCORRECT ANSWER ---");

const incorrect = runBKT({
    studentId: "student-1",
    conceptId: "math-1",
    answers: [false],
});

console.log("Mastery:", incorrect.knowledge.bktModel.probMastery);
console.log("Prediction:", incorrect.predictedCorrectProbability);
console.log("Attempts:", incorrect.knowledge.totalAttempts);
console.log("Correct Attempts:", incorrect.knowledge.correctAttempts);

check(
    "Incorrect Mastery = 0.1757575758",
    approxEqual(incorrect.knowledge.bktModel.probMastery, 0.17575757575757575),
);
check(
    "Incorrect Prediction = 0.323030303",
    approxEqual(incorrect.predictedCorrectProbability, 0.323030303030303),
);
check("Incorrect Attempts = 1", incorrect.knowledge.totalAttempts === 1);
check("Correct Attempts = 0", incorrect.knowledge.correctAttempts === 0);

// TEST 4: Three Correct Answers
console.log("\n--- TEST 4: THREE CORRECT ANSWERS ---");

const threeCorrect = runBKT({
    studentId: "student-2",
    conceptId: "algebra",
    answers: [true, true, true],
});

console.log("Mastery:", threeCorrect.knowledge.bktModel.probMastery);
console.log("Prediction:", threeCorrect.predictedCorrectProbability);
console.log("Attempts:", threeCorrect.knowledge.totalAttempts);

check("Three Correct Mastery increases", threeCorrect.knowledge.bktModel.probMastery > 0.2);
check("Three Correct Attempts = 3", threeCorrect.knowledge.totalAttempts === 3);
check("Three Correct Answers Count = 3", threeCorrect.knowledge.correctAttempts === 3);

// TEST 5: Three Incorrect Answers
console.log("\n--- TEST 5: THREE INCORRECT ANSWERS ---");

const threeIncorrect = runBKT({
    studentId: "student-3",
    conceptId: "algebra",
    answers: [false, false, false],
});

console.log("Mastery:", threeIncorrect.knowledge.bktModel.probMastery);
console.log("Prediction:", threeIncorrect.predictedCorrectProbability);
console.log("Attempts:", threeIncorrect.knowledge.totalAttempts);

check("Three Incorrect Mastery below initial", threeIncorrect.knowledge.bktModel.probMastery < 0.2);
check("Three Incorrect Attempts = 3", threeIncorrect.knowledge.totalAttempts === 3);
check("Three Incorrect Correct Count = 0", threeIncorrect.knowledge.correctAttempts === 0);

// TEST 6: Direct Prediction Formula
console.log("\n--- TEST 6: PREDICTION FORMULA ---");

const prediction = predictCorrectProbability({
    probMastery: 0.8,
    probSlip: 0.1,
    probGuess: 0.2,
    probTransit: 0.15,
});

console.log("Prediction:", prediction);

check("Prediction = 0.76", approxEqual(prediction, 0.76));

// TEST 7: Direct Update Formula
console.log("\n--- TEST 7: BKT MODEL UPDATE ---");

const updatedModel = updateBKTModel(DEFAULT_BKT_PARAMS, true);

console.log("Mastery after correct:", updatedModel.probMastery);

check("Direct Update Mastery = 0.6", approxEqual(updatedModel.probMastery, 0.6));

// TEST 8: Invalid Input
console.log("\n--- TEST 8: INVALID INPUT ---");

let invalidRejected = false;

try {
    runBKT({
        studentId: "student-4",
        conceptId: "math-1",
        answers: [true, false, 1] as boolean[],
    });
} catch (error) {
    invalidRejected = error instanceof TypeError;
    console.log("Invalid input rejected:", error instanceof Error ? error.message : error);
}

check("Invalid Input Rejected", invalidRejected);

// TEST 9: Answer Order Sensitivity
console.log("\n--- TEST 9: ANSWER ORDER ---");

const sequenceA = runBKT({
    studentId: "student-9",
    conceptId: "math",
    answers: [true, false],
});

const sequenceB = runBKT({
    studentId: "student-9",
    conceptId: "math",
    answers: [false, true],
});

console.log("Correct → Incorrect:", sequenceA.knowledge.bktModel.probMastery);
console.log("Incorrect → Correct:", sequenceB.knowledge.bktModel.probMastery);

check(
    "Answer Order Changes Mastery",
    !approxEqual(
        sequenceA.knowledge.bktModel.probMastery,
        sequenceB.knowledge.bktModel.probMastery,
    ),
);

// TEST 10: Previous Knowledge Continuation
console.log("\n--- TEST 10: PREVIOUS KNOWLEDGE ---");

const firstSession = runBKT({
    studentId: "student-10",
    conceptId: "algebra",
    answers: [true, true],
});

const secondSession = runBKT({
    studentId: "student-10",
    conceptId: "algebra",
    answers: [true],
    previousKnowledge: firstSession.knowledge,
});

console.log("First Session Mastery:", firstSession.knowledge.bktModel.probMastery);
console.log("Second Session Mastery:", secondSession.knowledge.bktModel.probMastery);
console.log("Total Attempts:", secondSession.knowledge.totalAttempts);
console.log("Correct Attempts:", secondSession.knowledge.correctAttempts);

check(
    "Continuation Increases Mastery",
    secondSession.knowledge.bktModel.probMastery > firstSession.knowledge.bktModel.probMastery,
);
check("Continuation Total Attempts = 3", secondSession.knowledge.totalAttempts === 3);
check("Continuation Correct Attempts = 3", secondSession.knowledge.correctAttempts === 3);

// TEST 11: Long Sequence Stability
console.log("\n--- TEST 11: LONG SEQUENCE ---");

const longSequence = runBKT({
    studentId: "student-11",
    conceptId: "physics",
    answers: Array(1000).fill(true),
});

const mastery = longSequence.knowledge.bktModel.probMastery;
const longPrediction = longSequence.predictedCorrectProbability;

console.log("Mastery after 1000 correct:", mastery);
console.log("Prediction:", longPrediction);
console.log("Attempts:", longSequence.knowledge.totalAttempts);

check("Mastery Within [0, 1]", mastery >= 0 && mastery <= 1);
check("Prediction Within [0, 1]", longPrediction >= 0 && longPrediction <= 1);
check("No NaN or Infinity", Number.isFinite(mastery) && Number.isFinite(longPrediction));
check("1000 Attempts Processed", longSequence.knowledge.totalAttempts === 1000);

// FINAL SUMMARY
console.log("\n==============================");
console.log("BKT MANUAL TEST SUMMARY");
console.log("==============================");
console.log("Passed:", passedTests);
console.log("Failed:", failedTests);
console.log("Total:", passedTests + failedTests);
console.log("Result:", failedTests === 0 ? "ALL TESTS PASSED" : "SOME TESTS FAILED");
