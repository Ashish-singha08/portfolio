"use client"

import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import type { Constraints, ArchitectureOutput } from "./engine/types"

interface MentorCommentProps {
  constraints: Constraints
  output: ArchitectureOutput
  ready: boolean // true when all 6 constraints are set
}

type Status = "idle" | "loading" | "streaming" | "done" | "error"

export function MentorComment({ constraints, output, ready }: MentorCommentProps) {
  const [status, setStatus] = useState<Status>("idle")
  const [comment, setComment] = useState("")
    const debounceRef = useRef<NodeJS.Timeout | undefined>(undefined)
    const abortRef = useRef<AbortController | undefined>(undefined)

  useEffect(() => {
    if (!ready) {
      setStatus("idle")
      setComment("")
      return
    }

    // Debounce — wait 2s after last constraint change
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      fetchComment()
    }, 2000)

    return () => clearTimeout(debounceRef.current)
  }, [constraints, ready])

  async function fetchComment() {
    // Cancel any in-flight request
    abortRef.current?.abort()
    abortRef.current = new AbortController()

    setStatus("loading")
    setComment("")

    const prompt = `You are a senior software architect giving a brief, conversational review of a system design.

The engineer has set these constraints:
- Traffic: ${constraints.traffic.replace("_", " ")}
- Pattern: ${constraints.pattern.replace("_", "-")}
- Consistency: ${constraints.consistency}
- Global users: ${constraints.global ? "Yes" : "No"}
- Budget: ${constraints.budget}
- Failure tolerance: ${constraints.failureTolerance}

The rule engine produced this architecture:
- Components: ${output.nodes.map(n => n.label).join(", ")}
- Bottleneck: ${output.bottleneck}
- Key warnings: ${output.warnings.map(w => w.message).join("; ") || "none"}

Write ONE short paragraph (3-4 sentences max) as if you're a senior engineer leaning over and giving honest, specific advice. Focus on one non-obvious insight they might miss. Be direct and conversational, not formal. Do not list things. Do not use bullet points. Do not start with "I" or "Great".`

    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          max_tokens: 180,
          stream: true,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: abortRef.current.signal,
      })

      if (!res.ok || !res.body) {
        setStatus("error")
        return
      }

      setStatus("streaming")
      const reader = res.body.getReader()
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split("\n").filter(l => l.startsWith("data: "))

        for (const line of lines) {
          const data = line.slice(6)
          if (data === "[DONE]") continue
          try {
            const json = JSON.parse(data)
            const token = json.choices?.[0]?.delta?.content ?? ""
            if (token) setComment(prev => prev + token)
          } catch {
            // Ignore parse errors in stream
          }
        }
      }

      setStatus("done")
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return
      // Silently fail — section stays hidden
      setStatus("error")
    }
  }

  // Don't render anything if not ready or errored
  if (!ready || status === "idle" || status === "error") return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5 }}
        className="border border-amber-500/20 bg-amber-500/03"
      >
        <div className="flex items-center gap-3 px-5 py-3 border-b border-amber-500/10">
          <motion.div
            className="h-1.5 w-1.5 rounded-full bg-amber-500"
            animate={status === "streaming" ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
            transition={{ duration: 1, repeat: status === "streaming" ? Infinity : 0 }}
          />
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-amber-500/60">
            Mentor Note
          </span>
          {status === "loading" && (
            <span className="font-mono text-[9px] text-muted-foreground/40 ml-auto">
              Thinking...
            </span>
          )}
        </div>

        <div className="px-5 py-4 min-h-[60px]">
          {status === "loading" && (
            <div className="flex gap-1 items-center">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="h-1 w-1 rounded-full bg-amber-500/40"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </div>
          )}

          {(status === "streaming" || status === "done") && (
            <p className="font-serif text-sm text-foreground/75 leading-relaxed">
              {comment}
              {status === "streaming" && (
                <motion.span
                  className="inline-block w-px h-[1em] bg-amber-500 ml-0.5 align-middle"
                  animate={{ opacity: [1, 0] }}
                  transition={{ duration: 0.4, repeat: Infinity }}
                />
              )}
            </p>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  )
}