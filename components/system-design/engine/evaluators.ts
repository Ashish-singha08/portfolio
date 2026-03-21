import type {
  Constraints,
  Problem,
  EvaluationScore,
  NodeId,
  DiagramNode,
  ComponentResult,
} from "./types"

export interface EvaluationReport {
  scores: EvaluationScore[]
  totalCorrect: number
  totalPartial: number
  totalIncorrect: number
  grade: string
  gradeMessage: string
  overallFeedback: string
  components: ComponentResult[]
  componentScore: number  // 0–100, correct / (correct + missed)
}

const DECISION_LABELS: Record<keyof Constraints, string> = {
  traffic: "Traffic Scale",
  pattern: "Read/Write Pattern",
  consistency: "Consistency Model",
  global: "Geographic Reach",
  budget: "Budget Level",
  failureTolerance: "Failure Tolerance",
}

function getGrade(correct: number, partial: number): { grade: string; message: string } {
  const score = correct + partial * 0.5
  if (score >= 5.5) return { grade: "5/6", message: "Production-ready thinking" }
  if (score >= 4.5) return { grade: "5/6", message: "Strong design, one gap" }
  if (score >= 3.5) return { grade: "4/6", message: "Solid foundation, needs refinement" }
  if (score >= 2.5) return { grade: "3/6", message: "Core concepts need work" }
  if (score >= 1.5) return { grade: "2/6", message: "Revisit the requirements first" }
  return { grade: "1/6", message: "Start with the constraints" }
}

function getOverallFeedback(correct: number, partial: number, problem: Problem): string {
  const score = correct + partial * 0.5
  if (score >= 5) {
    return `Strong design for ${problem.title}. You identified the key constraints correctly. Review the real-world reveal to see how ${problem.realWorld.techStack[0]} plays into this.`
  }
  if (score >= 3.5) {
    return `Good instincts on ${problem.title}. A few decisions diverge from what production systems choose — see the detailed breakdown below.`
  }
  if (score >= 2) {
    return `You have the right starting point but some key characteristics of ${problem.title} are being missed. Pay attention to the read/write ratio and consistency requirements — they drive most other decisions.`
  }
  return `${problem.title} has some non-obvious constraints. Study the requirements carefully — the scale numbers and access patterns tell you almost everything about the right architecture.`
}

// Nodes that are always present (base architecture) — not meaningful to evaluate
const BASE_NODES = new Set<NodeId>(["client", "appserver", "database"])

function evaluateComponents(
  pickedComponents: Set<NodeId>,
  referenceNodes: DiagramNode[]
): { components: ComponentResult[]; componentScore: number } {
  const required = referenceNodes.filter(n => !BASE_NODES.has(n.id))
  const requiredIds = new Set(required.map(n => n.id))
  const results: ComponentResult[] = []

  // Correctly added
  for (const node of required) {
    results.push({
      nodeId: node.id,
      label: node.label,
      status: pickedComponents.has(node.id) ? "correct" : "missed",
      articleSlug: node.articleSlug,
    })
  }

  // Unnecessary (picked but not in reference)
  for (const id of pickedComponents) {
    if (!requiredIds.has(id) && !BASE_NODES.has(id)) {
      const label = referenceNodes.find(n => n.id === id)?.label ?? id
      results.push({ nodeId: id, label, status: "unnecessary" })
    }
  }

  const correct = results.filter(r => r.status === "correct").length
  const total = results.filter(r => r.status !== "unnecessary").length
  const componentScore = total === 0 ? 100 : Math.round((correct / total) * 100)

  return { components: results, componentScore }
}

export function evaluate(
  constraints: Constraints,
  problem: Problem,
  pickedComponents: Set<NodeId>,
  referenceNodes: DiagramNode[]
): EvaluationReport {
  const scores: EvaluationScore[] = []

  // Traffic
  const trafficEval = problem.evaluation.traffic[constraints.traffic]
  scores.push({
    decision: "traffic",
    label: DECISION_LABELS.traffic,
    userChoice: constraints.traffic.replace("_", " ").replace("rps", "RPS"),
    result: trafficEval.result,
    feedback: trafficEval.feedback,
  })

  // Pattern
  const patternEval = problem.evaluation.pattern[constraints.pattern]
  scores.push({
    decision: "pattern",
    label: DECISION_LABELS.pattern,
    userChoice: constraints.pattern.replace("_", "-"),
    result: patternEval.result,
    feedback: patternEval.feedback,
  })

  // Consistency
  const consistencyEval = problem.evaluation.consistency[constraints.consistency]
  scores.push({
    decision: "consistency",
    label: DECISION_LABELS.consistency,
    userChoice: constraints.consistency,
    result: consistencyEval.result,
    feedback: consistencyEval.feedback,
  })

  // Global
  const globalKey = constraints.global ? "true" : "false"
  const globalEval = problem.evaluation.global[globalKey]
  scores.push({
    decision: "global",
    label: DECISION_LABELS.global,
    userChoice: constraints.global ? "Global" : "Single region",
    result: globalEval.result,
    feedback: globalEval.feedback,
  })

  // Budget
  const budgetEval = problem.evaluation.budget[constraints.budget]
  scores.push({
    decision: "budget",
    label: DECISION_LABELS.budget,
    userChoice: constraints.budget,
    result: budgetEval.result,
    feedback: budgetEval.feedback,
  })

  // Failure tolerance
  const ftEval = problem.evaluation.failureTolerance[constraints.failureTolerance]
  scores.push({
    decision: "failureTolerance",
    label: DECISION_LABELS.failureTolerance,
    userChoice: constraints.failureTolerance,
    result: ftEval.result,
    feedback: ftEval.feedback,
  })

  const totalCorrect = scores.filter(s => s.result === "correct").length
  const totalPartial = scores.filter(s => s.result === "partial").length
  const totalIncorrect = scores.filter(s => s.result === "incorrect").length
  const { grade, message } = getGrade(totalCorrect, totalPartial)
  const { components, componentScore } = evaluateComponents(pickedComponents, referenceNodes)

  return {
    scores,
    totalCorrect,
    totalPartial,
    totalIncorrect,
    grade,
    gradeMessage: message,
    overallFeedback: getOverallFeedback(totalCorrect, totalPartial, problem),
    components,
    componentScore,
  }
}

// ─── LLM prompt builder ───────────────────────────────────────────────────────

export function buildEvalPrompt(
  constraints: Constraints,
  problem: Problem,
  report: EvaluationReport
): string {
  const gaps = report.scores
    .filter(s => s.result !== "correct")
    .map(s => `- ${s.label}: chose "${s.userChoice}" — ${s.result === "partial" ? "partially correct" : "incorrect"}`)
    .join("\n")

  const correct = report.scores
    .filter(s => s.result === "correct")
    .map(s => `- ${s.label}: ${s.userChoice}`)
    .join("\n")

  return `You are a senior staff engineer conducting a system design review. Be direct, specific, and educational. Do not use bullet points. Do not be encouraging for the sake of it.

Problem: ${problem.title} — ${problem.subtitle}

The engineer's design scored ${report.grade} decisions correct.

Correct decisions:
${correct || "None"}

Gaps and partial answers:
${gaps || "None — strong design"}

Real-world context: ${problem.realWorld.keyInsight}

Write 3-4 sentences as if you're a senior engineer giving honest feedback after a design review. Reference the specific gaps. Explain the most important consequence they might face in production. End with one actionable insight specific to this system that most engineers miss. Be conversational, not formal.`
}