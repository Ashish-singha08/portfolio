import type { Problem } from "../engine/types"

export const urlShortener: Problem = {
  id: "url-shortener",
  title: "URL Shortener",
  subtitle: "Design bit.ly at scale",
  difficulty: "beginner",
  icon: "🔗",
  hook: "100M URLs stored. 10B redirects per month. How do you keep it fast?",

  requirements: {
    functional: [
      "Given a long URL, generate a unique short code (e.g. bit.ly/xK92mP)",
      "Redirect users from short URL to original URL",
      "Short URLs should expire after a configurable TTL",
      "Analytics: track click count, referrer, geography per URL",
    ],
    nonFunctional: [
      "100M URLs in the system, growing at 1M/day",
      "10B redirects/month (~3,800 req/sec average, 50K peak)",
      "Redirect latency < 10ms at p99",
      "High availability — downtime = broken links everywhere",
      "Read:Write ratio approximately 100:1",
    ],
    clarifyingQuestions: [
      {
        question: "Should short codes be random or sequential?",
        answer: "Random is safer — sequential codes are guessable, which exposes other users' URLs. Base62 encoding of a random ID gives you 56B combinations with 7 characters.",
      },
      {
        question: "Do we need custom aliases (e.g. bit.ly/my-brand)?",
        answer: "Yes. This means we can't purely auto-generate — we need a uniqueness check before storing. Adds a DB read on every write.",
      },
      {
        question: "What happens when a short URL expires?",
        answer: "Return 410 Gone, not 404. This distinction matters for SEO and user experience. Expired URLs should be tombstoned, not deleted, to prevent reuse.",
      },
    ],
  },

  constraintContext: {
    traffic: "Peak redirect traffic hits ~50K RPS. Average is ~3.8K RPS.",
    pattern: "Users read (redirect) 100× more than they write (create URLs).",
    consistency: "Does a new URL need to be immediately visible to all users?",
    global: "Is your user base geographically distributed?",
    budget: "Are you a startup or an established product?",
    failureTolerance: "A broken short URL is a broken link across the internet.",
  },

  hints: {
    traffic: "3.8K average but 50K peak — design for peak, not average. What does that imply about your server count?",
    pattern: "100:1 read/write ratio screams caching. What would you cache — the full URL object or just the redirect target?",
    consistency: "If a new URL isn't immediately visible, what's the worst case? A 404 for a few seconds? Most users can tolerate that.",
    global: "Users click links from anywhere. The redirect must be fast globally. What infrastructure helps with global read latency?",
    budget: "This is often a startup product. Over-engineering early kills you. What's the minimum viable architecture?",
    failureTolerance: "Bit.ly going down means millions of broken links across the web. What's your recovery strategy?",
  },

  referenceConstraints: {
    traffic: "10k_rps",
    pattern: "read_heavy",
    consistency: "eventual",
    global: true,
    budget: "medium",
    failureTolerance: "high",
  },

  evaluation: {
    traffic: {
      "100_rps": {
        result: "incorrect",
        feedback: "At 100 RPS you'd survive early beta, but bit.ly sees 50K peak RPS. A single server handles ~5K RPS before connection pool exhaustion. You'd need to scale before launch.",
      },
      "10k_rps": {
        result: "correct",
        feedback: "Good call. 10K RPS requires a load balancer and 2-3 app servers — appropriate for a growing URL shortener. The redirect path is stateless, so horizontal scaling is straightforward.",
      },
      "500k_rps": {
        result: "partial",
        feedback: "Technically safe but over-engineered for most URL shorteners. At 500K RPS you'd need database sharding which adds significant complexity. Right answer for Twitter-scale, overkill here.",
      },
    },
    pattern: {
      read_heavy: {
        result: "correct",
        feedback: "Exactly right. 100:1 read/write ratio is the defining characteristic of a URL shortener. This unlocks your most important optimization: cache the redirect target in Redis and serve 99% of traffic without touching the database.",
      },
      write_heavy: {
        result: "incorrect",
        feedback: "URL shorteners are overwhelmingly read-heavy. Users click links far more than they create them. A write-heavy design would add a message queue for writes — but that's unnecessary complexity here.",
      },
      balanced: {
        result: "partial",
        feedback: "Not quite. The read/write ratio is closer to 100:1, not 50:50. Treating it as balanced means you'd miss the caching opportunity that makes the system fast and cheap.",
      },
    },
    consistency: {
      strong: {
        result: "partial",
        feedback: "Strong consistency works but is expensive. Ask yourself: if a new URL isn't visible for 1-2 seconds, does anything break? For most shorteners, no. Eventual consistency with async replication cuts your write latency significantly.",
      },
      eventual: {
        result: "correct",
        feedback: "Right tradeoff. A new URL not being visible for 1-2 seconds is acceptable. This lets you use async replication, reducing write latency and allowing read replicas to serve redirect traffic.",
      },
    },
    global: {
      "true": {
        result: "correct",
        feedback: "Correct. Links get shared globally — a Japanese user clicking a link should not route to a US data center. GeoDNS + regional cache nodes (CDN or regional Redis) is the right answer. Bit.ly uses Cloudflare for this.",
      },
      "false": {
        result: "incorrect",
        feedback: "Links get shared across the world. A single-region deployment means users in Asia get 200ms+ redirect latency. At bit.ly's scale, multi-region isn't optional — it's the product.",
      },
    },
    budget: {
      low: {
        result: "partial",
        feedback: "Possible for early stage, but a high-traffic URL shortener needs Redis and a CDN — both have real costs. Low budget forces you to self-host everything, which adds operational burden.",
      },
      medium: {
        result: "correct",
        feedback: "Appropriate. Medium budget gets you managed Redis (ElastiCache), a CDN (CloudFront), and RDS with read replicas — exactly the stack a production URL shortener needs.",
      },
      high: {
        result: "partial",
        feedback: "High budget gives you more options but URL shorteners don't need it. You'd be over-paying for infrastructure that medium budget handles well.",
      },
    },
    failureTolerance: {
      low: {
        result: "incorrect",
        feedback: "Low failure tolerance is wrong here. A URL shortener going down breaks links across the entire internet — emails, tweets, blog posts. You need 99.9%+ uptime. This requires redundancy, health checks, and automated failover.",
      },
      high: {
        result: "correct",
        feedback: "Exactly right. Bit.ly going down breaks millions of links permanently. High failure tolerance means: multiple app server instances, Redis Sentinel or Cluster mode, DB read replicas, and automated failover. Downtime here is uniquely damaging.",
      },
    },
  },

  realWorld: {
    summary: "Bit.ly uses a distributed architecture with Redis as the primary serving layer. Most redirects never hit the database — Redis serves the short→long URL mapping directly. They use Kafka for async analytics processing.",
    keyInsight: "The 301 vs 302 redirect decision is a hidden system design question. 301 (permanent) is cached by browsers — reduces your server load to near zero for repeat clicks but breaks your analytics. 302 (temporary) hits your server every time — you get accurate analytics but must handle every click. Most shorteners use 302.",
    techStack: ["Redis", "PostgreSQL", "Kafka", "Nginx", "CloudFront CDN"],
    interestingFact: "Bit.ly processes over 600M redirects per day. Their Redis cluster serves ~95% of this traffic. The database is mostly for URL storage and analytics aggregation — not for the hot redirect path.",
    articleSlug: undefined,
  },
}