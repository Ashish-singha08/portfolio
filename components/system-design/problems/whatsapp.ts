import type { Problem } from "../engine/types"

export const whatsappChat: Problem = {
  id: "whatsapp-chat",
  title: "WhatsApp Messaging",
  subtitle: "Design real-time chat at scale",
  difficulty: "intermediate",
  icon: "💬",
  hook: "2B users. 100B messages/day. How do you guarantee delivery with ordering?",

  requirements: {
    functional: [
      "Send and receive messages in real-time (1:1 and group chats)",
      "Message delivery guarantees: sent → delivered → read receipts",
      "Offline support: messages delivered when user comes back online",
      "Group chats up to 1024 members",
      "Media sharing: images, video, documents",
    ],
    nonFunctional: [
      "2B monthly active users, 100B messages per day",
      "Messages must be delivered in order within a conversation",
      "End-to-end encryption (E2E) — servers never see plaintext",
      "Message delivery SLA: 99.9% delivered within 1 second when both online",
      "Storage: messages retained for 30 days on server after delivery",
    ],
    clarifyingQuestions: [
      {
        question: "How do you maintain message ordering?",
        answer: "Each message gets a monotonically increasing sequence number per conversation. The client uses this to reorder messages received out of order. Server assigns sequence numbers before acknowledging receipt.",
      },
      {
        question: "How does offline delivery work?",
        answer: "Messages are stored on the server until the recipient's device acknowledges receipt. Once acknowledged, the server deletes its copy (WhatsApp's model). The sender's device retains message history locally.",
      },
      {
        question: "How do you handle the connection at scale?",
        answer: "Each device maintains a persistent WebSocket connection to a chat server. With 2B users and ~20% online at peak, that's 400M concurrent connections — requiring hundreds of dedicated connection servers.",
      },
    ],
  },

  constraintContext: {
    traffic: "100B messages/day = ~1.15M messages/sec average. Peak is ~3× that.",
    pattern: "Messages are written once, read once (delivered). Very write-intensive.",
    consistency: "If message order is wrong, conversations become unreadable.",
    global: "WhatsApp is strongest in India, Brazil, Europe — inherently global.",
    budget: "WhatsApp runs on surprisingly lean infrastructure — famous for it.",
    failureTolerance: "Users retry naturally. But losing messages is unacceptable.",
  },

  hints: {
    traffic: "1.15M messages/sec is enormous write throughput. What database can handle that? Think about write-optimized storage engines.",
    pattern: "Messages are written once and read once (on delivery). After delivery, they're rarely accessed. Does this suggest anything about your storage tier?",
    consistency: "Strict ordering within a conversation is required. But does a message in conversation A need to be consistent with conversation B? Think about the scope of consistency.",
    global: "WhatsApp's largest markets are India, Brazil, Indonesia, Europe. A single US data center would give terrible latency to most users.",
    budget: "WhatsApp ran 450M users on 32 engineers before Facebook acquisition. Erlang + lean architecture. Don't over-engineer.",
    failureTolerance: "A lost message is a serious product failure. But connection drops are normal on mobile. How do you separate 'server failure' from 'client disconnected'?",
  },

  referenceConstraints: {
    traffic: "500k_rps",
    pattern: "write_heavy",
    consistency: "strong",
    global: true,
    budget: "medium",
    failureTolerance: "high",
  },

  evaluation: {
    traffic: {
      "100_rps": {
        result: "incorrect",
        feedback: "100 RPS handles a tiny internal tool. WhatsApp processes 1.15M messages/second — over 10,000× more. You'd need a fundamentally different architecture: write-optimized databases, message queues, and hundreds of connection servers.",
      },
      "10k_rps": {
        result: "partial",
        feedback: "10K RPS is a reasonable mid-scale messaging app but falls short of WhatsApp. The key insight you'd still need: persistent WebSocket connections are stateful and require dedicated connection management servers separate from message processing servers.",
      },
      "500k_rps": {
        result: "correct",
        feedback: "Correct scale. At 1M+ messages/sec you need: Cassandra or HBase for write-optimized storage, a connection layer (Erlang/BEAM handles millions of concurrent connections per server), and Kafka for async processing. The stateful WebSocket layer is the hardest part to scale.",
      },
    },
    pattern: {
      read_heavy: {
        result: "incorrect",
        feedback: "Messaging is write-dominant. Every message is a write. Reads happen once (delivery) then almost never again. A read-heavy design would add caching layers that don't help here — you can't cache a message before it's sent.",
      },
      write_heavy: {
        result: "correct",
        feedback: "Right. 1.15M messages/sec is a massive write workload. This points to Cassandra or similar LSM-tree-based storage (optimized for writes), message queues for buffering bursts, and append-only log patterns. Read replicas don't help much when your bottleneck is write throughput.",
      },
      balanced: {
        result: "partial",
        feedback: "Closer to write-heavy. Messages are written once and read once (on delivery). After delivery, WhatsApp deletes server copies. The write path is the critical path — message ingestion, ordering, fan-out to group members.",
      },
    },
    consistency: {
      strong: {
        result: "correct",
        feedback: "Correct for message ordering. Out-of-order messages make conversations unreadable. WhatsApp uses sequence numbers per conversation — the server assigns a monotonically increasing ID before acknowledging. This is strong consistency scoped to a conversation, not globally across all conversations.",
      },
      eventual: {
        result: "partial",
        feedback: "Eventual consistency works for some messaging systems but not for ordering guarantees. If messages arrive out of order, the conversation becomes confusing. WhatsApp uses per-conversation sequence numbers to guarantee ordering — a form of strong consistency within a conversation scope.",
      },
    },
    global: {
      "true": {
        result: "correct",
        feedback: "Essential. WhatsApp's largest markets are India (~500M users), Brazil, Indonesia, and Europe. A US-only deployment would give 200-400ms message latency to most users. Regional data centers with GeoDNS routing is the baseline. Messages between regions still need a global backbone.",
      },
      "false": {
        result: "incorrect",
        feedback: "WhatsApp is the dominant messaging app in India, Brazil, Indonesia, and Europe. Single-region means most of their 2B users get unacceptable latency. For a real-time communication product, network latency directly impacts the user experience.",
      },
    },
    budget: {
      low: {
        result: "incorrect",
        feedback: "WhatsApp famously ran lean (32 engineers, Erlang), but their infrastructure cost is still significant at 2B users. Low budget forces compromises on redundancy and global presence that would hurt reliability.",
      },
      medium: {
        result: "correct",
        feedback: "Interestingly correct. WhatsApp is famous for running lean infrastructure. Erlang/BEAM handles millions of concurrent connections per server efficiently. Medium budget with smart architectural choices (like WhatsApp's original approach) beats high-budget over-engineering.",
      },
      high: {
        result: "partial",
        feedback: "High budget works but misses the interesting engineering lesson. WhatsApp ran 450M users on 32 engineers with medium infrastructure spend using Erlang. The architectural insight (BEAM VM for concurrent connections) matters more than budget here.",
      },
    },
    failureTolerance: {
      low: {
        result: "incorrect",
        feedback: "Lost messages are a critical product failure for a messaging app. Low failure tolerance means accepting message loss — unacceptable. WhatsApp uses acknowledgment-based delivery: messages stay on server until the client ACKs receipt. This requires redundant storage and retry logic.",
      },
      high: {
        result: "correct",
        feedback: "Correct. Message delivery guarantees require high failure tolerance: messages stored redundantly until ACKed, connection servers with automatic reconnection, retry queues for failed deliveries, and graceful degradation (queue messages when recipient is offline). Losing a message is worse than showing an error.",
      },
    },
  },

  realWorld: {
    summary: "WhatsApp uses Erlang/BEAM for connection servers — each server handles millions of concurrent WebSocket connections due to BEAM's lightweight process model. Messages are stored in Mnesia (Erlang's built-in DB) temporarily, then moved to persistent storage. After delivery confirmation, server copies are deleted — your phone is the message store.",
    keyInsight: "WhatsApp's E2E encryption means their servers handle encrypted blobs they cannot read. The server is purely a routing and delivery mechanism. This simplifies compliance (they can't produce message content in legal requests) but complicates spam detection and content moderation.",
    techStack: ["Erlang/BEAM", "Mnesia", "FreeBSD", "XMPP (modified)", "Noise Protocol (E2E)"],
    interestingFact: "WhatsApp was acquired by Facebook for $19B in 2014 when it had 55 employees and was processing 50B messages/day. Their infrastructure was 32 engineers running Erlang on commodity hardware. The BEAM VM's 'let it crash' philosophy meant individual process failures never brought down the system.",
    articleSlug: undefined,
  },
}