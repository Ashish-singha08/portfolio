import type { Problem } from "../engine/types"

export const netflixStreaming: Problem = {
  id: "netflix-streaming",
  title: "Netflix Streaming",
  subtitle: "Design video delivery at global scale",
  difficulty: "advanced",
  icon: "🎬",
  hook: "247M subscribers. 15% of global internet traffic. How does video start in 2 seconds?",

  requirements: {
    functional: [
      "Stream video to users with adaptive bitrate (quality adjusts to network speed)",
      "Support multiple devices: TV, mobile, browser, game consoles",
      "Resume playback from where user left off across devices",
      "Personalized recommendations on the homepage",
    ],
    nonFunctional: [
      "247M subscribers, peak ~60M concurrent streams",
      "Video start time < 2 seconds at p95",
      "Rebuffering rate < 0.1% of playback time",
      "15% of global downstream internet traffic during peak hours",
      "Content library: 36,000+ titles, each encoded in 120+ formats",
    ],
    clarifyingQuestions: [
      {
        question: "How do you handle 120+ encodings per video?",
        answer: "Each video is transcoded into multiple resolutions (240p to 4K) and bitrates for adaptive streaming. Netflix uses a microservice called Archer for encoding. Total storage per title: ~100GB across all encodings.",
      },
      {
        question: "Where is video actually stored and served from?",
        answer: "Netflix built Open Connect — their own CDN with servers embedded inside ISPs worldwide. ~70% of traffic is served from ISP-embedded appliances, never touching the public internet.",
      },
      {
        question: "How does adaptive bitrate streaming work?",
        answer: "Video is split into 4-10 second chunks. The client monitors download speed and buffer level, then requests the next chunk at an appropriate bitrate. If connection degrades, it drops to lower quality; if it improves, it upgrades.",
      },
    ],
  },

  constraintContext: {
    traffic: "60M concurrent streams at peak. Each stream is ~5Mbps average = 300Tbps total bandwidth.",
    pattern: "Video is read billions of times but written (uploaded/encoded) rarely.",
    consistency: "Does every device need to see the same library at the exact same moment?",
    global: "Netflix operates in 190 countries. Video must start fast everywhere.",
    budget: "Netflix spends $1B+/year on AWS plus their own CDN infrastructure.",
    failureTolerance: "Buffering during Stranger Things finale = user rage. What's acceptable?",
  },

  hints: {
    traffic: "300Tbps of bandwidth is the CDN problem, not the app server problem. Where should video bytes come from?",
    pattern: "A movie is uploaded once, watched billions of times. What does extreme read-heaviness imply for where you store and serve content?",
    consistency: "If a new movie appears on your app 30 seconds before your friend's app, does that matter? What about your watch history syncing across devices?",
    global: "The further video travels across the internet, the higher the latency and packet loss. How do you get video bytes physically closer to users?",
    budget: "Netflix built their own CDN (Open Connect) specifically because AWS CDN costs were too high at their scale. Budget enables custom infrastructure.",
    failureTolerance: "Netflix invented Chaos Monkey — a tool that randomly kills production servers to test resilience. What does that tell you about their failure tolerance philosophy?",
  },

  referenceConstraints: {
    traffic: "500k_rps",
    pattern: "read_heavy",
    consistency: "eventual",
    global: true,
    budget: "high",
    failureTolerance: "high",
  },

  evaluation: {
    traffic: {
      "100_rps": { result: "incorrect", feedback: "100 RPS can't serve a single stream reliably. Netflix serves 60M concurrent streams — the API layer alone handles hundreds of thousands of requests per second. Video bytes are a separate problem handled by CDN, not app servers." },
      "10k_rps": { result: "partial", feedback: "10K RPS works for a small streaming service but not Netflix. The key distinction: Netflix's API layer (metadata, auth, recommendations) and the video delivery layer are completely separate systems. CDN handles video bytes; app servers handle everything else." },
      "500k_rps": { result: "correct", feedback: "Correct. Netflix's API layer processes hundreds of thousands of requests per second (play, pause, resume, search, recommendations). Video bytes bypass app servers entirely — served directly from Open Connect CDN appliances embedded in ISPs." },
    },
    pattern: {
      read_heavy: { result: "correct", feedback: "Extremely read-heavy and it's the defining characteristic. A movie is uploaded once, transcoded into 120+ formats, then served billions of times. This extreme read skew is why Netflix built a custom CDN — caching at the network edge is the only way to serve 15% of global internet traffic cost-effectively." },
      write_heavy: { result: "incorrect", feedback: "The opposite. Video content is written (uploaded/encoded) rarely and read billions of times. A write-heavy design would add queues and async processing for writes — but that's already handled by the encoding pipeline. The serving architecture should optimize for reads." },
      balanced: { result: "incorrect", feedback: "Heavily read-skewed. New content is added daily but the catalog of 36,000 titles is served constantly. The read:write ratio is probably 1,000,000:1 for video bytes. This extreme ratio is why CDN caching is the foundational architectural decision." },
    },
    consistency: {
      strong: { result: "partial", feedback: "Strong consistency is needed for some things (payment, subscription status) but not others (when a new title appears in the catalog). Netflix uses eventual consistency for content availability — a new movie appearing 30 seconds later on your TV vs phone is imperceptible and saves significant infrastructure cost." },
      eventual: { result: "correct", feedback: "Right for most of Netflix's data. Content catalog, recommendations, viewing history — all eventually consistent. If Stranger Things appears on your app 1 minute before your friend's, nobody cares. This lets Netflix replicate data asynchronously across regions without the latency penalty of synchronous replication." },
    },
    global: {
      "true": { result: "correct", feedback: "Netflix operates in 190 countries and built Open Connect specifically for this. They negotiate with ISPs to place servers inside their networks. A user in Mumbai gets video from a server inside their ISP, not from AWS us-east-1. Without this, streaming quality in developing markets would be unusable." },
      "false": { result: "incorrect", feedback: "Netflix is one of the most global internet services — 190 countries. Single region means video crosses oceans for most users, causing buffering. This is precisely why Netflix built Open Connect: to get video physically close to every user on earth." },
    },
    budget: {
      low: { result: "incorrect", feedback: "Netflix spends over $1B/year on AWS alone, plus the cost of Open Connect hardware deployed in thousands of ISPs worldwide. Streaming at this scale is inherently expensive. Low budget forces you off CDN onto app servers for video delivery — that's technically impossible at Netflix scale." },
      medium: { result: "partial", feedback: "Medium budget works for a small streaming service. But Netflix's scale requires custom infrastructure — Open Connect CDN, dedicated encoding farms, multi-region active deployments. That's unavoidably high budget." },
      high: { result: "correct", feedback: "Correct. Netflix's infrastructure spend is enormous by necessity. High budget enables: Open Connect (custom CDN), dedicated encoding infrastructure, multi-region AWS deployment, and the engineering teams to run it. For video streaming at global scale, there's no budget shortcut." },
    },
    failureTolerance: {
      low: { result: "incorrect", feedback: "Netflix invented Chaos Monkey — a tool that randomly terminates production EC2 instances — specifically to force high failure tolerance into their architecture. They assume any service can fail at any time and design accordingly. Low failure tolerance means accepting buffering and outages during peak viewing hours." },
      high: { result: "correct", feedback: "Netflix is the gold standard for failure tolerance engineering. They created the Simian Army: Chaos Monkey (kills instances), Chaos Gorilla (kills availability zones), Chaos Kong (kills entire regions). Their architecture assumes failure as the default state. This is why Netflix rarely has major outages despite running on AWS." },
    },
  },

  realWorld: {
    summary: "Netflix runs almost entirely on AWS except for video delivery. They built Open Connect — a custom CDN with servers physically inside ISPs worldwide. When you press play, your device gets a manifest file listing video chunk URLs, then fetches chunks directly from the nearest Open Connect server. The Netflix app on your TV is communicating with two completely different infrastructures simultaneously.",
    keyInsight: "Netflix pre-positions content. Before a major release (Stranger Things season finale), they push video files to Open Connect servers worldwide during off-peak hours. By the time users press play, the video is already on a server inside their ISP. The 'download' is a few milliseconds of LAN transfer.",
    techStack: ["AWS (everything except video)", "Open Connect CDN", "Apache Kafka", "Apache Cassandra", "Zuul (API Gateway)", "Hystrix (Circuit Breaker)"],
    interestingFact: "Netflix's recommendation algorithm is responsible for 80% of content watched. Their A/B testing infrastructure runs 250+ simultaneous experiments. The thumbnail you see for a movie is personalized — Netflix tests thousands of thumbnail variations and shows you the one most likely to make you click based on your viewing history.",
    articleSlug: undefined,
  },
}

export const uberRideMatching: Problem = {
  id: "uber-ride-matching",
  title: "Uber Ride Matching",
  subtitle: "Match riders to drivers in real-time",
  difficulty: "advanced",
  icon: "🚗",
  hook: "8M rides/day. Match a rider to the nearest driver in under 1 second.",

  requirements: {
    functional: [
      "Rider requests a ride; nearest available driver is matched",
      "Real-time driver location tracking (update every 4 seconds)",
      "ETA calculation based on current traffic",
      "Dynamic surge pricing based on supply/demand ratio",
    ],
    nonFunctional: [
      "8M rides/day across 70 countries",
      "Driver location updates: 1M updates/minute during peak",
      "Match latency: < 1 second from request to match",
      "Location accuracy: within 10 meters",
      "Peak: New Year's Eve, sporting events — 5× normal demand",
    ],
    clarifyingQuestions: [
      {
        question: "How do you efficiently find the nearest driver?",
        answer: "Geospatial indexing. Divide the map into hexagonal cells (Uber uses H3, their open-source hexagonal grid). Each cell maintains a list of available drivers. Finding nearest driver = checking current cell + neighboring cells.",
      },
      {
        question: "How do you handle the location update firehose?",
        answer: "1M location updates/minute from driver apps is a massive write workload. This goes into a dedicated location service with in-memory storage (Redis geospatial) — not a traditional database. Persistence is secondary to speed.",
      },
      {
        question: "What happens during surge events (NYE, concerts)?",
        answer: "Surge pricing algorithm runs continuously comparing demand (ride requests) to supply (available drivers) per H3 cell. Price multiplier increases until supply/demand balance. This is a real-time streaming computation problem.",
      },
    ],
  },

  constraintContext: {
    traffic: "1M driver location updates/minute + 8M ride requests/day. Very write-intensive.",
    pattern: "Location writes are constant. Ride matching reads geospatial index heavily.",
    consistency: "Two riders cannot match the same driver. How critical is this?",
    global: "Uber operates in 70 countries across every timezone.",
    budget: "Uber is a public company with significant infrastructure investment.",
    failureTolerance: "If matching fails, rider waits. If location fails, safety is at risk.",
  },

  hints: {
    traffic: "1M location updates/minute is ~16,000 writes/second just for locations. What storage is fast enough for this?",
    pattern: "Writes (location updates) are continuous. Reads (find nearest driver) happen per ride request. Both are high-frequency. Which path needs to be faster?",
    consistency: "If two riders match the same driver, one gets immediately cancelled — poor experience. How do you prevent this without distributed locking?",
    global: "A driver in Mumbai and a rider in São Paulo should never interact. Geospatial partitioning naturally limits scope. Does global infrastructure mean what it usually means here?",
    budget: "Uber built DOMA (Domain-Oriented Microservice Architecture) and custom geospatial tools (H3). Significant engineering investment.",
    failureTolerance: "Driver location tracking is a safety feature, not just operational. Uber must know where drivers are at all times.",
  },

  referenceConstraints: {
    traffic: "500k_rps",
    pattern: "write_heavy",
    consistency: "strong",
    global: true,
    budget: "high",
    failureTolerance: "high",
  },

  evaluation: {
    traffic: {
      "100_rps": { result: "incorrect", feedback: "16,000 location writes/second alone exceeds 100 RPS capacity. Uber's total throughput across matching, location, pricing, and trip management is orders of magnitude higher." },
      "10k_rps": { result: "partial", feedback: "10K RPS handles location updates but not Uber's full scale. The matching algorithm also needs to run geospatial queries against millions of driver locations in under 100ms — that requires specialized in-memory geospatial indexes, not standard databases." },
      "500k_rps": { result: "correct", feedback: "Correct. Uber's location service alone processes 1M updates/minute. Add matching requests, trip updates, pricing computations, and ETA calculations — you need 500K+ RPS capacity with sub-100ms response times. Redis geospatial commands (GEOSEARCH) make this feasible." },
    },
    pattern: {
      read_heavy: { result: "partial", feedback: "Matching reads the geospatial index heavily, but location updates (writes) are equally critical and more frequent. The unique challenge is both reads and writes need to be fast and the data is spatial, not relational." },
      write_heavy: { result: "correct", feedback: "Correct. 1M driver location updates per minute is a write firehose. The location service must ingest these writes with < 100ms latency to keep the map accurate. Uber uses Redis with geospatial indexing — writes go directly into memory for instant read availability." },
      balanced: { result: "partial", feedback: "Closer to write-heavy for the location layer. The matching layer is read-heavy (querying geospatial index). The insight: these are two separate services with different optimization profiles — location ingestion vs. matching query." },
    },
    consistency: {
      strong: { result: "correct", feedback: "Critical for driver assignment. If two riders match the same driver, one gets immediately cancelled — terrible experience. Uber uses optimistic locking on driver state: a driver can only be 'claimed' by one ride request atomically. This is one of the few places in the system requiring strong consistency." },
      eventual: { result: "incorrect", feedback: "Eventual consistency for driver assignment causes double-booking — two riders matched to the same driver. This is why Uber needs strong consistency specifically for the 'claim driver' operation, even if the rest of the system (location tracking, surge pricing) is eventually consistent." },
    },
    global: {
      "true": { result: "correct", feedback: "Yes, but geospatial partitioning helps. A Mumbai driver and Lagos rider never interact. Uber partitions data by city/region — each region is relatively independent. Global means multi-region deployment, but cross-region consistency is not a concern (a Delhi ride only involves Delhi data)." },
      "false": { result: "partial", feedback: "Uber operates in 70 countries which requires multi-region infrastructure. However, rides are inherently local — a driver in Cairo serves Cairo riders. Global here means deploying regionally, not sharing data globally. You're not wrong that cross-region complexity is lower than other global systems." },
    },
    budget: {
      low: { result: "incorrect", feedback: "Uber built H3 (open source hexagonal grid), DOMA microservice architecture, and custom real-time streaming infrastructure. This represents hundreds of millions in engineering investment. Low budget forces you to existing geospatial tools that won't scale to Uber's requirements." },
      medium: { result: "partial", feedback: "Medium budget works for a regional ride-sharing startup. But Uber's global scale requires custom geospatial tooling, dedicated matching infrastructure, and significant redundancy across 70 countries." },
      high: { result: "correct", feedback: "Correct. Uber's engineering investment is substantial: custom H3 geospatial library (now open-source), dedicated location service, real-time streaming for surge pricing, and multi-region deployments. This is unavoidably high-budget infrastructure." },
    },
    failureTolerance: {
      low: { result: "incorrect", feedback: "Driver location tracking is a safety feature — Uber must know where drivers are for passenger safety. Matching failure means stranded riders. Both require high availability. Uber uses redundant location stores and circuit breakers on matching to degrade gracefully (show 'no drivers available') rather than fail silently." },
      high: { result: "correct", feedback: "Correct. Two failure modes with different consequences: location tracking failure = safety risk (where is the driver?); matching failure = stranded riders. Uber needs redundant location storage, fallback matching algorithms, and graceful degradation. Their 'No drivers available' message is a circuit breaker, not a true availability state." },
    },
  },

  realWorld: {
    summary: "Uber uses H3 (hexagonal hierarchical geospatial indexing) to divide the world into hexagonal cells. Available drivers are indexed by their current H3 cell. When a rider requests, the matching service queries the current cell and expanding rings of neighboring cells until a driver is found. Driver assignment uses optimistic locking in their distributed KV store.",
    keyInsight: "Surge pricing is a real-time streaming computation. Uber continuously computes supply/demand ratio per H3 cell using Apache Flink. The price multiplier updates every 30 seconds based on: (ride requests in cell) / (available drivers in cell). This means surge pricing is a distributed systems problem, not just a pricing algorithm.",
    techStack: ["H3 (geospatial indexing)", "Apache Kafka", "Apache Flink", "Redis (geospatial)", "MySQL (trips)", "Cadence (workflow)"],
    interestingFact: "Uber open-sourced H3, their hexagonal geospatial grid system. It's now used by companies worldwide for location-based services. The hexagonal grid (vs square grid) solves the 'corner neighbor' problem — all neighbors of a hexagon are equidistant from its center, making geospatial queries more accurate.",
    articleSlug: undefined,
  },
}

export const googleDrive: Problem = {
  id: "google-drive",
  title: "Google Drive",
  subtitle: "Design cloud file storage and sync",
  difficulty: "intermediate",
  icon: "📁",
  hook: "1B users. Store, sync, and share files across all devices — instantly.",

  requirements: {
    functional: [
      "Upload, download, and organize files and folders",
      "Real-time sync across all user devices",
      "File sharing with granular permissions (view, comment, edit)",
      "Version history — restore any previous version",
      "Collaborative editing (Google Docs integration)",
    ],
    nonFunctional: [
      "1B+ users, 2 trillion files stored",
      "Upload throughput: support files up to 5TB",
      "Sync latency: changes visible on other devices within 5 seconds",
      "Storage deduplication: identical files stored once globally",
      "99.9% durability — files must not be lost",
    ],
    clarifyingQuestions: [
      {
        question: "How do you handle large file uploads efficiently?",
        answer: "Chunking. Files are split into 256KB chunks on the client before upload. Each chunk is uploaded separately and can be resumed independently. If upload fails midway, only failed chunks retry. Chunks are content-addressed (SHA-256 hash) — identical chunks across different users are stored once (deduplication).",
      },
      {
        question: "How does sync work across devices?",
        answer: "Each client maintains a local sync database. On change, client sends a delta (changed chunks only) to the sync service. The sync service notifies other connected devices via long-polling or WebSocket. Devices download only changed chunks, not the entire file.",
      },
      {
        question: "How do you handle sync conflicts (same file edited on two offline devices)?",
        answer: "Last-write-wins for most cases, with a conflict copy created. Google Docs avoids this problem entirely with OT (Operational Transformation) — every keystroke is an operation that can be merged without conflicts.",
      },
    ],
  },

  constraintContext: {
    traffic: "Billions of file operations/day. Sync events are bursty — user saves a doc, 5 devices get notified.",
    pattern: "Files are written infrequently but read/synced constantly across devices.",
    consistency: "If you save a file on your laptop, how quickly must your phone see it?",
    global: "Google Drive users are worldwide. File access must be fast everywhere.",
    budget: "Google builds and owns its own data centers and storage hardware.",
    failureTolerance: "Losing a user's file is catastrophic. What durability guarantees are needed?",
  },

  hints: {
    traffic: "The file bytes and the metadata (file name, permissions, version) are very different problems. Should they use the same storage system?",
    pattern: "A file is modified occasionally but synced to multiple devices constantly. What does this imply about how you store and distribute file chunks?",
    consistency: "5-second sync SLA is fairly strict. But strong consistency across all devices globally would be very expensive. What's the minimum consistency you actually need?",
    global: "Google has data centers on every continent. How does this change the storage and serving strategy?",
    budget: "Google builds custom storage hardware (Colossus file system, custom SSDs). This is what high budget enables at infrastructure level.",
    failureTolerance: "99.9% durability means losing 1 in 1000 files is acceptable. Is that good enough? How many replicas do you need to achieve 99.999999% (8 nines) durability?",
  },

  referenceConstraints: {
    traffic: "500k_rps",
    pattern: "read_heavy",
    consistency: "eventual",
    global: true,
    budget: "high",
    failureTolerance: "high",
  },

  evaluation: {
    traffic: {
      "100_rps": { result: "incorrect", feedback: "Google Drive has 1B+ users performing billions of operations daily. 100 RPS is insufficient for even a small team's file operations. At minimum you need to handle concurrent uploads, sync notifications, and metadata queries from millions of simultaneous users." },
      "10k_rps": { result: "partial", feedback: "10K RPS works for a startup file sync product. For Google Drive scale, consider: each file save generates sync notifications to all devices, chunked upload creates multiple requests per file, and metadata queries are continuous. You'd need to separate file transfer throughput from API request throughput." },
      "500k_rps": { result: "correct", feedback: "Correct for Google's scale. Key insight: file bytes and API requests use separate infrastructure. API requests (metadata, permissions, sync notifications) need 500K+ RPS capacity. File bytes go through Google's CDN and Colossus storage directly — bypassing app servers entirely." },
    },
    pattern: {
      read_heavy: { result: "correct", feedback: "Correct. Files are modified occasionally but read and synced constantly. Most operations are: download file, check for updates, fetch metadata. The write path (upload) is critical to get right (chunking, deduplication) but reads dominate by volume. CDN caching of file chunks makes sense for frequently accessed content." },
      write_heavy: { result: "partial", feedback: "Sync events generate writes, but the ratio of reads to writes is high. Every time you open a file, view a document, or sync to a new device — that's a read. Writes happen when files change. For most files, changes are infrequent but access is constant." },
      balanced: { result: "partial", feedback: "Somewhat balanced for the sync service (every save triggers multiple device notifications), but overall the system is read-heavy. Downloads, previews, sharing links — these reads vastly outnumber writes for most files." },
    },
    consistency: {
      strong: { result: "partial", feedback: "Strong consistency ensures your phone sees a file change immediately after your laptop saves. But at Google's global scale, synchronous replication adds 50-200ms latency to every write. Google uses eventual consistency with a 5-second SLA — fast enough that users don't notice, cheap enough to run globally." },
      eventual: { result: "correct", feedback: "Right tradeoff. Google Drive's 5-second sync SLA is achievable with eventual consistency. File changes propagate asynchronously to other devices. This lets Google replicate data across regions without the latency penalty of synchronous replication. Users experience this as 'near-instant' sync." },
    },
    global: {
      "true": { result: "correct", feedback: "Essential for 1B global users. Google runs data centers on every continent. Your files are stored in the region closest to you for low-latency access. Shared files are cached in multiple regions. Google's global backbone (private fiber network) moves data between regions faster than the public internet." },
      "false": { result: "incorrect", feedback: "1B users across every country cannot tolerate single-region file access. Uploading a 1GB file from India to a US data center would take minutes. Google's global infrastructure — regional data centers, CDN for file chunks, private fiber backbone — is what makes Drive feel fast worldwide." },
    },
    budget: {
      low: { result: "incorrect", feedback: "Google builds custom storage hardware, runs private fiber networks, and operates data centers on every continent. Storing 2 trillion files with high durability requires massive infrastructure investment. Low budget means renting S3 storage — which works but at Google's scale costs would be astronomical without custom hardware." },
      medium: { result: "partial", feedback: "Medium budget works for a startup file sync (Dropbox's early architecture was S3 + EC2). But Google's scale requires custom hardware (Colossus, custom SSDs, Titan security chips) that only makes economic sense with Google's volume." },
      high: { result: "correct", feedback: "Correct. Google builds everything custom at this scale: Colossus distributed file system, custom storage hardware, private fiber network, Spanner for metadata. High budget is justified by the economics: at 1B users, custom hardware reduces per-user storage cost by 10× versus commodity cloud." },
    },
    failureTolerance: {
      low: { result: "incorrect", feedback: "Losing a user's file is catastrophic and potentially irreversible. Google replicates file chunks across multiple data centers. Their durability target is 99.999999999% (11 nines) — theoretically losing 1 file per 100B stored per year. This requires geographic redundancy, checksums on every chunk, and continuous data integrity verification." },
      high: { result: "correct", feedback: "Correct. File storage requires the highest durability standards. Google achieves 11 nines through: 3× replication within a data center, cross-region replication, Reed-Solomon erasure coding, continuous background integrity checks, and automated repair when corrupted chunks are detected. Failure tolerance here is not about uptime — it's about never losing data." },
    },
  },

  realWorld: {
    summary: "Google Drive separates metadata from file content. Metadata (names, permissions, version history) is stored in Spanner — Google's globally distributed SQL database. File chunks are stored in Google's Colossus distributed file system, content-addressed by SHA-256 hash. Identical chunks across different users are stored once. The sync client maintains a local SQLite database tracking chunk state.",
    keyInsight: "Google Drive's deduplication is block-level, not file-level. If two users store the same file, it's stored once. But if two files share even a few identical 256KB chunks (common in documents with standard headers), those chunks are deduplicated too. This saves enormous storage at Google's scale — estimated 40-50% storage reduction.",
    techStack: ["Google Colossus (storage)", "Google Spanner (metadata)", "Protocol Buffers", "gRPC", "Google Cloud CDN"],
    interestingFact: "Google Docs' real-time collaboration uses Operational Transformation (OT), not just last-write-wins. Every keystroke is an 'operation' that gets sent to a central server, transformed to account for concurrent operations from other users, and applied in a consistent order. This is why two people can type simultaneously in a Google Doc without conflicts — a problem that took Google years to solve correctly.",
    articleSlug: undefined,
  },
}