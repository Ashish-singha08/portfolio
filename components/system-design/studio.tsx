"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ProblemGallery } from "./problem-gallery"
import { RequirementsBrief } from "./requirement-brief"
import { DesignCanvas } from "./design-canvas"
import { EvaluationPanel } from "./evaluation-panel"
import { RealWorldReveal } from "./real-word-reveal"
import { PROBLEMS } from "./problems"
import { runEngine } from "./engine/rules"
import { evaluate } from "./engine/evaluators"
import type { Constraints, Problem, ApiKeyConfig, NodeId } from "./engine/types"
import type { EvaluationReport } from "./engine/evaluators"

export type Step = "gallery" | "brief" | "design" | "evaluation" | "reveal"

const DEFAULT_CONSTRAINTS: Constraints = {
  traffic: "10k_rps",
  pattern: "read_heavy",
  consistency: "strong",
  global: false,
  budget: "medium",
  failureTolerance: "low",
}

const STEP_ORDER: Step[] = ["gallery", "brief", "design", "evaluation", "reveal"]

export function SystemDesignStudio() {
  const [step, setStep] = useState<Step>("gallery")
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null)
  const [constraints, setConstraints] = useState<Constraints>(DEFAULT_CONSTRAINTS)
  const [apiKey, setApiKey] = useState<ApiKeyConfig | null>(null)
  const [report, setReport] = useState<EvaluationReport | null>(null)
  const [pickedComponents, setPickedComponents] = useState<Set<NodeId>>(new Set())

  const output = useMemo(() => runEngine(constraints), [constraints])

  function handleProblemSelect(problem: Problem) {
    setSelectedProblem(problem)
    setConstraints(DEFAULT_CONSTRAINTS)
    setPickedComponents(new Set())
    setReport(null)
    setStep("brief")
  }

  function handleStartDesign() {
    setStep("design")
  }

  function handleEvaluate() {
    if (!selectedProblem) return
    const r = evaluate(constraints, selectedProblem, pickedComponents, output.nodes)
    setReport(r)
    setStep("evaluation")
  }

  function handleReveal() {
    setStep("reveal")
  }

  function handleTryAnother() {
    setStep("gallery")
    setSelectedProblem(null)
    setConstraints(DEFAULT_CONSTRAINTS)
    setPickedComponents(new Set())
    setReport(null)
  }

  const currentStepIndex = STEP_ORDER.indexOf(step)

  return (
    <div className="min-h-screen bg-background">
      {/* Progress bar */}
      {step !== "gallery" && selectedProblem && (
        <div className="fixed top-14 left-0 right-0 z-40 h-px bg-border">
          <motion.div
            className="h-full bg-amber-500"
            initial={{ width: 0 }}
            animate={{ width: `${(currentStepIndex / (STEP_ORDER.length - 1)) * 100}%` }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      )}

      {/* Step breadcrumb */}
      {step !== "gallery" && selectedProblem && (
        <div className="fixed top-14 left-0 right-0 z-40 flex items-center justify-center gap-6 py-2 bg-background/95 backdrop-blur-sm border-b border-border/50">
          {[
            { key: "brief", label: "Requirements" },
            { key: "design", label: "Design" },
            { key: "evaluation", label: "Evaluate" },
            { key: "reveal", label: "Reality" },
          ].map((s, i) => {
            const idx = STEP_ORDER.indexOf(s.key as Step)
            const isDone = currentStepIndex > idx
            const isCurrent = step === s.key
            return (
              <div key={s.key} className="flex items-center gap-2">
                {i > 0 && <div className="w-8 h-px bg-border" />}
                <div className="flex items-center gap-1.5">
                  <div className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                    isDone ? "bg-emerald-400" : isCurrent ? "bg-amber-500" : "bg-border"
                  }`} />
                  <span className={`font-mono text-[9px] tracking-widest uppercase transition-colors duration-300 ${
                    isCurrent ? "text-foreground" : isDone ? "text-muted-foreground/60" : "text-muted-foreground/30"
                  }`}>
                    {s.label}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Content */}
      <div className={step !== "gallery" ? "pt-8" : ""}>
        <AnimatePresence mode="wait">
          {step === "gallery" && (
            <motion.div key="gallery"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <ProblemGallery problems={PROBLEMS} onSelect={handleProblemSelect} />
            </motion.div>
          )}

          {step === "brief" && selectedProblem && (
            <motion.div key="brief"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <RequirementsBrief
                problem={selectedProblem}
                onStart={handleStartDesign}
                onBack={() => setStep("gallery")}
              />
            </motion.div>
          )}

          {step === "design" && selectedProblem && (
            <motion.div key="design"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <DesignCanvas
                problem={selectedProblem}
                constraints={constraints}
                output={output}
                pickedComponents={pickedComponents}
                onConstraintsChange={setConstraints}
                onPickedChange={setPickedComponents}
                onEvaluate={handleEvaluate}
                onBack={() => setStep("brief")}
              />
            </motion.div>
          )}

          {step === "evaluation" && selectedProblem && report && (
            <motion.div key="evaluation"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <EvaluationPanel
                problem={selectedProblem}
                constraints={constraints}
                report={report}
                apiKey={apiKey}
                onApiKeyChange={setApiKey}
                onReveal={handleReveal}
                onRevise={() => setStep("design")}
              />
            </motion.div>
          )}

          {step === "reveal" && selectedProblem && (
            <motion.div key="reveal"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <RealWorldReveal
                problem={selectedProblem}
                userConstraints={constraints}
                onTryAnother={handleTryAnother}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}