import dotenv from "dotenv";
dotenv.config();

import bcrypt from "bcryptjs";
import { PrismaClient, type Difficulty, type ResourceType, type Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const API_BASE = "http://localhost:5000";
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || "LearnX@Demo2026!";

interface DemoUserSpec {
  key: string;
  name: string;
  email: string;
  role: Role;
}

const DEMO_USERS: DemoUserSpec[] = [
  { key: "admin", name: "Demo Admin", email: "admin.demo@learnx.test", role: "ADMIN" },
  { key: "teacher1", name: "Dr. Ayesha Rahman (Demo)", email: "teacher1.demo@learnx.test", role: "TEACHER" },
  { key: "teacher2", name: "Prof. Tariq Hasan (Demo)", email: "teacher2.demo@learnx.test", role: "TEACHER" },
  { key: "student1", name: "Nadia Coldstart (Demo)", email: "student1.demo@learnx.test", role: "STUDENT" },
  { key: "student2", name: "Rafiq Beginner (Demo)", email: "student2.demo@learnx.test", role: "STUDENT" },
  { key: "student3", name: "Sadia Intermediate (Demo)", email: "student3.demo@learnx.test", role: "STUDENT" },
  { key: "student4", name: "Kamal Strong (Demo)", email: "student4.demo@learnx.test", role: "STUDENT" },
  { key: "student5", name: "Farhana Mixed (Demo)", email: "student5.demo@learnx.test", role: "STUDENT" },
];

interface ConceptSpec {
  code: string;
  title: string;
  description: string;
  objective: string;
  orderIndex: number;
  prereqCodes: string[];
}

interface QuestionSpec {
  difficulty: Difficulty;
  stem: string;
  options: { id: string; text: string }[];
  answerKey: string;
  explanation: string;
  conceptCodes: string[];
}

interface ResourceSpec {
  title: string;
  description: string;
  resourceType: ResourceType;
  contentOrUrl: string;
  conceptCodes: string[];
}

interface CourseSpec {
  title: string;
  description: string;
  classLevel: string;
  subject: string;
  ownerKey: "teacher1" | "teacher2";
  concepts: ConceptSpec[];
  questions: QuestionSpec[];
  resources: ResourceSpec[];
  assessments: { title: string; description: string; type: "DIAGNOSTIC" | "PRACTICE"; maxItems: number }[];
}

const DEMO_COURSES: CourseSpec[] = [
  {
    title: "Introduction to Programming with Python (Demo)",
    description: "Core Python programming foundations including variables, control flow, functions, collections, and error handling.",
    classLevel: "Undergraduate",
    subject: "Computer Science",
    ownerKey: "teacher1",
    concepts: [
      { code: "PY-VAR-01", title: "Variables and Data Types", description: "Storing values in variables and using int, float, str, and bool.", objective: "Declare and inspect basic Python data types.", orderIndex: 1, prereqCodes: [] },
      { code: "PY-OP-02", title: "Operators and Expressions", description: "Arithmetic, comparison, and logical operators.", objective: "Evaluate compound expressions accurately.", orderIndex: 2, prereqCodes: ["PY-VAR-01"] },
      { code: "PY-CTL-03", title: "Conditional Statements", description: "Branching logic using if, elif, and else.", objective: "Write mutually exclusive decision branches.", orderIndex: 3, prereqCodes: ["PY-OP-02"] },
      { code: "PY-LOOP-04", title: "Loops and Iteration", description: "Repeating work with for and while loops.", objective: "Iterate safely over ranges and collections.", orderIndex: 4, prereqCodes: ["PY-CTL-03"] },
      { code: "PY-LIST-05", title: "Lists and Tuples", description: "Ordered sequence collections and indexing/slicing.", objective: "Manipulate lists and understand tuple immutability.", orderIndex: 5, prereqCodes: ["PY-LOOP-04"] },
      { code: "PY-FUNC-06", title: "Functions and Scope", description: "Reusable code blocks, parameters, return values, and local scope.", objective: "Decompose logic into clean Python functions.", orderIndex: 6, prereqCodes: ["PY-LOOP-04"] },
      { code: "PY-DICT-07", title: "Dictionaries and Sets", description: "Key-value mappings and unique membership collections.", objective: "Choose hash-based collections for fast lookups.", orderIndex: 7, prereqCodes: ["PY-LIST-05"] },
    ],
    questions: [
      { difficulty: "EASY", stem: "What is the type of `3.14` in Python?", options: [{ id: "A", text: "int" }, { id: "B", text: "float" }, { id: "C", text: "str" }, { id: "D", text: "bool" }], answerKey: "B", explanation: "Decimal numeric literals default to float in Python.", conceptCodes: ["PY-VAR-01"] },
      { difficulty: "EASY", stem: "What does `7 // 2` evaluate to in Python 3?", options: [{ id: "A", text: "3.5" }, { id: "B", text: "3" }, { id: "C", text: "4" }, { id: "D", text: "1" }], answerKey: "B", explanation: "`//` performs floor (integer) division.", conceptCodes: ["PY-OP-02"] },
      { difficulty: "EASY", stem: "Which keyword starts a secondary condition after `if`?", options: [{ id: "A", text: "elseif" }, { id: "B", text: "else if" }, { id: "C", text: "elif" }, { id: "D", text: "when" }], answerKey: "C", explanation: "Python uses `elif` for chained conditional branches.", conceptCodes: ["PY-CTL-03"] },
      { difficulty: "MEDIUM", stem: "How many times does `for i in range(2, 10, 2):` iterate?", options: [{ id: "A", text: "3" }, { id: "B", text: "4" }, { id: "C", text: "5" }, { id: "D", text: "8" }], answerKey: "B", explanation: "It generates 2, 4, 6, 8 — four values.", conceptCodes: ["PY-LOOP-04"] },
      { difficulty: "MEDIUM", stem: "Which collection type is immutable in Python?", options: [{ id: "A", text: "list" }, { id: "B", text: "dict" }, { id: "C", text: "set" }, { id: "D", text: "tuple" }], answerKey: "D", explanation: "Tuples cannot be modified in place after creation.", conceptCodes: ["PY-LIST-05"] },
      { difficulty: "MEDIUM", stem: "What does a Python function return if it has no `return` statement?", options: [{ id: "A", text: "0" }, { id: "B", text: "False" }, { id: "C", text: "None" }, { id: "D", text: "empty string" }], answerKey: "C", explanation: "Functions implicitly return `None`.", conceptCodes: ["PY-FUNC-06"] },
      { difficulty: "HARD", stem: "What is the average-case lookup complexity of `key in my_dict`?", options: [{ id: "A", text: "O(1)" }, { id: "B", text: "O(log n)" }, { id: "C", text: "O(n)" }, { id: "D", text: "O(n log n)" }], answerKey: "A", explanation: "Python dictionaries are implemented as hash tables with O(1) average lookup.", conceptCodes: ["PY-DICT-07"] },
      { difficulty: "HARD", stem: "What does `[x * x for x in range(4) if x % 2 == 1]` produce?", options: [{ id: "A", text: "[1, 9]" }, { id: "B", text: "[0, 4]" }, { id: "C", text: "[1, 4, 9]" }, { id: "D", text: "[0, 1, 4, 9]" }], answerKey: "A", explanation: "Odd numbers in 0..3 are 1 and 3; their squares are 1 and 9.", conceptCodes: ["PY-LIST-05", "PY-LOOP-04"] },
      { difficulty: "EASY", stem: "Which operator checks logical AND in Python?", options: [{ id: "A", text: "&&" }, { id: "B", text: "and" }, { id: "C", text: "&" }, { id: "D", text: "AND" }], answerKey: "B", explanation: "Python uses the lowercase keyword `and`.", conceptCodes: ["PY-OP-02"] },
      { difficulty: "HARD", stem: "Which statement safely retrieves a dictionary value with a default when the key is absent?", options: [{ id: "A", text: "d[k]" }, { id: "B", text: "d.find(k)" }, { id: "C", text: "d.get(k, 0)" }, { id: "D", text: "d.fetch(k)" }], answerKey: "C", explanation: "`dict.get(key, default)` avoids raising KeyError.", conceptCodes: ["PY-DICT-07"] },
    ],
    resources: [
      { title: "Official Python Tutorial — Data Structures", description: "Official Python 3 guide covering lists, tuples, sets, and dictionaries.", resourceType: "ARTICLE", contentOrUrl: "https://docs.python.org/3/tutorial/datastructures.html", conceptCodes: ["PY-LIST-05", "PY-DICT-07"] },
      { title: "Official Python Tutorial — Control Flow", description: "Guide to if/elif/else, for loops, range(), and defining functions.", resourceType: "ARTICLE", contentOrUrl: "https://docs.python.org/3/tutorial/controlflow.html", conceptCodes: ["PY-CTL-03", "PY-LOOP-04", "PY-FUNC-06"] },
      { title: "MIT OCW 6.0001 — Introduction to CS and Programming in Python", description: "Open courseware lectures and problem sets for Python beginners.", resourceType: "VIDEO_LINK", contentOrUrl: "https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/", conceptCodes: ["PY-VAR-01", "PY-OP-02"] },
    ],
    assessments: [
      { title: "Python Foundations Diagnostic", description: "Initial diagnostic covering variables, operators, control flow, and loops.", type: "DIAGNOSTIC", maxItems: 5 },
      { title: "Python Collections & Functions Practice", description: "Adaptive practice covering lists, tuples, functions, and dictionaries.", type: "PRACTICE", maxItems: 5 },
    ],
  },
  {
    title: "Data Structures and Algorithms Core (Demo)",
    description: "Fundamental algorithmic complexity, linear structures, recursion, sorting, trees, and graphs.",
    classLevel: "Undergraduate",
    subject: "Computer Science",
    ownerKey: "teacher1",
    concepts: [
      { code: "DSA-BIGO-01", title: "Time and Space Complexity", description: "Asymptotic Big-O analysis of algorithms.", objective: "Compare algorithm efficiency using Big-O notation.", orderIndex: 1, prereqCodes: [] },
      { code: "DSA-ARR-02", title: "Arrays and Dynamic Arrays", description: "Contiguous memory indexing and amortized resizing.", objective: "Analyze array access, insert, and delete costs.", orderIndex: 2, prereqCodes: ["DSA-BIGO-01"] },
      { code: "DSA-LL-03", title: "Linked Lists", description: "Singly and doubly linked nodes with pointer updates.", objective: "Compare linked lists with arrays.", orderIndex: 3, prereqCodes: ["DSA-ARR-02"] },
      { code: "DSA-STK-04", title: "Stacks and Queues", description: "LIFO and FIFO abstract data types.", objective: "Select stack vs queue for parsing and BFS.", orderIndex: 4, prereqCodes: ["DSA-LL-03"] },
      { code: "DSA-REC-05", title: "Recursion and Divide-and-Conquer", description: "Base cases, recursive calls, and call-stack depth.", objective: "Trace recursive algorithms accurately.", orderIndex: 5, prereqCodes: ["DSA-STK-04"] },
      { code: "DSA-SORT-06", title: "Sorting and Binary Search", description: "Merge sort, quicksort, and O(log n) search.", objective: "Choose appropriate sorting and search techniques.", orderIndex: 6, prereqCodes: ["DSA-REC-05"] },
      { code: "DSA-TREE-07", title: "Binary Search Trees", description: "Hierarchical ordering and tree traversals.", objective: "Perform inorder, preorder, and postorder traversals.", orderIndex: 7, prereqCodes: ["DSA-REC-05"] },
    ],
    questions: [
      { difficulty: "EASY", stem: "What is the time complexity of accessing an array element by index?", options: [{ id: "A", text: "O(1)" }, { id: "B", text: "O(log n)" }, { id: "C", text: "O(n)" }, { id: "D", text: "O(n^2)" }], answerKey: "A", explanation: "Direct index offset calculation runs in constant time.", conceptCodes: ["DSA-ARR-02"] },
      { difficulty: "EASY", stem: "Which principle describes a stack?", options: [{ id: "A", text: "FIFO" }, { id: "B", text: "LIFO" }, { id: "C", text: "Random Access" }, { id: "D", text: "Sorted Order" }], answerKey: "B", explanation: "Stacks remove the most recently pushed element first (Last-In First-Out).", conceptCodes: ["DSA-STK-04"] },
      { difficulty: "EASY", stem: "Which notation describes an algorithm's asymptotic upper bound?", options: [{ id: "A", text: "Big-O" }, { id: "B", text: "Big-Omega" }, { id: "C", text: "Little-o" }, { id: "D", text: "Variance" }], answerKey: "A", explanation: "Big-O notation expresses worst-case/upper-bound growth rate.", conceptCodes: ["DSA-BIGO-01"] },
      { difficulty: "MEDIUM", stem: "What is the time complexity of inserting at the head of a singly linked list?", options: [{ id: "A", text: "O(1)" }, { id: "B", text: "O(log n)" }, { id: "C", text: "O(n)" }, { id: "D", text: "O(n log n)" }], answerKey: "A", explanation: "Updating the head pointer requires constant time.", conceptCodes: ["DSA-LL-03"] },
      { difficulty: "MEDIUM", stem: "What must every terminating recursive function contain?", options: [{ id: "A", text: "A for loop" }, { id: "B", text: "A base case" }, { id: "C", text: "A global variable" }, { id: "D", text: "A hash table" }], answerKey: "B", explanation: "Without a base case, recursion overflows the call stack.", conceptCodes: ["DSA-REC-05"] },
      { difficulty: "MEDIUM", stem: "What is the worst-case time complexity of binary search on a sorted array?", options: [{ id: "A", text: "O(1)" }, { id: "B", text: "O(log n)" }, { id: "C", text: "O(n)" }, { id: "D", text: "O(n log n)" }], answerKey: "B", explanation: "Each step halves the remaining search space.", conceptCodes: ["DSA-SORT-06"] },
      { difficulty: "HARD", stem: "Which traversal of a Binary Search Tree yields keys in sorted ascending order?", options: [{ id: "A", text: "Preorder" }, { id: "B", text: "Inorder" }, { id: "C", text: "Postorder" }, { id: "D", text: "Level-order" }], answerKey: "B", explanation: "Inorder visits left subtree, node, then right subtree.", conceptCodes: ["DSA-TREE-07"] },
      { difficulty: "HARD", stem: "What is the worst-case time complexity of Merge Sort?", options: [{ id: "A", text: "O(n)" }, { id: "B", text: "O(n log n)" }, { id: "C", text: "O(n^2)" }, { id: "D", text: "O(log n)" }], answerKey: "B", explanation: "Merge sort consistently splits in half and merges in linear time.", conceptCodes: ["DSA-SORT-06"] },
    ],
    resources: [
      { title: "MIT OCW 6.006 — Introduction to Algorithms", description: "Core MIT lectures covering asymptotic analysis, sorting, hashing, and trees.", resourceType: "VIDEO_LINK", contentOrUrl: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/", conceptCodes: ["DSA-BIGO-01", "DSA-SORT-06"] },
      { title: "MDN Web Docs — JavaScript Data Structures & Arrays", description: "Clear overview of arrays, indexed collections, and memory concepts.", resourceType: "ARTICLE", contentOrUrl: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Indexed_collections", conceptCodes: ["DSA-ARR-02", "DSA-LL-03"] },
      { title: "Visualgo — Visualising Data Structures and Algorithms", description: "Interactive visualizations for stacks, queues, recursion, sorting, and BSTs.", resourceType: "EXERCISE_SHEET", contentOrUrl: "https://visualgo.net/en", conceptCodes: ["DSA-STK-04", "DSA-TREE-07"] },
    ],
    assessments: [
      { title: "DSA Foundations Diagnostic", description: "Assess understanding of Big-O, arrays, linked lists, and stacks.", type: "DIAGNOSTIC", maxItems: 5 },
      { title: "Sorting & Trees Practice", description: "Practice recursion, merge sort, binary search, and BST traversal.", type: "PRACTICE", maxItems: 4 },
    ],
  },
  {
    title: "Discrete Mathematics for CS (Demo)",
    description: "Logic, proofs, sets, relations, combinatorics, and graph theory essential for computer science.",
    classLevel: "Undergraduate",
    subject: "Mathematics",
    ownerKey: "teacher2",
    concepts: [
      { code: "DM-LOG-01", title: "Propositional Logic", description: "Truth tables, logical connectives, and tautologies.", objective: "Simplify propositional formulas.", orderIndex: 1, prereqCodes: [] },
      { code: "DM-PRED-02", title: "Predicates and Quantifiers", description: "Universal and existential quantifiers.", objective: "Translate English statements to predicate logic.", orderIndex: 2, prereqCodes: ["DM-LOG-01"] },
      { code: "DM-SET-03", title: "Set Theory", description: "Union, intersection, power sets, and Cartesian products.", objective: "Perform set operations and prove identities.", orderIndex: 3, prereqCodes: ["DM-LOG-01"] },
      { code: "DM-FUNC-04", title: "Functions and Relations", description: "Injective, surjective, bijective functions, and equivalence relations.", objective: "Classify mappings between sets.", orderIndex: 4, prereqCodes: ["DM-SET-03"] },
      { code: "DM-IND-05", title: "Mathematical Induction", description: "Base step and inductive hypothesis proofs.", objective: "Prove recurrence and summation formulas.", orderIndex: 5, prereqCodes: ["DM-PRED-02"] },
      { code: "DM-COMB-06", title: "Combinatorics and Counting", description: "Permutations, combinations, and pigeonhole principle.", objective: "Count discrete arrangements accurately.", orderIndex: 6, prereqCodes: ["DM-SET-03"] },
      { code: "DM-GRPH-07", title: "Graph Theory Basics", description: "Vertices, edges, degree, trees, and directed acyclic graphs.", objective: "Apply the handshaking lemma and DAG properties.", orderIndex: 7, prereqCodes: ["DM-FUNC-04"] },
    ],
    questions: [
      { difficulty: "EASY", stem: "When is the implication `P -> Q` false?", options: [{ id: "A", text: "P true, Q true" }, { id: "B", text: "P true, Q false" }, { id: "C", text: "P false, Q true" }, { id: "D", text: "P false, Q false" }], answerKey: "B", explanation: "An implication is only false when the premise is true and the conclusion is false.", conceptCodes: ["DM-LOG-01"] },
      { difficulty: "EASY", stem: "How many subsets does a set with 3 elements have?", options: [{ id: "A", text: "3" }, { id: "B", text: "6" }, { id: "C", text: "8" }, { id: "D", text: "9" }], answerKey: "C", explanation: "The power set of an n-element set has `2^n = 2^3 = 8` subsets.", conceptCodes: ["DM-SET-03"] },
      { difficulty: "MEDIUM", stem: "What is the negation of `∀x P(x)`?", options: [{ id: "A", text: "∀x ¬P(x)" }, { id: "B", text: "∃x ¬P(x)" }, { id: "C", text: "∃x P(x)" }, { id: "D", text: "¬∃x P(x)" }], answerKey: "B", explanation: "By De Morgan's law for quantifiers, `¬∀x P(x) ≡ ∃x ¬P(x)`.", conceptCodes: ["DM-PRED-02"] },
      { difficulty: "MEDIUM", stem: "A function that is both injective and surjective is called:", options: [{ id: "A", text: "Constant" }, { id: "B", text: "Bijective" }, { id: "C", text: "Reflexive" }, { id: "D", text: "Symmetric" }], answerKey: "B", explanation: "A bijection is a one-to-one and onto mapping.", conceptCodes: ["DM-FUNC-04"] },
      { difficulty: "MEDIUM", stem: "How many ways can you choose 2 items from 5 distinct items (order irrelevant)?", options: [{ id: "A", text: "10" }, { id: "B", text: "20" }, { id: "C", text: "25" }, { id: "D", text: "120" }], answerKey: "A", explanation: "C(5, 2) = 5! / (2! * 3!) = 10.", conceptCodes: ["DM-COMB-06"] },
      { difficulty: "HARD", stem: "In any undirected graph, the sum of all vertex degrees equals:", options: [{ id: "A", text: "|E|" }, { id: "B", text: "2|E|" }, { id: "C", text: "|V| - 1" }, { id: "D", text: "|V|^2" }], answerKey: "B", explanation: "By the handshaking lemma, each edge contributes 2 to the total degree sum.", conceptCodes: ["DM-GRPH-07"] },
      { difficulty: "HARD", stem: "Which two steps complete a standard proof by mathematical induction?", options: [{ id: "A", text: "Base case and inductive step" }, { id: "B", text: "Guess and check" }, { id: "C", text: "Negation and union" }, { id: "D", text: "Contradiction only" }], answerKey: "A", explanation: "Induction establishes P(n0) and proves P(k) => P(k+1).", conceptCodes: ["DM-IND-05"] },
    ],
    resources: [
      { title: "MIT OCW 6.042J — Mathematics for Computer Science", description: "Open textbook and lecture series on proofs, logic, counting, and graphs.", resourceType: "WORKED_EXAMPLE", contentOrUrl: "https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/", conceptCodes: ["DM-LOG-01", "DM-IND-05", "DM-GRPH-07"] },
      { title: "Open Logic Project — Sets, Logic, Computation", description: "Free open educational textbook covering sets, relations, and logic.", resourceType: "ARTICLE", contentOrUrl: "https://builds.openlogicproject.org/", conceptCodes: ["DM-PRED-02", "DM-SET-03", "DM-FUNC-04"] },
      { title: "Khan Academy — Counting, Permutations, and Combinations", description: "Structured practice problems on combinatorics.", resourceType: "EXERCISE_SHEET", contentOrUrl: "https://www.khanacademy.org/math/statistics-probability/counting-permutations-and-combinations", conceptCodes: ["DM-COMB-06"] },
    ],
    assessments: [
      { title: "Logic & Sets Diagnostic", description: "Core check on propositional logic, quantifiers, and set theory.", type: "DIAGNOSTIC", maxItems: 5 },
      { title: "Induction, Counting & Graphs Practice", description: "Intermediate discrete math practice set.", type: "PRACTICE", maxItems: 4 },
    ],
  },
];

async function ensureDemoUser(spec: DemoUserSpec): Promise<{ id: string; token: string }> {
  let user = await prisma.user.findUnique({ where: { email: spec.email } });
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  if (!user) {
    // Try Better Auth signup so frontend Better Auth login also works cleanly
    try {
      const res = await fetch(`${API_BASE}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: spec.name,
          email: spec.email,
          password: DEMO_PASSWORD,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.log(`Better Auth signup fallback for ${spec.email}: ${res.status} ${text.slice(0, 120)}`);
      }
    } catch (err) {
      console.log(`Better Auth signup skipped for ${spec.email}:`, (err as Error).message);
    }

    user = await prisma.user.findUnique({ where: { email: spec.email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          name: spec.name,
          email: spec.email,
          passwordHash,
          role: spec.role,
          isActive: true,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, role: spec.role, isActive: true },
      });
    }
  } else {
    // Only ensure passwordHash & role are intact for dedicated @learnx.test demo accounts
    if (!user.passwordHash || user.role !== spec.role) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(user.passwordHash ? {} : { passwordHash }),
          ...(user.role !== spec.role ? { role: spec.role } : {}),
        },
      });
    }
  }

  // Verify real API login via /api/v1/auth/login
  const loginRes = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: spec.email, password: DEMO_PASSWORD }),
  });
  const loginJson = (await loginRes.json()) as { success?: boolean; data?: { token?: string } };
  if (!loginRes.ok || !loginJson?.data?.token) {
    throw new Error(`Login verification failed for ${spec.email}: HTTP ${loginRes.status}`);
  }
  return { id: user.id, token: loginJson.data.token };
}

async function completeAssessmentViaApi(
  token: string,
  assessmentId: string,
  answerMode: "ALL_CORRECT" | "BEGINNER" | "INTERMEDIATE" | "MIXED",
): Promise<{ attempted: number; correct: number }> {
  // Check if student already completed or started a session for this assessment (idempotent!)
  const createRes = await fetch(`${API_BASE}/api/v1/assessments/${assessmentId}/sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (createRes.status === 409) {
    return { attempted: 0, correct: 0 };
  }
  if (!createRes.ok) {
    throw new Error(`Session create failed (${createRes.status}): ${await createRes.text()}`);
  }
  const createJson = (await createRes.json()) as { data: { session: { id: string; maxItems: number } } };
  const sessionId = createJson.data.session.id;
  const maxItems = createJson.data.session.maxItems;

  // Lookup real answer keys ONLY inside seed runner to simulate realistic student choices
  let attempted = 0;
  let correct = 0;

  for (let step = 0; step < maxItems; step++) {
    const nextRes = await fetch(`${API_BASE}/api/v1/sessions/${sessionId}/next-question`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!nextRes.ok) break;
    const nextJson = (await nextRes.json()) as {
      data: { question: { id: string; options: { id: string; text: string }[] } };
    };
    const q = nextJson.data.question;
    const dbQ = await prisma.question.findUnique({ where: { id: q.id }, select: { answerKey: true } });
    if (!dbQ) break;

    const shouldBeCorrect =
      answerMode === "ALL_CORRECT"
        ? true
        : answerMode === "BEGINNER"
          ? step === 0
          : answerMode === "INTERMEDIATE"
            ? step % 3 !== 2
            : step % 2 === 0;

    const wrongOpt = q.options.find((o) => o.id !== dbQ.answerKey)?.id ?? q.options[0]?.id ?? "A";
    const chosen = shouldBeCorrect ? dbQ.answerKey : wrongOpt;

    const ansRes = await fetch(`${API_BASE}/api/v1/sessions/${sessionId}/answers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        questionId: q.id,
        selectedOption: chosen,
        responseTimeMs: 4500 + step * 1200,
      }),
    });
    if (!ansRes.ok) {
      throw new Error(`Answer submit failed (${ansRes.status}): ${await ansRes.text()}`);
    }
    const ansJson = (await ansRes.json()) as { data: { isCorrect: boolean; sessionStatus: string } };
    attempted += 1;
    if (ansJson.data.isCorrect) correct += 1;
    if (ansJson.data.sessionStatus === "COMPLETED") break;
  }

  return { attempted, correct };
}

async function main() {
  console.log("=== LearnX Idempotent Demo Seed Started ===");

  // 1. Ensure Demo Users & verify live login
  const userMap = new Map<string, { id: string; token: string; email: string; role: Role }>();
  for (const spec of DEMO_USERS) {
    const { id, token } = await ensureDemoUser(spec);
    userMap.set(spec.key, { id, token, email: spec.email, role: spec.role });
    console.log(`VERIFIED_LOGIN: ${spec.role} ${spec.email}`);
  }

  const adminId = userMap.get("admin")!.id;

  // 2. Ensure Courses, Concepts, Prerequisites, Questions, Resources, Assessments, Classes & Enrollments
  const seededAssessmentsByCourse = new Map<string, { id: string; title: string; type: string }[]>();

  for (const courseSpec of DEMO_COURSES) {
    const ownerId = userMap.get(courseSpec.ownerKey)!.id;
    let course = await prisma.course.findFirst({ where: { title: courseSpec.title } });
    if (!course) {
      course = await prisma.course.create({
        data: {
          title: courseSpec.title,
          description: courseSpec.description,
          classLevel: courseSpec.classLevel,
          subject: courseSpec.subject,
          curriculum: "University CS",
          language: "en",
          isPublished: true,
          ownerId,
        },
      });
    } else if (!course.isPublished || course.ownerId !== ownerId) {
      course = await prisma.course.update({
        where: { id: course.id },
        data: { isPublished: true, ownerId },
      });
    }

    // Concepts
    const conceptIdByCode = new Map<string, string>();
    for (const c of courseSpec.concepts) {
      const saved = await prisma.concept.upsert({
        where: { courseId_code: { courseId: course.id, code: c.code } },
        update: {},
        create: {
          courseId: course.id,
          code: c.code,
          title: c.title,
          description: c.description,
          learningObjective: c.objective,
          orderIndex: c.orderIndex,
          isActive: true,
        },
      });
      conceptIdByCode.set(c.code, saved.id);
    }

    // Prerequisites
    for (const c of courseSpec.concepts) {
      const conceptId = conceptIdByCode.get(c.code)!;
      for (const prereqCode of c.prereqCodes) {
        const prereqId = conceptIdByCode.get(prereqCode);
        if (!prereqId) continue;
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

    // Questions
    const createdQuestionIds: string[] = [];
    for (const q of courseSpec.questions) {
      let existingQ = await prisma.question.findFirst({
        where: { courseId: course.id, stem: q.stem },
        select: { id: true },
      });
      if (!existingQ) {
        existingQ = await prisma.question.create({
          data: {
            courseId: course.id,
            questionType: "MCQ",
            difficulty: q.difficulty,
            stem: q.stem,
            options: q.options,
            answerKey: q.answerKey,
            explanation: q.explanation,
            status: "ACTIVE",
          },
          select: { id: true },
        });
      }
      createdQuestionIds.push(existingQ.id);

      for (const code of q.conceptCodes) {
        const cid = conceptIdByCode.get(code);
        if (!cid) continue;
        await prisma.questionConcept.upsert({
          where: { questionId_conceptId: { questionId: existingQ.id, conceptId: cid } },
          update: {},
          create: { questionId: existingQ.id, conceptId: cid, weight: 1.0 },
        });
      }
    }

    // Approved Learning Resources
    for (const r of courseSpec.resources) {
      let existingR = await prisma.learningResource.findFirst({
        where: { title: r.title },
        select: { id: true },
      });
      if (!existingR) {
        existingR = await prisma.learningResource.create({
          data: {
            title: r.title,
            description: r.description,
            resourceType: r.resourceType,
            contentOrUrl: r.contentOrUrl,
            language: "en",
            reviewStatus: "APPROVED",
            reviewedById: adminId,
            reviewedAt: new Date(),
          },
          select: { id: true },
        });
      }
      for (const code of r.conceptCodes) {
        const cid = conceptIdByCode.get(code);
        if (!cid) continue;
        await prisma.resourceConcept.upsert({
          where: { resourceId_conceptId: { resourceId: existingR.id, conceptId: cid } },
          update: {},
          create: { resourceId: existingR.id, conceptId: cid },
        });
      }
    }

    // Published Assessments
    const courseAssessments: { id: string; title: string; type: string }[] = [];
    for (let i = 0; i < courseSpec.assessments.length; i++) {
      const a = courseSpec.assessments[i]!;
      let existingA = await prisma.assessment.findFirst({
        where: { courseId: course.id, title: a.title },
        select: { id: true, title: true, type: true, isPublished: true },
      });
      if (!existingA) {
        existingA = await prisma.assessment.create({
          data: {
            courseId: course.id,
            title: a.title,
            description: a.description,
            type: a.type,
            maxItems: a.maxItems,
            isPublished: true,
          },
          select: { id: true, title: true, type: true, isPublished: true },
        });
      } else if (!existingA.isPublished) {
        existingA = await prisma.assessment.update({
          where: { id: existingA.id },
          data: { isPublished: true },
          select: { id: true, title: true, type: true, isPublished: true },
        });
      }

      // Attach questions & concepts
      const subsetQuestions = createdQuestionIds.slice(0, Math.min(createdQuestionIds.length, a.maxItems + 2));
      for (let qIdx = 0; qIdx < subsetQuestions.length; qIdx++) {
        await prisma.assessmentQuestion.upsert({
          where: {
            assessmentId_questionId: {
              assessmentId: existingA.id,
              questionId: subsetQuestions[qIdx]!,
            },
          },
          update: {},
          create: {
            assessmentId: existingA.id,
            questionId: subsetQuestions[qIdx]!,
            orderIndex: qIdx,
          },
        });
      }
      for (const [, cid] of conceptIdByCode) {
        await prisma.assessmentConcept.upsert({
          where: {
            assessmentId_conceptId: {
              assessmentId: existingA.id,
              conceptId: cid,
            },
          },
          update: {},
          create: {
            assessmentId: existingA.id,
            conceptId: cid,
          },
        });
      }

      courseAssessments.push({ id: existingA.id, title: existingA.title, type: existingA.type });
    }
    seededAssessmentsByCourse.set(courseSpec.title, courseAssessments);

    // TeacherClass & Enroll all 5 demo students
    const className = `${courseSpec.title} Cohort`;
    let teacherClass = await prisma.teacherClass.findFirst({
      where: { courseId: course.id, teacherId: ownerId, name: className },
    });
    if (!teacherClass) {
      teacherClass = await prisma.teacherClass.create({
        data: {
          name: className,
          description: "Hackathon demo cohort",
          teacherId: ownerId,
          courseId: course.id,
          isActive: true,
        },
      });
    }
    for (const sKey of ["student1", "student2", "student3", "student4", "student5"]) {
      const studentId = userMap.get(sKey)!.id;
      await prisma.enrollment.upsert({
        where: { classId_studentId: { classId: teacherClass.id, studentId } },
        update: {},
        create: { classId: teacherClass.id, studentId },
      });
    }
  }

  // 3. Drive realistic student progress through the LIVE backend session APIs (idempotent per student/assessment)
  const pyAssessments = seededAssessmentsByCourse.get("Introduction to Programming with Python (Demo)") ?? [];
  const dsaAssessments = seededAssessmentsByCourse.get("Data Structures and Algorithms Core (Demo)") ?? [];

  const scenarios: { key: string; label: string; assessmentId: string; mode: "ALL_CORRECT" | "BEGINNER" | "INTERMEDIATE" | "MIXED" }[] = [];
  if (pyAssessments[0]) {
    scenarios.push({ key: "student2", label: "Beginner (Python Diag)", assessmentId: pyAssessments[0].id, mode: "BEGINNER" });
    scenarios.push({ key: "student3", label: "Intermediate (Python Diag)", assessmentId: pyAssessments[0].id, mode: "INTERMEDIATE" });
    scenarios.push({ key: "student4", label: "Strong (Python Diag)", assessmentId: pyAssessments[0].id, mode: "ALL_CORRECT" });
    scenarios.push({ key: "student5", label: "Mixed (Python Diag)", assessmentId: pyAssessments[0].id, mode: "MIXED" });
  }
  if (pyAssessments[1]) {
    scenarios.push({ key: "student3", label: "Intermediate (Python Practice)", assessmentId: pyAssessments[1].id, mode: "INTERMEDIATE" });
    scenarios.push({ key: "student4", label: "Strong (Python Practice)", assessmentId: pyAssessments[1].id, mode: "ALL_CORRECT" });
  }
  if (dsaAssessments[0]) {
    scenarios.push({ key: "student4", label: "Strong (DSA Diag)", assessmentId: dsaAssessments[0].id, mode: "ALL_CORRECT" });
    scenarios.push({ key: "student5", label: "Mixed (DSA Diag)", assessmentId: dsaAssessments[0].id, mode: "MIXED" });
  }

  for (const sc of scenarios) {
    const u = userMap.get(sc.key)!;
    const existingSession = await prisma.assessmentSession.findFirst({
      where: { userId: u.id, assessmentId: sc.assessmentId },
      select: { id: true, status: true },
    });
    if (existingSession) {
      console.log(`SCENARIO_EXISTS: ${sc.label} (${existingSession.status})`);
      continue;
    }
    const res = await completeAssessmentViaApi(u.token, sc.assessmentId, sc.mode);
    console.log(`SCENARIO_COMPLETED: ${sc.label} -> attempted=${res.attempted}, correct=${res.correct}`);
  }

  // 4. Report final counts
  const [users, courses, pubCourses, concepts, questions, assessments, pubAssessments, resources, approvedResources, sessions, attempts, mastery] =
    await Promise.all([
      prisma.user.count(),
      prisma.course.count(),
      prisma.course.count({ where: { isPublished: true } }),
      prisma.concept.count(),
      prisma.question.count(),
      prisma.assessment.count(),
      prisma.assessment.count({ where: { isPublished: true } }),
      prisma.learningResource.count(),
      prisma.learningResource.count({ where: { reviewStatus: "APPROVED" } }),
      prisma.assessmentSession.count(),
      prisma.attempt.count(),
      prisma.studentMastery.count(),
    ]);

  console.log("FINAL_COUNTS:", JSON.stringify({
    users, courses, pubCourses, concepts, questions,
    assessments, pubAssessments, resources, approvedResources,
    sessions, attempts, mastery,
  }));

  console.log("=== LearnX Idempotent Demo Seed Completed ===");
}

main()
  .catch((err) => {
    console.error("SEED_ERROR:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
