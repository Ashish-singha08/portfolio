import type { Problem } from "../engine/types"

export const twitterFeed: Problem = {
  id: "twitter-feed",
  title: "Twitter Feed",
  subtitle: "Design the home timeline",
  difficulty: "intermediate",
  icon: "🐦",
  hook: "500M tweets/day. How does every user see the right tweets instantly?",

  requirements: {
    functional: [
      "Users see a personalized feed of tweets from people they follow",
      "Feed is roughly reverse-chronological with some ranking",
      "New tweets appear in feeds within seconds",
      "Support follows/unfollows with immediate feed effect",
    ],
    nonFunctional: [
      "350M daily active users, 500M tweets per day",
      "Average user follows 200 accounts",
      "Feed load must complete in < 200ms",
      "Write amplification: 1 tweet → potentially millions of feed updates",
      "Celebrity problem: some users have 100M+ followers",
    ],
    clarifyingQuestions: [
      {
        question: "Fan-out on write or fan-out on read?",
        answer: "This is the core design decision. Fan-out on write: when a tweet is created, push it to all followers' feed caches immediately. Fan-out on read: store tweets once, assemble the feed on every request. Twitter uses a hybrid approach.",
      },
      {
        question: "How do you handle celebrities with 100M followers?",
        answer: "Pure fan-out on write fails for celebrities — 1 tweet would trigger 100M cache writes. Twitter's solution: celebrities are excluded from fan-out. Their tweets are fetched on read and merged with the pre-computed feed.",
      },
      {
        question: "Does every follower need to see a tweet at exactly the same time?",
        answer: "No. Eventual consistency is fine — feeds are inherently approximate and time-delayed delivery of a few seconds is imperceptible to users.",
      },
    ],
  },

  constraintContext: {
    traffic: "350M DAU, each loading feed ~3x/day = ~12K feed requests/sec average, 150K at peak.",
    pattern: "Users read feeds far more than they tweet. But writes fan-out to millions.",
    consistency: "Does every follower need to see a tweet at the exact same millisecond?",
    global: "Twitter has users on every continent. Does latency matter?",
    budget: "Twitter is a public company with serious infrastructure spend.",
    failureTolerance: "What happens if feed delivery fails for 1% of users?",
  },

  hints: {
    traffic: "150K peak RPS for feed loads — but each feed load might merge data from 200 accounts. The fan-out write problem is actually harder than the read problem.",
    pattern: "Tricky one. Reads are high volume, but the write fan-out is the design challenge. A single viral tweet triggers millions of cache writes. How do you think about this?",
    consistency: "If your friend tweets and you don't see it for 3 seconds, do you notice? Twitter decided 'no' — eventual consistency lets them pre-compute feeds asynchronously.",
    global: "Twitter's users are worldwide. A user in Mumbai loading a feed should not hit servers in Virginia. What helps with global read latency?",
    budget: "Twitter runs thousands of servers. This is a high-budget, high-scale system. What infrastructure can you afford that a startup couldn't?",
    failureTolerance: "Twitter going down is global news. Their SLA expectations are extreme. What does 99.99% uptime require?",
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
      "100_rps": {
        result: "incorrect",
        feedback: "100 RPS is a hobby project. Twitter serves 150K feed requests per second at peak — plus the write fan-out multiplies every tweet into potentially millions of cache operations. This architecture would collapse on day one.",
      },
      "10k_rps": {
        result: "partial",
        feedback: "10K RPS handles the feed reads for a mid-size product but not Twitter. The harder problem is write fan-out — each of 500M daily tweets fans out to hundreds of followers' caches. The write throughput dwarfs the read throughput here.",
      },
      "500k_rps": {
        result: "correct",
        feedback: "Correct. At Twitter scale you need 500K+ RPS capacity. Crucially, most of this is served from Redis (pre-computed timelines) not the database. The stateless app servers scale horizontally behind a load balancer.",
      },
    },
    pattern: {
      read_heavy: {
        result: "correct",
        feedback: "Right — but with an important nuance. Feed reads are high-volume and the correct optimization. However, the hardest engineering problem at Twitter is the write fan-out: 1 tweet from a user with 1M followers = 1M cache update operations. Reads are easy. Fan-out writes are the challenge.",
      },
      write_heavy: {
        result: "partial",
        feedback: "Partially right thinking — the write fan-out IS a write-heavy problem. But user-facing traffic is read-heavy. Twitter solved this by pre-computing timelines (write fan-out) so reads are served from Redis in microseconds. The write complexity is an implementation detail, not a user-facing pattern.",
      },
      balanced: {
        result: "incorrect",
        feedback: "Not balanced. Feed loads far outnumber tweets posted. The system is read-heavy from the user's perspective. The write fan-out challenge is real but it's a backend concern — the architecture should optimize for read performance.",
      },
    },
    consistency: {
      strong: {
        result: "incorrect",
        feedback: "Strong consistency at Twitter's scale is prohibitively expensive and unnecessary. If your friend tweets and you see it 2 seconds later instead of instantly, you don't notice. Requiring strong consistency would force synchronous replication across data centers, adding 50-150ms to every tweet and destroying write throughput.",
      },
      eventual: {
        result: "correct",
        feedback: "Exactly right. Twitter's timeline is eventually consistent by design. They pre-compute timelines asynchronously — when you tweet, a background job fans out your tweet to followers' Redis caches. This might take 1-5 seconds. Users never notice. Eventual consistency is what makes the fan-out approach viable.",
      },
    },
    global: {
      "true": {
        result: "correct",
        feedback: "Essential. Twitter's users are worldwide and expect fast feeds regardless of location. They run multiple data centers (currently AWS) across regions. GeoDNS routes users to the nearest region. Timeline data is replicated globally. Without this, Asian users would have 200ms+ feed loads.",
      },
      "false": {
        result: "incorrect",
        feedback: "Twitter is one of the most global internet products. Single-region would give users in Asia, Europe, and South America terrible feed performance. Multi-region isn't optional at Twitter's scale — it's the baseline expectation.",
      },
    },
    budget: {
      low: {
        result: "incorrect",
        feedback: "Twitter spends hundreds of millions per year on infrastructure. A low-budget Twitter is impossible — the Redis cluster alone for storing pre-computed timelines for 350M users is a significant cost. Low budget forces architectural compromises that destroy the product experience at this scale.",
      },
      medium: {
        result: "partial",
        feedback: "Medium budget works for a Twitter-like product at smaller scale. But the real Twitter needs managed Redis clusters, multi-region deployments, dedicated fan-out infrastructure, and thousands of servers. That's a high-budget operation.",
      },
      high: {
        result: "correct",
        feedback: "Correct. Twitter (now X) runs a massive infrastructure. High budget enables: Redis Timeline Cache (hundreds of TB), Kafka for async fan-out, dedicated infrastructure per team, multi-region active-active deployments. This isn't over-engineering — it's the minimum for 350M DAU.",
      },
    },
    failureTolerance: {
      low: {
        result: "incorrect",
        feedback: "Twitter going down trends on Twitter (ironic but true). They need 99.99%+ uptime. Low failure tolerance means accepting significant downtime — for a social platform, that means users leave. Every component needs redundancy: Redis Cluster, DB read replicas, multi-region failover, circuit breakers.",
      },
      high: {
        result: "correct",
        feedback: "Right. Twitter is infrastructure that millions depend on for news, emergencies, and communication. High failure tolerance means: no single points of failure, automated failover under 30 seconds, chaos engineering to validate resilience, and graceful degradation (show cached feed if live fails).",
      },
    },
  },

  realWorld: {
    summary: "Twitter uses a hybrid fan-out approach: when you tweet, a Flock service fans out your tweet ID to all followers' Redis timeline caches. For celebrities (verified accounts with many followers), tweets are excluded from fan-out and fetched on read, then merged. This is called the 'hybrid' or 'mixed' approach.",
    keyInsight: "Twitter stores tweet IDs in timelines, not tweet content. When you load your feed, Twitter fetches ~200 tweet IDs from Redis (microseconds), then does a multi-get on Twemcache for the tweet objects. The separation of timeline storage from tweet storage is what makes the system composable.",
    techStack: ["Redis (Timeline Cache)", "Twemcache", "Kafka", "Manhattan (distributed KV)", "GraphQL", "Finagle"],
    interestingFact: "When Elon Musk joined Twitter in 2022, his feed took 40 seconds to load because he followed 400+ accounts including many celebrities excluded from fan-out. Twitter engineers had to build a dedicated optimization for accounts that follow many non-fan-out users.",
    articleSlug: undefined,
  },
}