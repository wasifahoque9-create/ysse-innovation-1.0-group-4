import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_IDS = {
  course: "11111111-1111-4111-8111-111111111101",
  diagnostic: "22222222-2222-4222-8222-222222222201",
  practice: "22222222-2222-4222-8222-222222222202",
  teacherClass: "33333333-3333-4333-8333-333333333301",
};

interface SeedQuestion {
  code: string;
  conceptCode: string;
  stem: string;
  options: { id: string; text: string }[];
  answerKey: string;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
  irtA: number;
  irtB: number;
}

const CONCEPTS = [
  {
    code: "LE-01",
    title: "Algebraic Equality & Unknowns (সমীকরণ ও চলকের ধারণা)",
    description:
      "Identify linear equations in one variable, coefficients, constants, and equality balance.",
    priorityWeight: 1.0,
    prereqs: [] as string[],
  },
  {
    code: "LE-02",
    title: "One-Step Linear Equations (এক ধাপের সরল সমীকরণ)",
    description:
      "Solve equations of the form x + a = b or ax = b using inverse operations.",
    priorityWeight: 1.1,
    prereqs: ["LE-01"],
  },
  {
    code: "LE-03",
    title: "Transposition & Multi-Step Equations (পক্ষান্তর বিধি)",
    description:
      "Solve multi-step equations like ax + b = cx + d by transposing terms across the equals sign.",
    priorityWeight: 1.25,
    prereqs: ["LE-02"],
  },
  {
    code: "LE-04",
    title: "Fractions & Brackets (ভগ্নাংশ ও বন্ধনীযুক্ত সমীকরণ)",
    description:
      "Clear denominators using LCM and expand brackets safely before solving.",
    priorityWeight: 1.3,
    prereqs: ["LE-03"],
  },
  {
    code: "LE-05",
    title: "Word Problems (বাস্তবভিত্তিক কথার অঙ্ক)",
    description:
      "Translate Bangla/English real-world statements into linear equations and verify solutions.",
    priorityWeight: 1.35,
    prereqs: ["LE-03"],
  },
];

const QUESTIONS: SeedQuestion[] = [
  // LE-01 (5 questions)
  {
    code: "Q-LE01-1",
    conceptCode: "LE-01",
    stem: "নিচের কোনটি এক চলকবিশিষ্ট সরল সমীকরণ (linear equation in one variable)?",
    options: [
      { id: "A", text: "2x + 3 = 7" },
      { id: "B", text: "x^2 + 3 = 7" },
      { id: "C", text: "x + y = 5" },
      { id: "D", text: "2x + 3" },
    ],
    answerKey: "A",
    explanation: "2x + 3 = 7 সমীকরণে একটি মাত্র চলক x এবং এর সর্বোচ্চ ঘাত 1।",
    difficulty: "easy",
    irtA: 1.1,
    irtB: -1.0,
  },
  {
    code: "Q-LE01-2",
    conceptCode: "LE-01",
    stem: "5x - 4 = 11 সমীকরণে x-এর সহগ (coefficient) কত?",
    options: [
      { id: "A", text: "-4" },
      { id: "B", text: "5" },
      { id: "C", text: "11" },
      { id: "D", text: "1" },
    ],
    answerKey: "B",
    explanation: "চলক x-এর সাথে গুণ থাকা সংখ্যাটি হলো সহগ, এখানে তা 5।",
    difficulty: "easy",
    irtA: 1.0,
    irtB: -0.9,
  },
  {
    code: "Q-LE01-3",
    conceptCode: "LE-01",
    stem: "কোনটি x = 3 দ্বারা সিদ্ধ (satisfied) হয়?",
    options: [
      { id: "A", text: "2x + 1 = 5" },
      { id: "B", text: "3x - 2 = 7" },
      { id: "C", text: "x + 4 = 6" },
      { id: "D", text: "4x = 8" },
    ],
    answerKey: "B",
    explanation: "3(3) - 2 = 9 - 2 = 7, তাই x = 3 সমীকরণটি সিদ্ধ করে।",
    difficulty: "medium",
    irtA: 1.2,
    irtB: 0.0,
  },
  {
    code: "Q-LE01-4",
    conceptCode: "LE-01",
    stem: "(k - 2)x + 5 = 9 সমীকরণটি x-এর সরল সমীকরণ হবে না যদি k-এর মান হয়:",
    options: [
      { id: "A", text: "0" },
      { id: "B", text: "2" },
      { id: "C", text: "-2" },
      { id: "D", text: "5" },
    ],
    answerKey: "B",
    explanation: "k = 2 হলে x-এর সহগ (2 - 2) = 0 হয়ে যায় এবং চলকটি আর থাকে না।",
    difficulty: "medium",
    irtA: 1.3,
    irtB: 0.3,
  },
  {
    code: "Q-LE01-5",
    conceptCode: "LE-01",
    stem: "কোন সমীকরণটির কোনো সমাধান নেই (no solution)?",
    options: [
      { id: "A", text: "2x + 4 = 2(x + 2)" },
      { id: "B", text: "2x + 3 = 2x + 5" },
      { id: "C", text: "3x = 0" },
      { id: "D", text: "x - 1 = 1 - x" },
    ],
    answerKey: "B",
    explanation: "2x + 3 = 2x + 5 থেকে 3 = 5 পাওয়া যায়, যা অসম্ভব।",
    difficulty: "hard",
    irtA: 1.5,
    irtB: 1.1,
  },

  // LE-02 (5 questions)
  {
    code: "Q-LE02-1",
    conceptCode: "LE-02",
    stem: "x + 7 = 15 হলে x = কত?",
    options: [
      { id: "A", text: "22" },
      { id: "B", text: "8" },
      { id: "C", text: "7" },
      { id: "D", text: "-8" },
    ],
    answerKey: "B",
    explanation: "উভয় পক্ষ থেকে 7 বিয়োগ করলে x = 15 - 7 = 8।",
    difficulty: "easy",
    irtA: 1.0,
    irtB: -1.1,
  },
  {
    code: "Q-LE02-2",
    conceptCode: "LE-02",
    stem: "4x = 28 হলে x-এর মান কত?",
    options: [
      { id: "A", text: "24" },
      { id: "B", text: "112" },
      { id: "C", text: "7" },
      { id: "D", text: "6" },
    ],
    answerKey: "C",
    explanation: "উভয় পক্ষকে 4 দিয়ে ভাগ করলে x = 28 / 4 = 7।",
    difficulty: "easy",
    irtA: 1.0,
    irtB: -1.0,
  },
  {
    code: "Q-LE02-3",
    conceptCode: "LE-02",
    stem: "x - 9 = -4 হলে x = কত?",
    options: [
      { id: "A", text: "-13" },
      { id: "B", text: "-5" },
      { id: "C", text: "5" },
      { id: "D", text: "13" },
    ],
    answerKey: "C",
    explanation: "x = -4 + 9 = 5।",
    difficulty: "medium",
    irtA: 1.2,
    irtB: -0.1,
  },
  {
    code: "Q-LE02-4",
    conceptCode: "LE-02",
    stem: "-3x = 18 হলে x-এর মান কত?",
    options: [
      { id: "A", text: "6" },
      { id: "B", text: "-6" },
      { id: "C", text: "15" },
      { id: "D", text: "21" },
    ],
    answerKey: "B",
    explanation: "উভয় পক্ষকে -3 দিয়ে ভাগ করলে x = 18 / (-3) = -6।",
    difficulty: "medium",
    irtA: 1.25,
    irtB: 0.1,
  },
  {
    code: "Q-LE02-5",
    conceptCode: "LE-02",
    stem: "x / 5 = -3 হলে x + 20 এর মান কত?",
    options: [
      { id: "A", text: "5" },
      { id: "B", text: "-15" },
      { id: "C", text: "35" },
      { id: "D", text: "17" },
    ],
    answerKey: "A",
    explanation: "প্রথমে x = -3 × 5 = -15, এরপর x + 20 = -15 + 20 = 5।",
    difficulty: "hard",
    irtA: 1.4,
    irtB: 0.9,
  },

  // LE-03 (5 questions)
  {
    code: "Q-LE03-1",
    conceptCode: "LE-03",
    stem: "2x + 5 = 13 হলে x = কত?",
    options: [
      { id: "A", text: "9" },
      { id: "B", text: "4" },
      { id: "C", text: "6" },
      { id: "D", text: "8" },
    ],
    answerKey: "B",
    explanation: "2x = 13 - 5 = 8, সুতরাং x = 4।",
    difficulty: "easy",
    irtA: 1.1,
    irtB: -0.7,
  },
  {
    code: "Q-LE03-2",
    conceptCode: "LE-03",
    stem: "3x - 7 = 8 হলে x-এর মান কত?",
    options: [
      { id: "A", text: "1/3" },
      { id: "B", text: "5" },
      { id: "C", text: "3" },
      { id: "D", text: "15" },
    ],
    answerKey: "B",
    explanation: "3x = 8 + 7 = 15, সুতরাং x = 5।",
    difficulty: "easy",
    irtA: 1.1,
    irtB: -0.6,
  },
  {
    code: "Q-LE03-3",
    conceptCode: "LE-03",
    stem: "5x + 2 = 3x + 12 হলে x = কত?",
    options: [
      { id: "A", text: "5" },
      { id: "B", text: "7" },
      { id: "C", text: "1.25" },
      { id: "D", text: "10" },
    ],
    answerKey: "A",
    explanation: "5x - 3x = 12 - 2 => 2x = 10 => x = 5।",
    difficulty: "medium",
    irtA: 1.3,
    irtB: 0.2,
  },
  {
    code: "Q-LE03-4",
    conceptCode: "LE-03",
    stem: "7 - 2x = 3x - 8 হলে x-এর মান কত?",
    options: [
      { id: "A", text: "1" },
      { id: "B", text: "3" },
      { id: "C", text: "-3" },
      { id: "D", text: "15" },
    ],
    answerKey: "B",
    explanation: "7 + 8 = 3x + 2x => 15 = 5x => x = 3।",
    difficulty: "medium",
    irtA: 1.35,
    irtB: 0.4,
  },
  {
    code: "Q-LE03-5",
    conceptCode: "LE-03",
    stem: "4x - 5 = 2x + 7 সমীকরণের মূল x হলে, x^2 - 1 এর মান কত?",
    options: [
      { id: "A", text: "35" },
      { id: "B", text: "36" },
      { id: "C", text: "24" },
      { id: "D", text: "11" },
    ],
    answerKey: "A",
    explanation: "2x = 12 => x = 6, অতএব x^2 - 1 = 36 - 1 = 35।",
    difficulty: "hard",
    irtA: 1.5,
    irtB: 1.0,
  },

  // LE-04 (5 questions)
  {
    code: "Q-LE04-1",
    conceptCode: "LE-04",
    stem: "2(x + 3) = 14 হলে x = কত?",
    options: [
      { id: "A", text: "4" },
      { id: "B", text: "5.5" },
      { id: "C", text: "11" },
      { id: "D", text: "7" },
    ],
    answerKey: "A",
    explanation: "x + 3 = 7 => x = 4।",
    difficulty: "easy",
    irtA: 1.1,
    irtB: -0.5,
  },
  {
    code: "Q-LE04-2",
    conceptCode: "LE-04",
    stem: "x/2 + x/3 = 5 হলে x-এর মান কত?",
    options: [
      { id: "A", text: "6" },
      { id: "B", text: "5" },
      { id: "C", text: "10" },
      { id: "D", text: "3" },
    ],
    answerKey: "A",
    explanation: "ল.সা.গু. 6 দিয়ে গুণ করলে 3x + 2x = 30 => 5x = 30 => x = 6।",
    difficulty: "easy",
    irtA: 1.2,
    irtB: -0.2,
  },
  {
    code: "Q-LE04-3",
    conceptCode: "LE-04",
    stem: "3(x - 2) - 2(x - 1) = 4 হলে x = কত?",
    options: [
      { id: "A", text: "8" },
      { id: "B", text: "0" },
      { id: "C", text: "12" },
      { id: "D", text: "4" },
    ],
    answerKey: "A",
    explanation: "3x - 6 - 2x + 2 = 4 => x - 4 = 4 => x = 8।",
    difficulty: "medium",
    irtA: 1.35,
    irtB: 0.4,
  },
  {
    code: "Q-LE04-4",
    conceptCode: "LE-04",
    stem: "(x + 1)/3 = (x - 1)/2 হলে x-এর মান কত?",
    options: [
      { id: "A", text: "5" },
      { id: "B", text: "1" },
      { id: "C", text: "-5" },
      { id: "D", text: "3" },
    ],
    answerKey: "A",
    explanation: "আড়গুণন করলে 2(x + 1) = 3(x - 1) => 2x + 2 = 3x - 3 => x = 5।",
    difficulty: "medium",
    irtA: 1.4,
    irtB: 0.6,
  },
  {
    code: "Q-LE04-5",
    conceptCode: "LE-04",
    stem: "(2x - 1)/3 - (x + 2)/4 = 1 হলে x = কত?",
    options: [
      { id: "A", text: "4.4" },
      { id: "B", text: "22/5" },
      { id: "C", text: "2" },
      { id: "D", text: "3" },
    ],
    answerKey: "B",
    explanation:
      "12 দিয়ে গুণ করলে 4(2x - 1) - 3(x + 2) = 12 => 8x - 4 - 3x - 6 = 12 => 5x = 22 => x = 22/5।",
    difficulty: "hard",
    irtA: 1.55,
    irtB: 1.2,
  },

  // LE-05 (5 questions)
  {
    code: "Q-LE05-1",
    conceptCode: "LE-05",
    stem: "কোনো সংখ্যার দ্বিগুণের সাথে 5 যোগ করলে 19 হয়। সংখ্যাটি কত?",
    options: [
      { id: "A", text: "12" },
      { id: "B", text: "7" },
      { id: "C", text: "9" },
      { id: "D", text: "14" },
    ],
    answerKey: "B",
    explanation: "ধরি সংখ্যাটি x; 2x + 5 = 19 => 2x = 14 => x = 7।",
    difficulty: "easy",
    irtA: 1.1,
    irtB: -0.6,
  },
  {
    code: "Q-LE05-2",
    conceptCode: "LE-05",
    stem: "দুটি ক্রমিক স্বাভাবিক সংখ্যার যোগফল 25 হলে, ছোট সংখ্যাটি কত?",
    options: [
      { id: "A", text: "12" },
      { id: "B", text: "13" },
      { id: "C", text: "11" },
      { id: "D", text: "14" },
    ],
    answerKey: "A",
    explanation: "x + (x + 1) = 25 => 2x = 24 => x = 12।",
    difficulty: "easy",
    irtA: 1.15,
    irtB: -0.4,
  },
  {
    code: "Q-LE05-3",
    conceptCode: "LE-05",
    stem: "একটি আয়তক্ষেত্রের দৈর্ঘ্য প্রস্থের চেয়ে 4 মিটার বেশি এবং পরিসীমা 36 মিটার। প্রস্থ কত মিটার?",
    options: [
      { id: "A", text: "7" },
      { id: "B", text: "11" },
      { id: "C", text: "8" },
      { id: "D", text: "16" },
    ],
    answerKey: "A",
    explanation: "2(x + x + 4) = 36 => 2x + 4 = 18 => 2x = 14 => x = 7।",
    difficulty: "medium",
    irtA: 1.35,
    irtB: 0.3,
  },
  {
    code: "Q-LE05-4",
    conceptCode: "LE-05",
    stem: "পিতার বর্তমান বয়স পুত্রের বয়সের 4 গুণ। 5 বছর পর তাদের বয়সের সমষ্টি 55 বছর হলে, পুত্রের বর্তমান বয়স কত?",
    options: [
      { id: "A", text: "9" },
      { id: "B", text: "11" },
      { id: "C", text: "10" },
      { id: "D", text: "12" },
    ],
    answerKey: "A",
    explanation: "(4x + 5) + (x + 5) = 55 => 5x + 10 = 55 => 5x = 45 => x = 9।",
    difficulty: "medium",
    irtA: 1.4,
    irtB: 0.5,
  },
  {
    code: "Q-LE05-5",
    conceptCode: "LE-05",
    stem: "একটি ভগ্নাংশের লব হরের চেয়ে 3 কম। লব ও হর উভয়ের সাথে 2 যোগ করলে ভগ্নাংশটি 2/3 হয়। মূল ভগ্নাংশটি কত?",
    options: [
      { id: "A", text: "4/7" },
      { id: "B", text: "3/6" },
      { id: "C", text: "5/8" },
      { id: "D", text: "2/5" },
    ],
    answerKey: "A",
    explanation:
      "হরের মান x ধরলে (x - 3 + 2)/(x + 2) = 2/3 => 3(x - 1) = 2(x + 2) => x = 7, তাই ভগ্নাংশটি 4/7।",
    difficulty: "hard",
    irtA: 1.6,
    irtB: 1.25,
  },
];

const RESOURCES = [
  {
    conceptCode: "LE-01",
    title: "সরল সমীকরণ ও চলকের মূল ধারণা (Quick Guide)",
    type: "article" as const,
    bodyOrUrl:
      "একটি সমীকরণে '=' চিহ্নের বাম ও ডান পক্ষ সমান থাকে। এক চলকের সরল সমীকরণে চলকের সর্বোচ্চ ঘাত ১ হয় (যেমন: ax + b = c, যেখানে a ≠ 0)।",
  },
  {
    conceptCode: "LE-01",
    title: "Worked Example: সমীকরণ যাচাই করা",
    type: "worked_example" as const,
    bodyOrUrl:
      "উদাহরণ: 3x - 2 = 7 এ x = 3 বসালে 3(3) - 2 = 7 হয়। যেহেতু বাম পক্ষ = ডান পক্ষ, তাই x = 3 হলো মূল (root)।",
  },
  {
    conceptCode: "LE-02",
    title: "এক ধাপের সমীকরণ সমাধানের বিপরীত নিয়ম",
    type: "article" as const,
    bodyOrUrl:
      "যোগের বিপরীত বিয়োগ এবং গুণের বিপরীত ভাগ। সমতা বজায় রাখতে সমীকরণের উভয় পক্ষে একই কাজ করতে হয়।",
  },
  {
    conceptCode: "LE-02",
    title: "Worked Example: ঋণাত্মক সহগ নিয়ে সাবধানতা",
    type: "worked_example" as const,
    bodyOrUrl:
      "-3x = 18 সমাধান করতে উভয় পক্ষকে -3 দিয়ে ভাগ করুন: x = 18 / (-3) = -6।",
  },
  {
    conceptCode: "LE-03",
    title: "পক্ষান্তর বিধি (Transposition Rule)",
    type: "article" as const,
    bodyOrUrl:
      "একটি পদ সমানের এক পাশ থেকে অন্য পাশে নিলে তার চিহ্ন বদলায় (+ থেকে -, - থেকে +)। সব চলক এক পাশে এবং ধ্রুবক অন্য পাশে আনুন।",
  },
  {
    conceptCode: "LE-03",
    title: "Worked Example: 5x + 2 = 3x + 12",
    type: "worked_example" as const,
    bodyOrUrl:
      "ধাপ ১: 5x - 3x = 12 - 2। ধাপ ২: 2x = 10। ধাপ ৩: x = 5।",
  },
  {
    conceptCode: "LE-04",
    title: "ভগ্নাংশ ও বন্ধনীযুক্ত সমীকরণ সমাধানের কৌশল",
    type: "article" as const,
    bodyOrUrl:
      "প্রথমে বন্ধনীর বাইরের চিহ্ন ও সংখ্যা দিয়ে ভেতরের প্রতিটি পদ গুণ করুন। ভগ্নাংশ থাকলে হরগুলোর ল.সা.গু. (LCM) দিয়ে উভয় পক্ষকে গুণ করুন।",
  },
  {
    conceptCode: "LE-04",
    title: "Worked Example: আড়গুণন (Cross-Multiplication)",
    type: "worked_example" as const,
    bodyOrUrl:
      "(x + 1)/3 = (x - 1)/2 => 2(x + 1) = 3(x - 1) => 2x + 2 = 3x - 3 => x = 5।",
  },
  {
    conceptCode: "LE-05",
    title: "কথার অঙ্ক থেকে সমীকরণ গঠনের ৪ ধাপ",
    type: "article" as const,
    bodyOrUrl:
      "১. অজানা রাশিকে x ধরুন। ২. শর্ত অনুযায়ী সমীকরণ তৈরি করুন। ৩. সমাধান করে x বের করুন। ৪. উত্তরটি প্রশ্নের শর্তের সাথে মিলিয়ে যাচাই করুন।",
  },
  {
    conceptCode: "LE-05",
    title: "Worked Example: বয়স ও ক্রমিক সংখ্যার সমস্যা",
    type: "worked_example" as const,
    bodyOrUrl:
      "দুটি ক্রমিক সংখ্যার সমষ্টি 25 হলে সংখ্যা দুটি x ও x + 1। তাই x + (x + 1) = 25 => 2x = 24 => x = 12।",
  },
];

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 10);

  const student = await prisma.user.upsert({
    where: { email: "student@learnx.local" },
    update: { name: "Demo Student", role: "student" },
    create: {
      name: "Demo Student",
      email: "student@learnx.local",
      passwordHash,
      role: "student",
    },
  });

  const teacher = await prisma.user.upsert({
    where: { email: "teacher@learnx.local" },
    update: { name: "Demo Teacher", role: "teacher" },
    create: {
      name: "Demo Teacher",
      email: "teacher@learnx.local",
      passwordHash,
      role: "teacher",
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@learnx.local" },
    update: { name: "Demo Admin", role: "admin" },
    create: {
      name: "Demo Admin",
      email: "admin@learnx.local",
      passwordHash,
      role: "admin",
    },
  });

  const course = await prisma.course.upsert({
    where: { id: DEMO_IDS.course },
    update: {
      title: "Linear Equations in One Variable (এক চলকবিশিষ্ট সরল সমীকরণ)",
      active: true,
    },
    create: {
      id: DEMO_IDS.course,
      curriculum: "NCTB",
      classLevel: "SSC (Class 9-10)",
      subject: "Mathematics",
      board: "General",
      language: "bn-en",
      title: "Linear Equations in One Variable (এক চলকবিশিষ্ট সরল সমীকরণ)",
      active: true,
    },
  });

  const conceptMap = new Map<string, string>();
  for (const c of CONCEPTS) {
    const concept = await prisma.concept.upsert({
      where: { courseId_code: { courseId: course.id, code: c.code } },
      update: {
        title: c.title,
        description: c.description,
        priorityWeight: c.priorityWeight,
        active: true,
      },
      create: {
        courseId: course.id,
        code: c.code,
        title: c.title,
        description: c.description,
        priorityWeight: c.priorityWeight,
        active: true,
      },
    });
    conceptMap.set(c.code, concept.id);
  }

  for (const c of CONCEPTS) {
    const conceptId = conceptMap.get(c.code)!;
    for (const prereqCode of c.prereqs) {
      const prereqId = conceptMap.get(prereqCode)!;
      await prisma.conceptPrerequisite.upsert({
        where: {
          conceptId_prerequisiteConceptId: {
            conceptId,
            prerequisiteConceptId: prereqId,
          },
        },
        update: {},
        create: {
          conceptId,
          prerequisiteConceptId: prereqId,
        },
      });
    }
  }

  // Idempotent reset of demo questions/resources for this course on clean seed
  const existingQuestions = await prisma.question.count({
    where: { courseId: course.id },
  });

  if (existingQuestions === 0) {
    for (const q of QUESTIONS) {
      const conceptId = conceptMap.get(q.conceptCode)!;
      const createdQ = await prisma.question.create({
        data: {
          courseId: course.id,
          stem: q.stem,
          options: q.options,
          answerKey: q.answerKey,
          explanation: q.explanation,
          difficulty: q.difficulty,
          status: "active",
          irtA: q.irtA,
          irtB: q.irtB,
          parameterSource: "prototype_default",
        },
      });

      await prisma.questionConcept.create({
        data: {
          questionId: createdQ.id,
          conceptId,
          weight: 1.0,
        },
      });
    }
  }

  const existingResources = await prisma.learningResource.count();
  if (existingResources === 0) {
    for (const r of RESOURCES) {
      const conceptId = conceptMap.get(r.conceptCode)!;
      const resource = await prisma.learningResource.create({
        data: {
          title: r.title,
          type: r.type,
          bodyOrUrl: r.bodyOrUrl,
          language: "bn-en",
          reviewedBy: teacher.id,
          status: "reviewed",
        },
      });

      await prisma.resourceConcept.create({
        data: {
          resourceId: resource.id,
          conceptId,
        },
      });
    }
  }

  await prisma.assessment.upsert({
    where: { id: DEMO_IDS.diagnostic },
    update: { maxItems: 6, active: true },
    create: {
      id: DEMO_IDS.diagnostic,
      courseId: course.id,
      title: "Unit Diagnostic — Linear Equations",
      type: "diagnostic",
      maxItems: 6,
      active: true,
    },
  });

  await prisma.assessment.upsert({
    where: { id: DEMO_IDS.practice },
    update: { maxItems: 10, active: true },
    create: {
      id: DEMO_IDS.practice,
      courseId: course.id,
      title: "Adaptive Practice — Linear Equations",
      type: "practice",
      maxItems: 10,
      active: true,
    },
  });

  const teacherClass = await prisma.teacherClass.upsert({
    where: { id: DEMO_IDS.teacherClass },
    update: { name: "SSC Math — Section A", teacherId: teacher.id },
    create: {
      id: DEMO_IDS.teacherClass,
      name: "SSC Math — Section A",
      teacherId: teacher.id,
      courseId: course.id,
    },
  });

  await prisma.classEnrollment.upsert({
    where: {
      classId_studentId: {
        classId: teacherClass.id,
        studentId: student.id,
      },
    },
    update: {},
    create: {
      classId: teacherClass.id,
      studentId: student.id,
    },
  });

  console.log("Seed completed successfully:");
  console.log("  Student: student@learnx.local / Password123!");
  console.log("  Teacher: teacher@learnx.local / Password123!");
  console.log("  Admin:   admin@learnx.local / Password123!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
