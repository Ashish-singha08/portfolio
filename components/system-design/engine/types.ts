// ─── Constraints ──────────────────────────────────────────────────────────────

export type TrafficLevel = "100_rps" | "10k_rps" | "500k_rps"
export type ReadWritePattern = "read_heavy" | "write_heavy" | "balanced"
export type ConsistencyRequirement = "strong" | "eventual"
export type BudgetLevel = "low" | "medium" | "high"
export type FailureTolerance = "low" | "high"

export interface Constraints {
  traffic: TrafficLevel
  pattern: ReadWritePattern
  consistency: ConsistencyRequirement
  global: boolean
  budget: BudgetLevel
  failureTolerance: FailureTolerance
}

// ─── Diagram ──────────────────────────────────────────────────────────────────

export type NodeId =
  | "client" | "cdn" | "geodns" | "loadbalancer"
  | "appserver" | "cache" | "database" | "replica"
  | "queue" | "worker" | "region2" | "circuitbreaker"

export interface DiagramNode {
  id: NodeId
  label: string
  sublabel?: string
  layer: number   // 1-5, left to right
  slot: number    // position within layer, 0-indexed
  type: "client" | "infra" | "compute" | "storage" | "queue" | "region"
  highlight?: boolean
  articleSlug?: string  // links to /insights/systems/<slug>
}

// ─── Component Evaluation ─────────────────────────────────────────────────────

export interface ComponentResult {
  nodeId: NodeId
  label: string
  status: "correct" | "missed" | "unnecessary"
  articleSlug?: string
}

export interface DiagramConnection {
  from: NodeId
  to: NodeId
  label?: string
  style?: "solid" | "dashed"
}

// ─── Scores ───────────────────────────────────────────────────────────────────

export interface Scores {
  latency: number
  scalability: number
  cost: number
  consistency: number
  complexity: number
}

// ─── Analysis ─────────────────────────────────────────────────────────────────

export type WarningSeverity = "info" | "caution" | "critical"

export interface Warning {
  severity: WarningSeverity
  message: string
}

export interface Tradeoff {
  metricA: string
  metricB: string
  explanation: string
}

export interface WhyNotX {
  rejected: string
  reason: string
}

export interface TraceEntry {
  rule: string
  decision: string
}

export interface ArchitectureOutput {
  nodes: DiagramNode[]
  connections: DiagramConnection[]
  scores: Scores
  warnings: Warning[]
  tradeoffs: Tradeoff[]
  trace: TraceEntry[]
  bottleneck: string
  failureRange: string
  whyNotX: WhyNotX[]
  nextSteps: string[]
}

// ─── Problem ──────────────────────────────────────────────────────────────────

export type Difficulty = "beginner" | "intermediate" | "advanced"
export type EvalResult = "correct" | "partial" | "incorrect"

export interface ConstraintOption<T> {
  value: T
  result: EvalResult
  feedback: string  // specific to this problem + this choice
}

export interface ProblemEvaluation {
  traffic: Record<TrafficLevel, { result: EvalResult; feedback: string }>
  pattern: Record<ReadWritePattern, { result: EvalResult; feedback: string }>
  consistency: Record<ConsistencyRequirement, { result: EvalResult; feedback: string }>
  global: Record<"true" | "false", { result: EvalResult; feedback: string }>
  budget: Record<BudgetLevel, { result: EvalResult; feedback: string }>
  failureTolerance: Record<FailureTolerance, { result: EvalResult; feedback: string }>
}

export interface EvaluationScore {
  decision: keyof Constraints
  label: string
  userChoice: string
  result: EvalResult
  feedback: string
}

export interface Problem {
  id: string
  title: string
  subtitle: string
  difficulty: Difficulty
  icon: string
  hook: string  // one compelling line shown on the card

  requirements: {
    functional: string[]
    nonFunctional: string[]
    clarifyingQuestions: { question: string; answer: string }[]
  }

  // Problem-aware constraint labels (replaces generic labels)
  constraintContext: {
    traffic: string   // "Twitter serves 300K feed requests/sec at peak"
    pattern: string
    consistency: string
    global: string
    budget: string
    failureTolerance: string
  }

  hints: {
    traffic: string
    pattern: string
    consistency: string
    global: string
    budget: string
    failureTolerance: string
  }

  referenceConstraints: Constraints

  evaluation: ProblemEvaluation

  realWorld: {
    summary: string          // what the real company does
    keyInsight: string       // one thing most engineers miss
    techStack: string[]      // actual tech used
    interestingFact: string  // memorable, shareable fact
    articleSlug?: string     // link to your insights article if exists
  }
}

// ─── API Key ──────────────────────────────────────────────────────────────────

export type LLMProvider = "groq" | "openai" | "anthropic"

export interface ApiKeyConfig {
  provider: LLMProvider
  key: string
}