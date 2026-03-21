import type {
  Constraints,
  ArchitectureOutput,
  DiagramNode,
  DiagramConnection,
  Scores,
  NodeId,
} from "./types"

interface BuildState {
  nodeIds: Set<NodeId>
  output: ArchitectureOutput
}

// Layer-based positioning — no overlaps possible
// Layer 1: Client side  2: Edge  3: Gateway  4: Compute  5: Storage/Queue
const NODE_DEFINITIONS: Record<NodeId, Omit<DiagramNode, "id" | "layer" | "slot">> = {
  client:         { label: "Client",          sublabel: "Browser / Mobile",   type: "client" },
  cdn:            { label: "CDN",             sublabel: "Edge Cache",          type: "infra",   articleSlug: "cdn" },
  geodns:         { label: "GeoDNS",          sublabel: "Geo Routing",         type: "infra",   articleSlug: "geodns" },
  loadbalancer:   { label: "Load Balancer",   sublabel: "L7 / Round-robin",    type: "infra",   articleSlug: "load-balancer" },
  circuitbreaker: { label: "Circuit Breaker", sublabel: "Fault tolerance",     type: "infra",   articleSlug: "circuit-breaker" },
  appserver:      { label: "App Servers",     sublabel: "Stateless",           type: "compute", articleSlug: "stateless-servers" },
  region2:        { label: "Region 2",        sublabel: "Failover cluster",    type: "region" },
  cache:          { label: "Redis Cache",     sublabel: "In-memory",           type: "storage", articleSlug: "redis-cache" },
  database:       { label: "Primary DB",      sublabel: "PostgreSQL",          type: "storage" },
  replica:        { label: "Read Replicas",   sublabel: "×2 async",            type: "storage", articleSlug: "read-replicas" },
  queue:          { label: "Message Queue",   sublabel: "Async writes",        type: "queue",   articleSlug: "message-queue" },
  worker:         { label: "Workers",         sublabel: "Background jobs",     type: "compute", articleSlug: "background-workers" },
}

// Layer assignments — fixed, never changes
const NODE_LAYERS: Record<NodeId, number> = {
  client:         1,
  geodns:         2,
  cdn:            2,
  loadbalancer:   3,
  circuitbreaker: 3,
  appserver:      4,
  region2:        4,
  cache:          5,
  database:       5,
  replica:        5,
  queue:          5,
  worker:         5,
}

function addNode(state: BuildState, id: NodeId, highlight = false) {
  if (state.nodeIds.has(id)) return
  state.nodeIds.add(id)
  // Slot is assigned later based on how many nodes are in each layer
  const slot = [...state.nodeIds].filter(n => NODE_LAYERS[n] === NODE_LAYERS[id]).length - 1
  state.output.nodes.push({
    id,
    layer: NODE_LAYERS[id],
    slot,
    highlight,
    ...NODE_DEFINITIONS[id],
  })
}

function addConnection(state: BuildState, conn: DiagramConnection) {
  const exists = state.output.connections.some(
    c => c.from === conn.from && c.to === conn.to
  )
  if (!exists) state.output.connections.push(conn)
}

function addTrace(state: BuildState, rule: string, decision: string) {
  state.output.trace.push({ rule, decision })
}

function adjustScore(scores: Scores, delta: Partial<Scores>) {
  for (const key of Object.keys(delta) as (keyof Scores)[]) {
    scores[key] = Math.max(0, Math.min(100, scores[key] + (delta[key] ?? 0)))
  }
}

// ─── Rules ────────────────────────────────────────────────────────────────────

function initBase(state: BuildState) {
  addNode(state, "client")
  addNode(state, "appserver")
  addNode(state, "database")
  addConnection(state, { from: "client", to: "appserver" })
  addConnection(state, { from: "appserver", to: "database", bidirectional: true })
}

function ruleTrafficLow(state: BuildState, c: Constraints) {
  if (c.traffic !== "100_rps") return
  addTrace(state, "R01", "100 RPS — single app server sufficient, no LB needed")
  adjustScore(state.output.scores, { scalability: -10, cost: -20, complexity: -15 })
  state.output.nextSteps.push("When traffic grows past ~2K RPS, add a load balancer")
}

function ruleTrafficMedium(state: BuildState, c: Constraints) {
  if (c.traffic !== "10k_rps") return
  addNode(state, "loadbalancer")
  state.output.connections = state.output.connections.filter(
    c => !(c.from === "client" && c.to === "appserver")
  )
  addConnection(state, { from: "client", to: "loadbalancer" })
  addConnection(state, { from: "loadbalancer", to: "appserver" })
  adjustScore(state.output.scores, { scalability: +20, complexity: +10, cost: +10 })
  addTrace(state, "R02", "10K RPS — load balancer added, horizontal scaling enabled")
  state.output.nextSteps.push("Add health checks on app servers behind the load balancer")
}

function ruleTrafficHigh(state: BuildState, c: Constraints) {
  if (c.traffic !== "500k_rps") return
  addNode(state, "loadbalancer")
  state.output.connections = state.output.connections.filter(
    c => !(c.from === "client" && c.to === "appserver")
  )
  addConnection(state, { from: "client", to: "loadbalancer" })
  addConnection(state, { from: "loadbalancer", to: "appserver" })
  const appNode = state.output.nodes.find(n => n.id === "appserver")
  if (appNode) appNode.sublabel = "×5–10 stateless"
  adjustScore(state.output.scores, { scalability: +35, complexity: +25, cost: +30 })
  addTrace(state, "R03", "500K RPS — LB + multiple app server instances required")
  state.output.warnings.push({
    severity: "caution",
    message: "At 500K RPS the database becomes the primary bottleneck — plan for sharding or read replicas early",
  })
  state.output.nextSteps.push("Implement horizontal sharding on your database")
  state.output.nextSteps.push("Consider CQRS to separate read and write paths")
}

function ruleReadHeavy(state: BuildState, c: Constraints) {
  if (c.pattern !== "read_heavy") return
  addNode(state, "cache", true)
  addNode(state, "replica")
  addConnection(state, { from: "appserver", to: "cache" })
  addConnection(state, { from: "cache", to: "database", style: "dashed", label: "cache miss" })
  addConnection(state, { from: "database", to: "replica", style: "dashed" })
  addConnection(state, { from: "appserver", to: "replica", style: "dashed", label: "reads" })
  adjustScore(state.output.scores, { latency: +30, scalability: +15, cost: +15, complexity: +10 })
  addTrace(state, "R04", "Read-heavy — Redis cache + read replicas added")
  state.output.tradeoffs.push({
    metricA: "Latency",
    metricB: "Consistency",
    explanation: "Redis cache reduces read latency dramatically but introduces cache invalidation complexity. Stale reads are possible within the TTL window.",
  })
  state.output.nextSteps.push("Set TTL on cached objects — start with 60s, tune from there")
}

function ruleWriteHeavy(state: BuildState, c: Constraints) {
  if (c.pattern !== "write_heavy") return
  addNode(state, "queue", true)
  addNode(state, "worker")
  addConnection(state, { from: "appserver", to: "queue" })
  addConnection(state, { from: "queue", to: "worker" })
  addConnection(state, { from: "worker", to: "database" })
  state.output.connections = state.output.connections.filter(
    c => !(c.from === "appserver" && c.to === "database")
  )
  addConnection(state, { from: "appserver", to: "database", style: "dashed", label: "critical only" })
  adjustScore(state.output.scores, { scalability: +20, latency: +15, complexity: +20, cost: +15 })
  addTrace(state, "R05", "Write-heavy — async message queue added to decouple writes")
  state.output.tradeoffs.push({
    metricA: "Throughput",
    metricB: "Write latency",
    explanation: "Async queue decouples write throughput from DB speed but adds latency before data is persisted. Clients get acknowledgment before the write completes.",
  })
}

function ruleStrongConsistency(state: BuildState, c: Constraints) {
  if (c.consistency !== "strong") return
  adjustScore(state.output.scores, { consistency: +35, latency: -15 })
  addTrace(state, "R06", "Strong consistency — PostgreSQL with sync replication, Cassandra rejected")
  state.output.whyNotX.push({
    rejected: "Cassandra / DynamoDB",
    reason: "Eventual consistency by default — not suitable when strong consistency is required.",
  })
}

function ruleEventualConsistency(state: BuildState, c: Constraints) {
  if (c.consistency !== "eventual") return
  const dbNode = state.output.nodes.find(n => n.id === "database")
  if (dbNode) dbNode.sublabel = "Cassandra / DynamoDB"
  adjustScore(state.output.scores, { consistency: -20, scalability: +15, latency: +10 })
  addTrace(state, "R07", "Eventual consistency — Cassandra/DynamoDB now viable")
  state.output.tradeoffs.push({
    metricA: "Scalability",
    metricB: "Consistency",
    explanation: "Eventual consistency enables linear write scaling but clients may read stale data for milliseconds to seconds after a write.",
  })
}

function ruleGlobal(state: BuildState, c: Constraints) {
  if (!c.global) return
  addNode(state, "geodns")
  addNode(state, "cdn")
  addNode(state, "region2")
  state.output.connections = state.output.connections.filter(
    c => !(c.from === "client" && c.to === "loadbalancer")
  )
  addConnection(state, { from: "client", to: "geodns" })
  addConnection(state, { from: "geodns", to: "loadbalancer" })
  addConnection(state, { from: "client", to: "cdn", style: "dashed", label: "static" })
  addConnection(state, { from: "appserver", to: "region2", style: "dashed", label: "replicate" })
  adjustScore(state.output.scores, { latency: +20, scalability: +25, cost: +35, complexity: +30 })
  addTrace(state, "R08", "Global — GeoDNS + CDN + multi-region failover added")
  state.output.nextSteps.push("Choose primary region based on where most users are")
}

function ruleCapTension(state: BuildState, c: Constraints) {
  if (!c.global || c.consistency !== "strong") return
  adjustScore(state.output.scores, { latency: -20, cost: +15 })
  addTrace(state, "R09", "CAP tension — strong consistency across regions forces sync replication penalty")
  state.output.warnings.push({
    severity: "critical",
    message: "Strong consistency across global regions violates CAP under network partition. Cross-region synchronous replication adds 50–150ms to every write.",
  })
  state.output.tradeoffs.push({
    metricA: "Consistency",
    metricB: "Latency",
    explanation: "Synchronous cross-region replication guarantees consistency but write latency is bounded by the speed of light between data centers.",
  })
}

function ruleBudget(state: BuildState, c: Constraints) {
  if (c.budget === "low") {
    adjustScore(state.output.scores, { cost: -20 })
    addTrace(state, "R10", "Low budget — multi-region and managed services flagged")
    if (c.global) {
      state.output.warnings.push({
        severity: "caution",
        message: "Global deployment on a low budget is expensive. Consider launching in one region first.",
      })
    }
    state.output.nextSteps.push("Use spot instances for worker nodes — 60–80% cost reduction")
  }
  if (c.budget === "high") {
    adjustScore(state.output.scores, { cost: +20 })
    addTrace(state, "R10", "High budget — managed services and full redundancy viable")
    state.output.nextSteps.push("Use managed services (RDS, ElastiCache) to reduce operational burden")
  }
}

function ruleFailureTolerance(state: BuildState, c: Constraints) {
  if (c.failureTolerance !== "high") return
  addNode(state, "circuitbreaker")
  if (state.nodeIds.has("loadbalancer")) {
    addConnection(state, { from: "loadbalancer", to: "circuitbreaker", style: "dashed" })
    addConnection(state, { from: "circuitbreaker", to: "appserver", style: "dashed" })
  }
  adjustScore(state.output.scores, { complexity: +15, cost: +10 })
  addTrace(state, "R11", "High failure tolerance — circuit breaker + redundancy required")
  state.output.nextSteps.push("Implement /health endpoints on all services")
  state.output.nextSteps.push("Set up automated failover testing before production")
}

function ruleDeriveBottleneck(state: BuildState, c: Constraints) {
  type TrafficLevel = "100_rps" | "10k_rps" | "500k_rps"
  const failureRanges: Record<TrafficLevel, string> = {
    "100_rps":  "~2K–5K RPS — single server connection pool exhaustion",
    "10k_rps":  "~15K–25K RPS — database write throughput ceiling",
    "500k_rps": "~600K–800K RPS — network I/O saturation or DB sharding limits",
  }
  state.output.failureRange = failureRanges[c.traffic]

  if (c.pattern === "write_heavy" && c.consistency === "strong") {
    state.output.bottleneck = "Synchronous writes to a single primary DB — every write waits for disk flush and replica ACK"
  } else if (c.pattern === "read_heavy" && !state.nodeIds.has("cache")) {
    state.output.bottleneck = "Database read throughput — no cache means every request hits the DB"
  } else if (c.traffic === "500k_rps" && c.consistency === "strong") {
    state.output.bottleneck = "PostgreSQL write master — single point of serialization at 500K RPS"
  } else if (c.global && c.consistency === "strong") {
    state.output.bottleneck = "Cross-region synchronous replication — adds 50–150ms to every write"
  } else if (c.traffic === "500k_rps") {
    state.output.bottleneck = "App server CPU saturation — need aggressive auto-scaling"
  } else {
    state.output.bottleneck = "Database connection pool — typically exhausts before CPU at this scale"
  }

  addTrace(state, "R12", `Bottleneck: ${state.output.bottleneck.slice(0, 55)}...`)
}

export function runEngine(c: Constraints): ArchitectureOutput {
  const state: BuildState = {
    nodeIds: new Set(),
    output: {
      nodes: [],
      connections: [],
      scores: { latency: 50, scalability: 50, cost: 50, consistency: 50, complexity: 30 },
      warnings: [],
      tradeoffs: [],
      trace: [],
      bottleneck: "",
      failureRange: "",
      whyNotX: [],
      nextSteps: [],
    },
  }

  const rules = [
    initBase, ruleTrafficLow, ruleTrafficMedium, ruleTrafficHigh,
    ruleReadHeavy, ruleWriteHeavy, ruleStrongConsistency, ruleEventualConsistency,
    ruleGlobal, ruleCapTension, ruleBudget, ruleFailureTolerance, ruleDeriveBottleneck,
  ]

  for (const rule of rules) rule(state, c)

  // Re-assign slots after all nodes added, per layer
  const layerCounters: Record<number, number> = {}
  for (const node of state.output.nodes) {
    const layer = node.layer
    if (layerCounters[layer] === undefined) layerCounters[layer] = 0
    node.slot = layerCounters[layer]++
  }

  state.output.nextSteps = [...new Set(state.output.nextSteps)]
  return state.output
}