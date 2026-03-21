"use client"

import { useState, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowRight, RotateCcw, Key, X, CheckCircle, AlertCircle, MinusCircle, BookOpen } from "lucide-react"
import type { Problem, Constraints, ApiKeyConfig, LLMProvider, EvalResult, ComponentResult } from "./engine/types"
import type { EvaluationReport } from "./engine/evaluators"
import { buildEvalPrompt } from "./engine/evaluators"

interface EvaluationPanelProps {
  problem: Problem
  constraints: Constraints
  report: EvaluationReport
  apiKey: ApiKeyConfig | null
  onApiKeyChange: (k: ApiKeyConfig | null) => void
  onReveal: () => void
  onRevise: () => void
}

const RESULT_STYLES: Record<EvalResult, { icon: typeof CheckCircle; color: string; bg: string; border: string; label: string }> = {
  correct:   { icon: CheckCircle,  color: "text-emerald-400", bg: "bg-emerald-400/05", border: "border-emerald-400/20", label: "Correct" },
  partial:   { icon: MinusCircle,  color: "text-amber-500",   bg: "bg-amber-500/05",   border: "border-amber-500/20",   label: "Partial" },
  incorrect: { icon: AlertCircle,  color: "text-red-400",     bg: "bg-red-400/05",     border: "border-red-400/20",     label: "Incorrect" },
}

const PROVIDERS: { value: LLMProvider; label: string; model: string; placeholder: string }[] = [
  { value: "groq",      label: "Groq",      model: "llama-3.1-8b-instant", placeholder: "gsk_..." },
  { value: "openai",    label: "OpenAI",    model: "gpt-4o-mini",           placeholder: "sk-..." },
  { value: "anthropic", label: "Anthropic", model: "claude-haiku-4-5-20251001",    placeholder: "sk-ant-..." },
]

type MentorStatus = "idle" | "loading" | "streaming" | "done" | "error"

function ApiKeyModal({ onSubmit, onClose }: { onSubmit: (cfg: ApiKeyConfig) => void; onClose: () => void }) {
  const [provider, setProvider] = useState<LLMProvider>("groq")
  const [key, setKey] = useState("")
  const selectedProvider = PROVIDERS.find(p => p.value === provider)!

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-background/80 backdrop-blur-md" onClick={onClose} />
      <motion.div
        className="relative w-full max-w-md bg-background border border-border z-10"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: "linear-gradient(90deg,transparent,#F59E0B,transparent)" }} />

        <div className="flex items-start justify-between p-6 border-b border-border">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Key className="h-3.5 w-3.5 text-amber-500" />
              <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-amber-500/70">AI Evaluation</span>
            </div>
            <h3 className="font-display font-semibold text-foreground">Add your API key</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-3 border border-border/50 bg-muted/20">
            <p className="font-mono text-[9px] text-muted-foreground/60 leading-relaxed">
              🔒 Your key is used directly from your browser and never sent to our servers. We are fully serverless — you can verify this in DevTools.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground/50">Provider</p>
            <div className="grid grid-cols-3 gap-2">
              {PROVIDERS.map(p => (
                <button
                  key={p.value}
                  onClick={() => setProvider(p.value)}
                  className={`py-2 px-3 border font-mono text-[10px] transition-all duration-200 ${provider === p.value ? "border-amber-500/50 bg-amber-500/08 text-foreground" : "border-border text-muted-foreground hover:border-border/80"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground/50">
              {selectedProvider.label} API Key
            </p>
            <input
              type="password"
              value={key}
              onChange={e => setKey(e.target.value)}
              placeholder={selectedProvider.placeholder}
              className="w-full bg-transparent border border-border px-3 py-2.5 font-mono text-[11px] text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-amber-500/40 transition-colors"
            />
            <p className="font-mono text-[8px] text-muted-foreground/30">
              Model: {selectedProvider.model} · Stored in sessionStorage only
            </p>
          </div>

          <button
            onClick={() => {
              if (!key.trim()) return
              sessionStorage.setItem("sd_api_cfg", JSON.stringify({ provider, key: key.trim() }))
              onSubmit({ provider, key: key.trim() })
            }}
            disabled={!key.trim()}
            className="w-full flex items-center justify-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase bg-amber-500 text-black py-3 hover:bg-amber-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Evaluate with AI
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export function EvaluationPanel({ problem, constraints, report, apiKey, onApiKeyChange, onReveal, onRevise }: EvaluationPanelProps) {
  const [showKeyModal, setShowKeyModal] = useState(false)
  const [mentorStatus, setMentorStatus] = useState<MentorStatus>("idle")
  const [mentorText, setMentorText] = useState("")
  const abortRef = useRef<AbortController | undefined>(undefined)

  async function runLLMEval(cfg: ApiKeyConfig) {
    abortRef.current?.abort()
    abortRef.current = new AbortController()
    onApiKeyChange(cfg)
    setShowKeyModal(false)
    setMentorStatus("loading")
    setMentorText("")

    const prompt = buildEvalPrompt(constraints, problem, report)

    try {
      let res: Response

      if (cfg.provider === "groq") {
        res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cfg.key}` },
          body: JSON.stringify({ model: "llama-3.1-8b-instant", max_tokens: 220, stream: true, messages: [{ role: "user", content: prompt }] }),
          signal: abortRef.current.signal,
        })
      } else if (cfg.provider === "openai") {
        res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cfg.key}` },
          body: JSON.stringify({ model: "gpt-4o-mini", max_tokens: 220, stream: true, messages: [{ role: "user", content: prompt }] }),
          signal: abortRef.current.signal,
        })
      } else {
        res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": cfg.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
          body: JSON.stringify({ model: "claude-haiku-4-5-20251001", max_tokens: 220, stream: true, messages: [{ role: "user", content: prompt }] }),
          signal: abortRef.current.signal,
        })
      }

      if (!res.ok || !res.body) { setMentorStatus("error"); return }

      setMentorStatus("streaming")
      const reader = res.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const lines = decoder.decode(value).split("\n").filter(l => l.startsWith("data: "))
        for (const line of lines) {
          const data = line.slice(6)
          if (data === "[DONE]") continue
          try {
            const json = JSON.parse(data)
            // Handle both OpenAI/Groq and Anthropic formats
            const token = json.choices?.[0]?.delta?.content ?? json.delta?.text ?? ""
            if (token) setMentorText(prev => prev + token)
          } catch { /* ignore */ }
        }
      }
      setMentorStatus("done")
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return
      setMentorStatus("error")
    }
  }

  const gradeColors = {
    "Production-ready thinking": "text-emerald-400",
    "Strong design, one gap": "text-emerald-400/70",
    "Solid foundation, needs refinement": "text-amber-500",
    "Core concepts need work": "text-amber-500/70",
    "Revisit the requirements first": "text-red-400",
    "Start with the constraints": "text-red-400/70",
  }
  const gradeColor = gradeColors[report.gradeMessage as keyof typeof gradeColors] ?? "text-foreground"

  return (
    <div className="px-6 md:px-12 lg:px-16 py-10 max-w-3xl mx-auto">
      <AnimatePresence>
        {showKeyModal && (
          <ApiKeyModal
            onSubmit={runLLMEval}
            onClose={() => setShowKeyModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Score header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
        <div className="flex flex-col sm:flex-row items-start sm:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-xl">{problem.icon}</span>
              <span className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/50">{problem.title}</span>
            </div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="font-display text-4xl font-bold text-foreground">{report.grade}</span>
              <span className={`font-mono text-sm tracking-wide ${gradeColor}`}>{report.gradeMessage}</span>
            </div>
          </div>
          <div className="flex gap-4 sm:text-right shrink-0">
            <div>
              <p className="font-display text-xl font-bold text-emerald-400">{report.totalCorrect}</p>
              <p className="font-mono text-[8px] text-muted-foreground/40 tracking-widest">CORRECT</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-amber-500">{report.totalPartial}</p>
              <p className="font-mono text-[8px] text-muted-foreground/40 tracking-widest">PARTIAL</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-red-400">{report.totalIncorrect}</p>
              <p className="font-mono text-[8px] text-muted-foreground/40 tracking-widest">MISSED</p>
            </div>
          </div>
        </div>

        <div className="p-4 border border-border bg-card/30">
          <p className="font-serif text-sm text-muted-foreground leading-relaxed">{report.overallFeedback}</p>
        </div>
      </motion.div>

      {/* Decision breakdown */}
      <div className="space-y-3 mb-10">
        <div className="flex items-center gap-2 mb-4">
          <span className="font-mono text-[9px] tracking-widest text-amber-500/60">BREAKDOWN</span>
          <span className="h-px flex-1 bg-border" />
        </div>
        {report.scores.map((score, i) => {
          const style = RESULT_STYLES[score.result]
          const Icon = style.icon
          return (
            <motion.div key={score.decision}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07 }}
              className={`border ${style.border} ${style.bg} p-4`}
            >
              <div className="flex items-start gap-3 mb-2">
                <Icon className={`h-4 w-4 ${style.color} shrink-0 mt-0.5`} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 mb-1">
                    <span className="font-mono text-[10px] text-foreground/70 uppercase tracking-wide">{score.label}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[9px] text-muted-foreground/50">{score.userChoice}</span>
                      <span className={`font-mono text-[8px] px-1.5 py-0.5 border border-current ${style.color}`}>
                        {style.label}
                      </span>
                    </div>
                  </div>
                  <p className="font-serif text-sm text-muted-foreground leading-relaxed">{score.feedback}</p>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Component evaluation */}
      {report.components.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <span className="font-mono text-[9px] tracking-widest text-amber-500/60">ARCHITECTURE CHOICES</span>
            <span className="h-px flex-1 bg-border" />
            <span className={`font-mono text-[9px] font-medium ${report.componentScore >= 80 ? "text-emerald-400" : report.componentScore >= 50 ? "text-amber-500" : "text-red-400"}`}>
              {report.componentScore}% correct
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(report.components as ComponentResult[]).map((c, i) => (
              <motion.div key={c.nodeId}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35 + i * 0.04 }}
                className={`flex items-center gap-2.5 px-3 py-2.5 border ${
                  c.status === "correct"     ? "border-emerald-400/20 bg-emerald-400/04" :
                  c.status === "missed"      ? "border-red-400/20 bg-red-400/04" :
                                               "border-amber-500/20 bg-amber-500/04"
                }`}>
                {c.status === "correct"     && <CheckCircle  className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                {c.status === "missed"      && <AlertCircle  className="h-3.5 w-3.5 text-red-400 shrink-0" />}
                {c.status === "unnecessary" && <MinusCircle  className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <span className="font-mono text-[10px] text-foreground/80 block">{c.label}</span>
                  <span className={`font-mono text-[8px] ${
                    c.status === "correct" ? "text-emerald-400/60" : c.status === "missed" ? "text-red-400/60" : "text-amber-500/60"
                  }`}>
                    {c.status === "correct" ? "correctly added" : c.status === "missed" ? "you missed this" : "not needed here"}
                  </span>
                </div>
                {c.status === "missed" && c.articleSlug && (
                  <a href={`/insights/systems/${c.articleSlug}`} target="_blank" rel="noopener noreferrer"
                    className="shrink-0 flex items-center gap-1 font-mono text-[8px] text-amber-500/50 hover:text-amber-500 transition-colors border border-amber-500/20 px-1.5 py-0.5">
                    <BookOpen className="h-2.5 w-2.5" /> Read
                  </a>
                )}
              </motion.div>
            ))}
          </div>
          {report.components.filter(c => c.status === "missed").length === 0 && report.components.filter(c => c.status === "correct").length > 0 && (
            <p className="font-mono text-[9px] text-emerald-400/50 text-center mt-3">All required components identified ✓</p>
          )}
        </motion.div>
      )}

      {/* AI Mentor section */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mb-10">
        <div className="flex items-center gap-2 mb-4">
          <span className="font-mono text-[9px] tracking-widest text-amber-500/60">AI MENTOR</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        {mentorStatus === "idle" && (
          <div className="border border-amber-500/15 bg-amber-500/03 p-5">
            <p className="font-serif text-sm text-muted-foreground leading-relaxed mb-4">
              Get a senior engineer's perspective on your design. Bring your own API key — your key goes directly to the provider, never through our servers.
            </p>
            <button
              onClick={() => {
                const stored = sessionStorage.getItem("sd_api_cfg")
                if (stored) {
                  const cfg = JSON.parse(stored) as ApiKeyConfig
                  runLLMEval(cfg)
                } else {
                  setShowKeyModal(true)
                }
              }}
              className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase border border-amber-500/40 text-amber-500/80 px-4 py-2.5 hover:bg-amber-500/08 transition-colors"
            >
              <Key className="h-3 w-3" />
              {apiKey ? "Re-run AI evaluation" : "Add API key to evaluate"}
            </button>
          </div>
        )}

        {(mentorStatus === "loading" || mentorStatus === "streaming" || mentorStatus === "done") && (
          <div className="border border-amber-500/20 bg-amber-500/03">
            <div className="flex items-center gap-3 px-5 py-3 border-b border-amber-500/10">
              <motion.div className="h-1.5 w-1.5 rounded-full bg-amber-500"
                animate={mentorStatus === "streaming" ? { opacity: [1,0.3,1] } : { opacity: 1 }}
                transition={{ duration: 1, repeat: mentorStatus === "streaming" ? Infinity : 0 }} />
              <span className="font-mono text-[10px] tracking-widest uppercase text-amber-500/60">Senior Engineer Note</span>
              {mentorStatus !== "done" && (
                <span className="font-mono text-[9px] text-muted-foreground/30 ml-auto">
                  {mentorStatus === "loading" ? "Thinking..." : "Writing..."}
                </span>
              )}
            </div>
            <div className="px-5 py-4 min-h-[60px]">
              {mentorStatus === "loading" && (
                <div className="flex gap-1 items-center">
                  {[0,1,2].map(i => (
                    <motion.div key={i} className="h-1 w-1 rounded-full bg-amber-500/40"
                      animate={{ opacity: [0.3,1,0.3] }}
                      transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }} />
                  ))}
                </div>
              )}
              {(mentorStatus === "streaming" || mentorStatus === "done") && (
                <p className="font-serif text-sm text-foreground/75 leading-relaxed">
                  {mentorText}
                  {mentorStatus === "streaming" && (
                    <motion.span className="inline-block w-px h-[1em] bg-amber-500 ml-0.5 align-middle"
                      animate={{ opacity: [1,0] }} transition={{ duration: 0.4, repeat: Infinity }} />
                  )}
                </p>
              )}
            </div>
          </div>
        )}

        {mentorStatus === "error" && (
          <div className="border border-red-400/20 bg-red-400/03 p-4 flex items-center gap-3">
            <AlertCircle className="h-4 w-4 text-red-400/60 shrink-0" />
            <div>
              <p className="font-mono text-[10px] text-red-400/70 mb-1">API call failed</p>
              <p className="font-serif text-xs text-muted-foreground">Check your API key and try again. The deterministic evaluation above is still complete.</p>
            </div>
            <button onClick={() => { setMentorStatus("idle"); setMentorText("") }}
              className="ml-auto font-mono text-[9px] text-muted-foreground/40 hover:text-foreground transition-colors shrink-0">
              Retry
            </button>
          </div>
        )}
      </motion.div>

      {/* Actions */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6 border-t border-border">
        <button onClick={onRevise}
          className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors">
          <RotateCcw className="h-3 w-3" /> Revise design
        </button>
        <motion.button onClick={onReveal} whileHover={{ x: 2 }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase bg-amber-500 text-black px-5 py-2.5 hover:bg-amber-400 transition-colors shrink-0">
          See real-world solution <ArrowRight className="h-3.5 w-3.5" />
        </motion.button>
      </motion.div>
    </div>
  )
}