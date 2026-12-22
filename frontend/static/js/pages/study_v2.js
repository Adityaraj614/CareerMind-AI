(() => {
    const appRoot = document.getElementById("studyV2App");
    if (!appRoot) return;

    const STORAGE_KEY = "careermind_study_v2_prototype_v2";
    const NOW_SEC = Math.floor(Date.now() / 1000);

    const escapeHtml = value =>
        String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    const formatRelativeDate = ts => {
        const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts || 0));
        if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        if (diff < 172800) return "Yesterday";
        return `${Math.floor(diff / 86400)}d ago`;
    };

    const getChatTimeBucket = ts => {
        const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts || 0));
        if (diff < 86400) return "Today";
        if (diff < 172800) return "Yesterday";
        if (diff < 86400 * 7) return "Previous 7 Days";
        return "Previous 30 Days";
    };

    // =========================================================
    // INITIAL FILE-SYSTEM & SAMPLE DATA (Prototype Sample Data)
    // =========================================================

    const createInitialFolders = () => [
        { id: "fld-dl", name: "Deep Learning", parentId: null, modifiedAt: NOW_SEC - 7200, favourite: true },
        { id: "fld-dl-lectures", name: "Lecture Materials", parentId: "fld-dl", modifiedAt: NOW_SEC - 5400, favourite: false },
        { id: "fld-ds", name: "Distributed Systems", parentId: null, modifiedAt: NOW_SEC - 86400, favourite: false },
        { id: "fld-cn", name: "Computer Networks", parentId: null, modifiedAt: NOW_SEC - 86400 * 3, favourite: false },
        { id: "fld-os", name: "Operating Systems", parentId: null, modifiedAt: NOW_SEC - 86400 * 5, favourite: false }
    ];

    const createInitialFiles = () => [
        {
            id: "doc-dl",
            kind: "document",
            typeLabel: "PDF Document",
            name: "Deep Learning & Optimization.pdf",
            parentId: "fld-dl-lectures",
            modifiedAt: NOW_SEC - 7200,
            sizeLabel: "4 pages · 1.8 MB",
            favourite: true,
            tags: ["Backpropagation", "SGD", "Adam"],
            summarySnippet: "Gradient descent variants, chain rule mechanics, vanishing gradients, and adaptive optimizers.",
            pages: [
                {
                    pageNumber: 1,
                    section: "1. Gradient Descent & Loss Landscapes",
                    headings: "Optimization Fundamentals",
                    paragraphs: [
                        "Neural networks learn parameters θ by minimizing an empirical loss function L(θ) over a training dataset. Because deep architectures contain millions of coupled non-linear transformations, closed-form minimization is intractable, making iterative first-order optimization the standard approach.",
                        "In Stochastic Gradient Descent (SGD), parameter updates follow the negative gradient computed on a mini-batch B of size m: θ ← θ − η · ∇L_B(θ), where η is the learning rate. Smaller mini-batches introduce gradient variance that acts as implicit regularization, helping models escape sharp saddle points."
                    ],
                    callout: "Key Insight: Mini-batch SGD balances vectorized GPU throughput with noisy gradient exploration across non-convex loss valleys."
                },
                {
                    pageNumber: 2,
                    section: "2. Backpropagation & Chain Rule Mechanics",
                    headings: "Reverse-Mode Automatic Differentiation",
                    paragraphs: [
                        "Backpropagation computes exact gradients ∂L/∂W^(l) in a single backward pass by reusing intermediate activations cached during the forward pass. Each layer multiplies the incoming upstream sensitivity δ^(l+1) by its local Jacobian before passing sensitivity backward.",
                        "When activation derivatives fall strictly below 1 across many layers (such as saturated sigmoid units), repeated multiplication causes exponential shrinking known as vanishing gradients. ReLU activations, careful Xavier/He initialization, and residual skip connections mitigate this bottleneck."
                    ],
                    callout: "Exam Focus: Distinguish vanishing gradients (early layers stop updating) from exploding gradients (handled with gradient clipping)."
                },
                {
                    pageNumber: 3,
                    section: "3. Momentum & Adaptive Optimizers (Adam)",
                    headings: "Accelerating Ill-Conditioned Ravines",
                    paragraphs: [
                        "Plain SGD oscillates steeply along high-curvature directions while progressing slowly along flat directions. Classical Momentum introduces an exponentially decaying velocity term v_t = βv_(t−1) + ∇L(θ) to smooth oscillations and accelerate consistent slopes.",
                        "Adam combines first-moment tracking (momentum) with second-moment per-parameter variance estimates (RMSProp), applying bias correction during early steps. While Adam converges rapidly in practice, decoupled weight decay (AdamW) is preferred for stronger generalization."
                    ],
                    callout: "Comparison Rule: Use AdamW for transformers and rapid prototyping; tuned SGD + Momentum often yields flatter minima on vision benchmarks."
                },
                {
                    pageNumber: 4,
                    section: "4. Normalization & Generalization Controls",
                    headings: "BatchNorm, LayerNorm & Regularization",
                    paragraphs: [
                        "Internal covariate shift occurs when layer input distributions shift continuously as preceding weights update. Batch Normalization standardizes activations across the mini-batch and applies learnable scale (γ) and shift (β) parameters.",
                        "Layer Normalization instead normalizes across feature dimensions within each single example, making it independent of batch size and ideal for sequence and transformer models."
                    ],
                    callout: "Quick Check: BatchNorm behaves differently during training vs inference (using running statistics); LayerNorm behaves identically."
                }
            ]
        },
        {
            id: "note-dl-linked",
            kind: "note",
            typeLabel: "Personal Note",
            name: "Optimization & Backprop Notes.note",
            parentId: "fld-dl",
            linkedDocId: "doc-dl",
            modifiedAt: NOW_SEC - 3600,
            sizeLabel: "Linked Note",
            favourite: true,
            noteHtml: `
                <h2>Core Optimization Takeaways</h2>
                <p><strong>Goal:</strong> Minimize empirical loss <em>L(θ)</em> reliably without getting trapped in poor generalization regions.</p>
                <ul>
                    <li><strong>SGD + Mini-batches:</strong> Noisy gradients help escape saddle points and scale well on GPU memory.</li>
                    <li><strong>Backpropagation:</strong> Uses reverse-mode chain rule; needs residual links or ReLU to avoid vanishing gradients.</li>
                </ul>
                <blockquote>Always verify whether BatchNorm is in training or eval mode before measuring validation accuracy.</blockquote>
                <table>
                    <thead>
                        <tr><th>Optimizer</th><th>Adaptation</th><th>Best Use Case</th></tr>
                    </thead>
                    <tbody>
                        <tr><td>SGD + Momentum</td><td>Global learning rate + velocity</td><td>CNN generalization</td></tr>
                        <tr><td>AdamW</td><td>Per-parameter variance + decoupled decay</td><td>Transformers &amp; fast convergence</td></tr>
                    </tbody>
                </table>
            `
        },
        {
            id: "mat-dl-exam",
            kind: "ai_material",
            materialKind: "exam_prep",
            typeLabel: "AI Study Material",
            name: "Backprop & AdamW Exam Pack.ai",
            parentId: "fld-dl",
            linkedDocId: "doc-dl",
            modifiedAt: NOW_SEC - 10800,
            sizeLabel: "AI Material",
            favourite: false,
            markdown: `## High-Yield Exam Topics\n\n- **Stochastic Gradient Descent & Noise**: Mini-batch variance prevents sharp-minima overfitting.\n- **Vanishing Gradients**: Caused by repeated sub-unit derivatives; fixed via ReLU, He init, and residual skips.\n\n| Feature | SGD + Momentum | AdamW |\n| --- | --- | --- |\n| Step Scaling | Shared global lr | Per-parameter adaptive |\n| Memory Overhead | 1x velocity buffer | 2x moment buffers |\n\n### Likely Practice Questions\n- Why does Adam converge faster than SGD in ravines?\n- Compare Batch Normalization and Layer Normalization at inference time.`
        },
        {
            id: "doc-raft",
            kind: "document",
            typeLabel: "PDF Document",
            name: "Distributed Consensus & Raft.pdf",
            parentId: "fld-ds",
            modifiedAt: NOW_SEC - 86400,
            sizeLabel: "3 pages · 1.2 MB",
            favourite: false,
            tags: ["Consensus", "Raft", "Fault Tolerance"],
            summarySnippet: "Leader election, replicated logs, quorum intersections, and safety guarantees under partitions.",
            pages: [
                {
                    pageNumber: 1,
                    section: "1. Replicated State Machines",
                    headings: "Why Consensus Matters",
                    paragraphs: [
                        "Replicated state machines keep multiple servers executing the same deterministic sequence of commands so the system survives crash failures. A consensus module guarantees that every server's log agrees on command order even when packets are delayed or nodes restart.",
                        "Raft decomposes consensus into three clear subproblems: leader election, log replication, and safety constraints ensuring committed entries are never lost."
                    ],
                    callout: "Quorum Principle: Any two majorities out of N servers overlap in at least one node, preserving state continuity."
                },
                {
                    pageNumber: 2,
                    section: "2. Leader Election & Randomized Timeouts",
                    headings: "Terms, Heartbeats & Split Votes",
                    paragraphs: [
                        "Time in Raft is divided into monotonically increasing logical terms. Every node starts as a Follower. If a follower receives no AppendEntries heartbeat before its randomized election timeout expires, it transitions to Candidate, increments its term, and sends RequestVote RPCs.",
                        "Because election timeouts are randomized (typically 150ms–300ms), split votes are resolved quickly without requiring a central coordinator."
                    ],
                    callout: "Key Term: At most one leader can be elected in any given term because each server grants at most one vote per term."
                },
                {
                    pageNumber: 3,
                    section: "3. Log Replication & Commitment",
                    headings: "AppendEntries Consistency Check",
                    paragraphs: [
                        "Clients send write commands exclusively to the Leader. The leader appends the command to its local log and issues AppendEntries RPCs in parallel to followers. Once a majority acknowledges the entry, the leader commits it and applies it to its state machine.",
                        "To enforce the Log Matching Property, every AppendEntries RPC includes the index and term of the immediately preceding log entry."
                    ],
                    callout: "Safety Rule: A candidate cannot win an election unless its log is at least as up-to-date as any majority."
                }
            ]
        },
        {
            id: "mat-raft-sheet",
            kind: "revision_sheet",
            materialKind: "revision_sheet",
            typeLabel: "Revision Sheet",
            name: "Raft Quorum & Safety Sheet.sheet",
            parentId: "fld-ds",
            linkedDocId: "doc-raft",
            modifiedAt: NOW_SEC - 92000,
            sizeLabel: "1-page Sheet",
            favourite: false,
            markdown: `## Raft 1-Page Sheet\n\n- **Quorum Overlap**: Two majorities always intersect.\n- **Randomized Timeouts**: Prevent repeated split votes.\n- **Election Restriction**: Log must be at least as complete as majority voters.`
        },
        {
            id: "doc-cn",
            kind: "document",
            typeLabel: "PDF Document",
            name: "Computer Networks & Congestion Control.pdf",
            parentId: "fld-cn",
            modifiedAt: NOW_SEC - 86400 * 3,
            sizeLabel: "2 pages · 940 KB",
            favourite: false,
            tags: ["TCP", "AIMD", "Routing"],
            summarySnippet: "Slow start, AIMD window dynamics, packet loss detection, and OSPF vs BGP routing.",
            pages: [
                {
                    pageNumber: 1,
                    section: "1. Flow Control vs Congestion Control",
                    headings: "Protecting Receiver & Network Buffers",
                    paragraphs: [
                        "Flow control (rwnd) prevents a fast sender from overflowing a specific receiver's buffer. Congestion control (cwnd), by contrast, limits the sender's transmission rate to avoid overwhelming shared intermediate router queues across the network.",
                        "At any instant, the sender's effective window of unacknowledged bytes cannot exceed min(cwnd, rwnd)."
                    ],
                    callout: "Common Mistake: Flow control is end-to-end receiver protection; congestion control is network-wide queue protection."
                },
                {
                    pageNumber: 2,
                    section: "2. Slow Start & AIMD",
                    headings: "Probing Available Bandwidth",
                    paragraphs: [
                        "TCP Slow Start begins with a small cwnd and doubles it every RTT until reaching the slow-start threshold (ssthresh) or detecting loss. Thereafter, Congestion Avoidance switches to Additive Increase Multiplicative Decrease (AIMD): increasing cwnd by roughly 1 MSS per RTT and halving it on triple duplicate ACKs.",
                        "AIMD converges to both high utilization and fairness across competing TCP flows sharing a bottleneck link."
                    ],
                    callout: "Triple Duplicate ACK vs Timeout: 3 dup ACKs trigger Fast Retransmit (halve cwnd); timeout drops cwnd back to 1 MSS."
                }
            ]
        },
        {
            id: "doc-os",
            kind: "document",
            typeLabel: "PDF Document",
            name: "CPU Scheduling & Virtual Memory.pdf",
            parentId: "fld-os",
            modifiedAt: NOW_SEC - 86400 * 5,
            sizeLabel: "2 pages · 1.1 MB",
            favourite: false,
            tags: ["MLFQ", "Paging", "TLB"],
            summarySnippet: "Multi-level feedback queues, TLB translation, and page replacement algorithms.",
            pages: [
                {
                    pageNumber: 1,
                    section: "1. Multi-Level Feedback Queue (MLFQ)",
                    headings: "Balancing Latency & Throughput",
                    paragraphs: [
                        "MLFQ assigns interactive jobs short response times by placing new processes in high-priority queues and demoting CPU-bound jobs that consume their full time quantum.",
                        "Periodic priority boosts prevent starvation of long-running background workloads."
                    ],
                    callout: "Rule of Thumb: Short bursts stay near the top; sustained compute sinks downward until the next priority boost."
                },
                {
                    pageNumber: 2,
                    section: "2. Virtual Memory & Page Replacement",
                    headings: "TLB Hits & LRU Approximation",
                    paragraphs: [
                        "Virtual memory maps per-process virtual pages onto physical frames via multi-level page tables cached in the Translation Lookaside Buffer (TLB).",
                        "Because exact LRU tracking on every memory read is expensive, operating systems approximate LRU using the Clock (Second-Chance) algorithm with a hardware reference bit."
                    ],
                    callout: "Exam Tip: Contrast internal fragmentation (paging) against external fragmentation (variable contiguous segments)."
                }
            ]
        },
        {
            id: "note-standalone-root",
            kind: "note",
            typeLabel: "Personal Note",
            name: "Semester Exam Checklist.note",
            parentId: null,
            linkedDocId: null,
            modifiedAt: NOW_SEC - 14400,
            sizeLabel: "Standalone Note",
            favourite: true,
            noteHtml: `
                <h2>Weekly Exam Preparation Checklist</h2>
                <p>Standalone study note stored directly in the Library root without requiring an attached PDF.</p>
                <ul>
                    <li><strong>Monday:</strong> Review Backpropagation &amp; AdamW tradeoffs.</li>
                    <li><strong>Wednesday:</strong> Trace Raft leader election split-vote recovery.</li>
                    <li><strong>Friday:</strong> Solve TCP AIMD throughput problems.</li>
                </ul>
            `
        },
        {
            id: "sheet-root-formulas",
            kind: "revision_sheet",
            materialKind: "revision_sheet",
            typeLabel: "Revision Sheet",
            name: "Core CS Formulas & Bounds.sheet",
            parentId: null,
            linkedDocId: null,
            modifiedAt: NOW_SEC - 86400 * 2,
            sizeLabel: "Revision Sheet",
            favourite: false,
            markdown: `## Quick Formula Reference\n\n- **Effective TCP Window**: \`min(cwnd, rwnd)\`\n- **Raft Quorum**: \`floor(N / 2) + 1\`\n- **Adam Update**: First & second moment estimates with bias correction.`
        }
    ];

    const createInitialConversations = () => [
        {
            id: "chat-1",
            title: "Vanishing gradients & ReLU intuition",
            docId: "doc-dl",
            timestamp: NOW_SEC - 1800,
            messages: [
                { role: "user", body: "Why does ReLU prevent vanishing gradients compared to sigmoid?" },
                {
                    role: "assistant",
                    title: "Document-Grounded Explanation (Simulated AI)",
                    body: "Deep sigmoid activations have derivatives capped at 0.25, causing repeated multiplication across layers to shrink early-layer gradients exponentially. ReLU maintains a derivative of 1 for positive inputs, preserving gradient magnitude back to early layers.",
                    citation: { doc: "Deep Learning & Optimization.pdf", section: "2. Backpropagation & Chain Rule Mechanics", page: "Page 2" }
                }
            ]
        },
        {
            id: "chat-2",
            title: "AdamW vs SGD generalization",
            docId: "doc-dl",
            timestamp: NOW_SEC - 7200,
            messages: [
                { role: "user", body: "Compare SGD + Momentum and AdamW for transformers vs CNNs." },
                {
                    role: "assistant",
                    title: "Comparison (Simulated AI)",
                    body: "AdamW scales steps per parameter with decoupled weight decay, accelerating convergence on transformers and sparse gradients. Tuned SGD + Momentum frequently settles into flatter minima on CNN vision benchmarks.",
                    citation: { doc: "Deep Learning & Optimization.pdf", section: "3. Momentum & Adaptive Optimizers (Adam)", page: "Page 3" }
                }
            ]
        },
        {
            id: "chat-3",
            title: "Raft split-vote recovery timeouts",
            docId: "doc-raft",
            timestamp: NOW_SEC - 86400 - 3600,
            messages: [
                { role: "user", body: "How do randomized election timeouts resolve Raft split votes?" },
                {
                    role: "assistant",
                    title: "Raft Election Mechanics (Simulated AI)",
                    body: "Each follower picks a random timeout window (150ms–300ms). When a split vote ends without a majority, one candidate almost always times out first in the next round and secures majority votes before peers restart.",
                    citation: { doc: "Distributed Consensus & Raft.pdf", section: "2. Leader Election & Randomized Timeouts", page: "Page 2" }
                }
            ]
        },
        {
            id: "chat-4",
            title: "TCP AIMD fairness & triple dup ACK",
            docId: "doc-cn",
            timestamp: NOW_SEC - 86400 * 4,
            messages: [
                { role: "user", body: "Why does triple duplicate ACK halve cwnd instead of resetting to 1 MSS?" },
                {
                    role: "assistant",
                    title: "Congestion Signals (Simulated AI)",
                    body: "Receiving three duplicate ACKs shows subsequent packets are still reaching the receiver, implying mild congestion rather than total path stall. Halving cwnd relieves queues while keeping pipeline flow active.",
                    citation: { doc: "Computer Networks & Congestion Control.pdf", section: "2. Slow Start & AIMD", page: "Page 2" }
                }
            ]
        },
        {
            id: "chat-5",
            title: "MLFQ starvation & priority boosts",
            docId: "doc-os",
            timestamp: NOW_SEC - 86400 * 14,
            messages: [
                { role: "user", body: "How does MLFQ prevent CPU-bound jobs from starving?" },
                {
                    role: "assistant",
                    title: "Scheduler Fairness (Simulated AI)",
                    body: "MLFQ periodically boosts all processes back to the highest-priority queue after a fixed interval S, guaranteeing long compute jobs still make progress when many short interactive jobs arrive.",
                    citation: { doc: "CPU Scheduling & Virtual Memory.pdf", section: "1. Multi-Level Feedback Queue (MLFQ)", page: "Page 1" }
                }
            ]
        }
    ];

    const LEARNING_MODULES = {
        "doc-dl": {
            beginner: {
                topic: "How Neural Networks Adjust & Learn",
                analogy: "Imagine hiking down a foggy mountain at night. You feel the slope right under your boots (gradient) and take a measured step downhill (learning rate). Momentum is like a heavy rolling ball that refuses to jitter back and forth between canyon walls.",
                terms: [
                    { term: "Loss Function", meaning: "A scoreboard measuring how wrong the model's current predictions are." },
                    { term: "Gradient", meaning: "The direction and steepness of the upward slope; we step in the opposite direction." },
                    { term: "Learning Rate (η)", meaning: "How big each step is. Too large overshoots; too small crawls." }
                ],
                steps: [
                    { label: "Step 1", title: "Forward Guess", text: "Feed a mini-batch of examples through the network and measure the error score." },
                    { label: "Step 2", title: "Blame Assignment (Backprop)", text: "Trace backwards from the error using the chain rule to see how much each weight contributed." },
                    { label: "Step 3", title: "Smart Step (SGD / Adam)", text: "Nudge weights slightly downhill, using momentum or adaptive scaling to stay steady." }
                ],
                takeaways: [
                    "Backpropagation calculates slopes efficiently by reusing cached forward values.",
                    "Vanishing gradients starve early layers of updates; ReLU and skip connections fix this.",
                    "BatchNorm normalizes across examples in a batch; LayerNorm normalizes across features of one example."
                ]
            },
            flashcards: [
                { id: "fc-dl-1", topic: "Optimization", difficulty: "easy", front: "Why does mini-batch SGD introduce gradient noise, and why is it helpful?", back: "Computing gradients on a subset rather than all examples adds variance, which helps escape saddle points and favors flatter minima that generalize better.", page: "Page 1" },
                { id: "fc-dl-2", topic: "Backpropagation", difficulty: "medium", front: "What causes the vanishing gradient problem in deep sigmoid networks?", back: "Repeatedly multiplying derivatives strictly below 1 (sigmoid max derivative is 0.25) shrinks gradient magnitudes exponentially toward zero in early layers.", page: "Page 2" },
                { id: "fc-dl-3", topic: "Optimizers", difficulty: "medium", front: "How does Adam differ from classical Momentum?", back: "Momentum tracks only the exponentially weighted first moment (gradient direction), while Adam tracks both first and second moments (per-parameter variance) with bias correction.", page: "Page 3" },
                { id: "fc-dl-4", topic: "Normalization", difficulty: "hard", front: "Why do Transformers prefer LayerNorm over BatchNorm?", back: "LayerNorm normalizes across features within each token/example independently of batch size, avoiding batch-statistics issues across variable sequence lengths.", page: "Page 4" }
            ],
            mcqs: [
                {
                    id: "mcq-dl-1",
                    topic: "Backpropagation",
                    difficulty: "easy",
                    question: "Which mechanism primarily enables backpropagation to compute all weight gradients in a single backward sweep?",
                    options: ["Random weight restarts", "Caching forward-pass activations for the chain rule", "Increasing batch size to infinity", "Removing activation functions"],
                    correctIndex: 1,
                    explanation: "Forward activations are cached during the forward pass so local Jacobians can be evaluated immediately in reverse order."
                },
                {
                    id: "mcq-dl-2",
                    topic: "Optimizers",
                    difficulty: "medium",
                    question: "What advantage does decoupled weight decay (AdamW) provide over standard L2 regularization inside Adam?",
                    options: ["Eliminates all hyperparameters", "Separates weight shrinkage from adaptive gradient variance scaling", "Runs without storing gradients", "Always doubles batch throughput"],
                    correctIndex: 1,
                    explanation: "Standard L2 mixes decay into the gradient, distorting Adam's second-moment scaling; AdamW applies decay directly to weights."
                },
                {
                    id: "mcq-dl-3",
                    topic: "Normalization",
                    difficulty: "hard",
                    question: "During inference, how does Batch Normalization behave compared to training?",
                    options: ["It drops 50% of neurons", "It switches to stored running mean and variance statistics", "It recalculates gradients per sample", "It behaves identically to LayerNorm"],
                    correctIndex: 1,
                    explanation: "Inference often runs on single samples (batch=1), so BatchNorm relies on running population estimates gathered during training."
                }
            ],
            written: [
                {
                    id: "wr-dl-1",
                    marks: "3-Mark Short Answer",
                    topic: "Backpropagation",
                    difficulty: "medium",
                    prompt: "Explain why ReLU and residual skip connections mitigate vanishing gradients compared to deep sigmoid stacks.",
                    rubric: ["Mention sigmoid derivative saturation (<= 0.25)", "Explain ReLU derivative = 1 for x > 0", "Note direct gradient highway in residual x + F(x)"],
                    modelAnswer: "Deep sigmoid stacks multiply derivatives capped at 0.25 across layers, shrinking early-layer gradients exponentially. ReLU maintains a unit derivative (= 1) for positive activations, while residual skip connections (x + F(x)) create an additive identity path allowing gradients to flow unimpeded to earlier layers."
                }
            ]
        },
        "doc-raft": {
            beginner: {
                topic: "Agreeing Across Unreliable Computers",
                analogy: "Think of 5 editors collaborating on one notebook over spotty walkie-talkies. Instead of everyone scribbling at once, they elect one Captain per term. A note becomes permanent only once at least 3 editors write it down.",
                terms: [
                    { term: "Term", meaning: "A numbered leadership era that prevents outdated leaders from causing split decisions." },
                    { term: "Quorum", meaning: "A strict majority of nodes; any two quorums share at least one overlapping node." }
                ],
                steps: [
                    { label: "Step 1", title: "Heartbeat Check", text: "Followers wait for periodic pings from the Leader." },
                    { label: "Step 2", title: "Randomized Election", text: "If a follower times out first, it starts a new term and asks peers for votes." },
                    { label: "Step 3", title: "Majority Commit", text: "The Leader copies writes to followers; majority confirmation commits the entry." }
                ],
                takeaways: [
                    "Randomized timeouts prevent perpetual election ties.",
                    "Quorum intersection guarantees the new leader's log preserves all committed history."
                ]
            },
            flashcards: [
                { id: "fc-raft-1", topic: "Election", difficulty: "easy", front: "How does Raft prevent split votes from repeating endlessly?", back: "Each node chooses a randomized election timeout (e.g., 150–300ms), making one candidate very likely to request votes before peers start competing.", page: "Page 2" }
            ],
            mcqs: [
                {
                    id: "mcq-raft-1",
                    topic: "Quorum",
                    difficulty: "easy",
                    question: "In a 5-node Raft cluster, what is the minimum quorum required to commit a log entry?",
                    options: ["2 nodes", "3 nodes", "4 nodes", "5 nodes"],
                    correctIndex: 1,
                    explanation: "A strict majority of 5 nodes is floor(5/2) + 1 = 3 nodes."
                }
            ],
            written: [
                {
                    id: "wr-raft-1",
                    marks: "5-Mark Answer",
                    topic: "Log Replication",
                    difficulty: "medium",
                    prompt: "Describe how AppendEntries detects and repairs an inconsistent follower log after a leader crash.",
                    rubric: ["Mention prevLogIndex and prevLogTerm consistency check", "Explain rejection & decrementing nextIndex", "Note overwriting uncommitted divergent follower entries"],
                    modelAnswer: "Each AppendEntries RPC carries prevLogIndex and prevLogTerm. If the follower lacks a matching entry at that slot, it rejects the RPC; the leader decrements nextIndex for that follower until they agree on a matching prefix, then overwrites any divergent uncommitted entries."
                }
            ]
        }
    };

    // =========================================================
    // STATE MANAGEMENT
    // =========================================================

    const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;
    const THEME_STORAGE_KEY = "careermind_study_v2_theme";
    const DRAFT_STORAGE_KEY = "careermind_study_v2_recovery_draft";

    const DEFAULT_NOTE_PREFS = () => ({
        mode: "notebook",
        style: "ruled",
        spacing: "normal",
        lineColor: "slate",
        leftMargin: true,
        bg: "white",
        size: "a4"
    });

    const createDefaultState = () => ({
        destination: "library",
        aiMode: "tutor",
        practiceMode: "beginner",
        practiceTopic: "all",
        practiceDifficulty: "all",
        sidebarCollapsed: false,
        explorer: {
            currentFolderId: null,
            viewMode: "icon", // "icon" | "details"
            sortBy: "name_asc",
            typeFilter: "all",
            search: ""
        },
        folders: createInitialFolders(),
        files: createInitialFiles(),
        activeDocId: null,
        activeNoteId: null,
        reader: {
            page: 1,
            zoom: 100,
            zoomMode: "custom",
            showThumbs: true,
            appearance: "night",
            annotationsOpen: false,
            annFilter: "all"
        },
        annotationsByDoc: {
            "doc-dl": {
                bookmarks: [{ id: "bm-dl-2", page: 2, text: "", label: "Page 2 · Backpropagation & Chain Rule Mechanics", createdAt: NOW_SEC - 3000 }],
                highlights: [{ id: "hl-dl-2", page: 2, color: "green", text: "repeated multiplication causes exponential shrinking known as vanishing gradients", startOffset: null, endOffset: null, createdAt: NOW_SEC - 2400 }],
                comments: []
            }
        },
        layout: {
            preset: "pdf-only",
            showReader: true,
            showNotes: false,
            readerAiOpen: false,
            focusedReading: false,
            keepNotesOpen: false,
            readerPct: 55,
            aiColPct: 42,
            aiRowPct: 40,
            mobilePane: "reader",
            focusedChat: false
        },
        savedSession: null,
        tutor: {
            activeChatId: "chat-1",
            action: "explain",
            draft: "",
            attachedSelection: "",
            attachedPage: null,
            conversations: createInitialConversations()
        },
        materialStudio: {
            kind: "summary",
            depth: "balanced",
            scope: "full",
            editing: false,
            previewTitle: "",
            previewMarkdown: ""
        },
        practiceProgress: {
            flashcardIndex: 0,
            flipped: false,
            masteredIds: [],
            quizSelections: {},
            quizChecked: false
        }
    });

    let pendingResumeSession = null;
    let pendingRecoveryDraft = null;

    const normalizeNoteRecord = note => {
        if (!note || note.kind !== "note") return note;
        return {
            ...note,
            pagePrefs: { ...DEFAULT_NOTE_PREFS(), ...(note.pagePrefs || {}) },
            cornell: {
                cuesHtml: note.cornell?.cuesHtml || "",
                summaryHtml: note.cornell?.summaryHtml || ""
            }
        };
    };

    const normalizeAnnotationsMap = rawMap => {
        const out = {};
        Object.keys(rawMap || {}).forEach(docId => {
            const entry = rawMap[docId] || {};
            const rawBms = Array.isArray(entry.bookmarks) ? entry.bookmarks : [];
            const bookmarks = rawBms.map((b, idx) =>
                typeof b === "number"
                    ? { id: `bm-${docId}-${b}-${idx}`, page: b, text: "", label: `Page ${b}`, createdAt: NOW_SEC }
                    : { id: b.id || `bm-${docId}-${idx}`, page: Number(b.page || 1), text: b.text || "", label: b.label || `Page ${b.page || 1}`, createdAt: b.createdAt || NOW_SEC }
            );
            const rawHls = Array.isArray(entry.highlights) ? entry.highlights : [];
            const highlights = rawHls.map((h, idx) => ({
                id: h.id || `hl-${docId}-${idx}`,
                page: Number(h.page || 1),
                color: h.color || "green",
                text: h.text || "",
                startOffset: typeof h.startOffset === "number" ? h.startOffset : null,
                endOffset: typeof h.endOffset === "number" ? h.endOffset : null,
                createdAt: h.createdAt || NOW_SEC
            }));
            const rawCmts = Array.isArray(entry.comments) ? entry.comments : [];
            const comments = rawCmts.map((c, idx) => ({
                id: c.id || `cmt-${docId}-${idx}`,
                page: Number(c.page || 1),
                text: c.text || "",
                comment: c.comment || "",
                startOffset: typeof c.startOffset === "number" ? c.startOffset : null,
                endOffset: typeof c.endOffset === "number" ? c.endOffset : null,
                xPct: typeof c.xPct === "number" ? c.xPct : 92,
                yPct: typeof c.yPct === "number" ? c.yPct : Math.min(82, 16 + ((idx * 10) % 64)),
                createdAt: c.createdAt || NOW_SEC
            }));
            out[docId] = { bookmarks, highlights, comments };
        });
        return out;
    };

    const loadSavedState = () => {
        const base = createDefaultState();
        let savedTheme = null;
        try {
            savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
        } catch {
            savedTheme = null;
        }
        try {
            const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
            if (rawDraft) {
                const parsedDraft = JSON.parse(rawDraft);
                if (parsedDraft && typeof parsedDraft === "object" && (parsedDraft.activeDocId || parsedDraft.activeNoteId)) {
                    pendingRecoveryDraft = parsedDraft;
                }
            }
        } catch {
            pendingRecoveryDraft = null;
        }

        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                if (savedTheme === "day" || savedTheme === "night") base.reader.appearance = savedTheme;
                base.files = base.files.map(normalizeNoteRecord);
                return base;
            }
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") return base;

            const savedSess = parsed.savedSession;
            if (
                savedSess &&
                typeof savedSess.timestamp === "number" &&
                (Date.now() - savedSess.timestamp) < SESSION_MAX_AGE_MS &&
                (savedSess.activeDocId || savedSess.activeNoteId)
            ) {
                pendingResumeSession = savedSess;
            }

            const mergedAnnotations = normalizeAnnotationsMap({ ...base.annotationsByDoc, ...(parsed.annotationsByDoc || {}) });
            const parsedLayout = parsed.layout || {};
            const keepNotes = Boolean(parsedLayout.keepNotesOpen);
            const resolvedAppearance = (savedTheme === "day" || savedTheme === "night")
                ? savedTheme
                : (parsed.reader?.appearance === "day" ? "day" : "night");

            return {
                ...base,
                ...parsed,
                files: (Array.isArray(parsed.files) ? parsed.files : base.files).map(normalizeNoteRecord),
                activeDocId: null,
                activeNoteId: null,
                explorer: { ...base.explorer, ...(parsed.explorer || {}) },
                reader: {
                    ...base.reader,
                    ...(parsed.reader || {}),
                    appearance: resolvedAppearance,
                    annotationsOpen: false
                },
                layout: {
                    ...base.layout,
                    ...parsedLayout,
                    showReader: true,
                    showNotes: keepNotes,
                    readerAiOpen: false,
                    focusedReading: false,
                    preset: keepNotes ? "split" : "pdf-only",
                    readerPct: Math.max(28, Math.min(72, Number(parsedLayout.readerPct || 55))),
                    aiColPct: Math.max(28, Math.min(58, Number(parsedLayout.aiColPct || 42))),
                    aiRowPct: Math.max(25, Math.min(60, Number(parsedLayout.aiRowPct || 40)))
                },
                tutor: { ...base.tutor, ...(parsed.tutor || {}) },
                materialStudio: { ...base.materialStudio, ...(parsed.materialStudio || {}) },
                practiceProgress: { ...base.practiceProgress, ...(parsed.practiceProgress || {}) },
                annotationsByDoc: mergedAnnotations
            };
        } catch {
            return base;
        }
    };

    let state = loadSavedState();
    let v1SessionsMirrored = [];
    let selectedKeys = new Set(); // "folder:<id>" | "file:<id>"
    let lastSelectedKey = null;
    let dragPayload = null;
    let saveFeedbackTimer = null;
    let draftTimer = null;
    let toastTimer = null;
    let pendingPdfSelection = null;
    let pendingNotesSelectionText = "";
    let pendingNotesRange = null;
    let pendingNotesAiResult = null;
    let activeFindMatches = [];
    let activeFindIndex = -1;
    let findScope = "all";
    let isPlacingComment = false;
    let activeCommentPinId = null;
    let readerIntersectionObserver = null;
    let thumbIntersectionObserver = null;
    let scrollRafPending = false;
    const dirtyFlags = { notes: false, highlights: false, bookmarks: false, comments: false, prefs: false };
    const noteHistory = {};
    const livePdfRuntime = {}; // In-memory PDF.js docs, objectUrls, extractedPages per docId

    const hasUnsavedChanges = () => Object.values(dirtyFlags).some(Boolean);

    const clearDirtyFlags = () => {
        Object.keys(dirtyFlags).forEach(k => { dirtyFlags[k] = false; });
        updateUnsavedUi();
    };

    const updateUnsavedUi = () => {
        const dirty = hasUnsavedChanges();
        const dot = document.getElementById("v2UnsavedDot");
        const saveBtn = document.getElementById("v2ToolbarSaveBtn");
        const pill = document.getElementById("v2GlobalSaveStatus");
        if (dot) dot.hidden = !dirty;
        if (saveBtn) {
            saveBtn.classList.toggle("is-active", dirty);
            saveBtn.setAttribute("data-tooltip", dirty ? "Save pending changes (Ctrl+S)" : "Save workspace (Ctrl+S)");
        }
        if (pill && !pill.classList.contains("is-saving") && !pill.classList.contains("is-failed")) {
            if (dirty) {
                pill.classList.remove("is-saved");
                pill.classList.add("is-unsaved");
                pill.textContent = "Unsaved";
                pill.hidden = false;
            } else if (!pill.classList.contains("is-saved")) {
                pill.hidden = true;
            }
        }
    };

    const writeCrashRecoveryDraft = () => {
        if (!hasUnsavedChanges()) return;
        try {
            const payload = {
                timestamp: Date.now(),
                activeDocId: state.activeDocId,
                activeNoteId: state.activeNoteId,
                readerPage: state.reader.page,
                dirtyFlags: { ...dirtyFlags },
                noteDrafts: state.files
                    .filter(f => f.kind === "note")
                    .map(n => ({ id: n.id, name: n.name, linkedDocId: n.linkedDocId, noteHtml: n.noteHtml, cornell: n.cornell, pagePrefs: n.pagePrefs, parentId: n.parentId, modifiedAt: n.modifiedAt })),
                annotationsByDoc: state.annotationsByDoc
            };
            localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
        } catch {
            // Best-effort crash-recovery draft only
        }
    };

    const clearCrashRecoveryDraft = () => {
        pendingRecoveryDraft = null;
        try {
            localStorage.removeItem(DRAFT_STORAGE_KEY);
        } catch {
            // Ignore
        }
    };

    const markWorkspaceDirty = (section = "notes") => {
        if (section in dirtyFlags) dirtyFlags[section] = true;
        else dirtyFlags.notes = true;
        updateUnsavedUi();
        window.clearTimeout(draftTimer);
        draftTimer = window.setTimeout(writeCrashRecoveryDraft, 500);
    };

    let pdfJsPromise = null;
    const ensurePdfJsLoaded = () => {
        if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
        if (pdfJsPromise) return pdfJsPromise;
        pdfJsPromise = new Promise(resolve => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
            script.async = true;
            const timer = window.setTimeout(() => resolve(null), 5000);
            script.onload = () => {
                window.clearTimeout(timer);
                if (window.pdfjsLib) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
                        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
                    resolve(window.pdfjsLib);
                } else {
                    resolve(null);
                }
            };
            script.onerror = () => {
                window.clearTimeout(timer);
                resolve(null);
            };
            document.head.appendChild(script);
        });
        return pdfJsPromise;
    };

    // Helpers
    const getAllFiles = () => [...state.files, ...v1SessionsMirrored];
    const getDocumentFiles = () => getAllFiles().filter(f => f.kind === "document");
    const getNoteFiles = () => state.files.filter(f => f.kind === "note");
    const isWorkspaceEmpty = () => !state.activeDocId && !state.activeNoteId;

    const getActiveDocument = () => {
        if (!state.activeDocId) {
            return {
                id: "empty-doc",
                name: "No PDF Selected",
                kind: "document",
                pages: [{ pageNumber: 1, section: "No PDF Selected", headings: "Standalone Note Mode", paragraphs: ["Open any PDF from Library or upload a document to view pages alongside your notes."], callout: "" }],
                tags: []
            };
        }
        return (
            getDocumentFiles().find(d => d.id === state.activeDocId) || {
                id: "empty-doc",
                name: "Document Unavailable",
                kind: "document",
                pages: [{ pageNumber: 1, section: "Unavailable", headings: "Document not found", paragraphs: ["Please reopen or re-upload this document from Library."], callout: "" }],
                tags: []
            }
        );
    };

    const getAiContextDocument = () =>
        (state.activeDocId && getDocumentFiles().find(d => d.id === state.activeDocId)) ||
        getDocumentFiles()[0] ||
        getActiveDocument();

    const getActiveNoteFile = (createIfMissing = true) => {
        let note = state.activeNoteId ? state.files.find(f => f.id === state.activeNoteId && f.kind === "note") : null;
        if (!note && state.activeDocId) {
            note = state.files.find(f => f.kind === "note" && f.linkedDocId === state.activeDocId) || null;
        }
        if (!note && createIfMissing) {
            const hasDoc = Boolean(state.activeDocId);
            const doc = hasDoc ? getActiveDocument() : null;
            const stem = doc ? doc.name.replace(/\.[^/.]+$/, "") : "Untitled Study";
            note = normalizeNoteRecord({
                id: `note-${Date.now()}`,
                kind: "note",
                typeLabel: "Personal Note",
                name: `${stem} Notes.note`,
                parentId: doc?.parentId ?? null,
                linkedDocId: doc ? doc.id : null,
                modifiedAt: Math.floor(Date.now() / 1000),
                sizeLabel: doc ? "Linked Note" : "Standalone Note",
                favourite: false,
                noteHtml: doc
                    ? `<p>Study notes for <strong>${escapeHtml(doc.name)}</strong>.</p>`
                    : `<p>Start writing structured study notes here.</p>`
            });
            state.files.unshift(note);
        }
        if (note) state.activeNoteId = note.id;
        return note;
    };

    const getDocHistory = noteId => {
        if (!noteHistory[noteId]) {
            const note = state.files.find(f => f.id === noteId && f.kind === "note") || getActiveNoteFile();
            noteHistory[noteId] = { undo: [note?.noteHtml || ""], redo: [] };
        }
        return noteHistory[noteId];
    };

    const getAnnotationsForDoc = docId => {
        if (!state.annotationsByDoc[docId]) {
            state.annotationsByDoc[docId] = { bookmarks: [], highlights: [], comments: [] };
        }
        const entry = state.annotationsByDoc[docId];
        if (!Array.isArray(entry.bookmarks)) entry.bookmarks = [];
        if (!Array.isArray(entry.highlights)) entry.highlights = [];
        if (!Array.isArray(entry.comments)) entry.comments = [];
        return entry;
    };

    const getLearningPackForDoc = docId =>
        LEARNING_MODULES[docId] || LEARNING_MODULES["doc-dl"];

    const showToast = message => {
        const toast = document.getElementById("v2Toast");
        if (!toast) return;
        toast.textContent = message;
        toast.hidden = false;
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { toast.hidden = true; }, 2600);
    };

    const setSaveIndicator = status => {
        const pill = document.getElementById("v2GlobalSaveStatus");
        if (!pill) return;
        pill.classList.remove("is-saved", "is-saving", "is-unsaved", "is-failed");
        window.clearTimeout(saveFeedbackTimer);
        if (status === "saving") {
            pill.classList.add("is-saving");
            pill.textContent = "Saving...";
            pill.hidden = false;
        } else if (status === "unsaved") {
            pill.classList.add("is-unsaved");
            pill.textContent = "Unsaved";
            pill.hidden = false;
        } else if (status === "failed") {
            pill.classList.add("is-failed");
            pill.textContent = "Save Failed";
            pill.hidden = false;
        } else if (status === "saved") {
            pill.classList.add("is-saved");
            pill.textContent = "Saved";
            pill.hidden = false;
            saveFeedbackTimer = window.setTimeout(() => {
                if (!hasUnsavedChanges()) {
                    pill.classList.remove("is-saved");
                    pill.hidden = true;
                }
            }, 2400);
        } else {
            pill.hidden = true;
        }
    };

    const readCommittedSnapshot = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    };

    // Persist Library / AI / layout UI changes WITHOUT silently committing unsaved Study Workspace edits
    const persistNonWorkspaceState = () => {
        try {
            const committed = readCommittedSnapshot();
            let filesToWrite = state.files;
            let annotationsToWrite = state.annotationsByDoc;
            let savedSessToWrite = state.savedSession;

            if (hasUnsavedChanges() && committed) {
                const committedNotesById = new Map((committed.files || []).filter(f => f.kind === "note").map(n => [n.id, n]));
                const nonNotes = state.files.filter(f => f.kind !== "note");
                const committedNotes = Array.from(committedNotesById.values());
                filesToWrite = [...nonNotes, ...committedNotes];
                annotationsToWrite = committed.annotationsByDoc || state.annotationsByDoc;
                savedSessToWrite = committed.savedSession ?? state.savedSession;
            }

            const toStore = {
                ...state,
                files: filesToWrite,
                annotationsByDoc: annotationsToWrite,
                savedSession: savedSessToWrite
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
        } catch (err) {
            console.warn("Unable to persist Library/AI state:", err);
        }
    };

    // Coordinated manual save for ALL pending Study Workspace changes (Notes, Highlights, Bookmarks, Comments, Prefs, Session)
    const persistStateNow = (announce = false) => {
        setSaveIndicator("saving");
        const failedParts = [];

        if (state.activeDocId || state.activeNoteId) {
            const doc = state.activeDocId ? getActiveDocument() : null;
            const note = state.activeNoteId ? state.files.find(f => f.id === state.activeNoteId) : null;
            state.savedSession = {
                timestamp: Date.now(),
                activeDocId: state.activeDocId,
                activeNoteId: state.activeNoteId,
                readerPage: state.reader.page,
                docName: doc ? doc.name : "",
                noteName: note ? note.name.replace(/\.note$/i, "") : ""
            };
        }

        // Validate each workspace subsystem before committing
        try {
            JSON.stringify(state.files.filter(f => f.kind === "note"));
        } catch {
            failedParts.push("Personal Notes");
        }
        try {
            JSON.stringify(state.annotationsByDoc);
        } catch {
            failedParts.push("Highlights, Bookmarks & Comments");
        }

        if (failedParts.length > 0) {
            setSaveIndicator("failed");
            showToast(`Save Failed for: ${failedParts.join(", ")}.`);
            return false;
        }

        try {
            const serialized = JSON.stringify(state);
            localStorage.setItem(STORAGE_KEY, serialized);
            const verifyRaw = localStorage.getItem(STORAGE_KEY);
            if (!verifyRaw) {
                throw new Error("Verification read-back returned empty.");
            }
            clearDirtyFlags();
            clearCrashRecoveryDraft();
            setSaveIndicator("saved");
            if (announce) showToast("Workspace changes saved.");
            return true;
        } catch (err) {
            console.warn("Manual workspace save failed:", err);
            setSaveIndicator("failed");
            showToast("Save Failed: browser storage rejected or ran out of quota. Unsaved changes are still in memory.");
            return false;
        }
    };

    const scheduleAutoSave = () => {
        persistNonWorkspaceState();
    };

    const discardUnsavedWorkspaceChanges = () => {
        const committed = readCommittedSnapshot();
        if (committed) {
            const committedNotes = (committed.files || []).filter(f => f.kind === "note").map(normalizeNoteRecord);
            const nonNotes = state.files.filter(f => f.kind !== "note");
            state.files = [...nonNotes, ...committedNotes];
            state.annotationsByDoc = normalizeAnnotationsMap(committed.annotationsByDoc || {});
        } else {
            state.files = createInitialFiles().map(normalizeNoteRecord);
            state.annotationsByDoc = normalizeAnnotationsMap(createDefaultState().annotationsByDoc);
        }
        clearDirtyFlags();
        clearCrashRecoveryDraft();
    };

    const confirmUnsavedBeforeAction = (actionLabel, onProceed) => {
        if (!hasUnsavedChanges()) {
            onProceed();
            return;
        }
        const wrap = document.createElement("div");
        wrap.innerHTML = `<p class="v2-modal-note">You have unsaved Study Workspace changes (${Object.keys(dirtyFlags).filter(k => dirtyFlags[k]).join(", ")}). Save before ${escapeHtml(actionLabel)}?</p>`;
        const footer = document.querySelector("#v2DialogModalBackdrop .v2-modal-actions");
        const discardBtn = document.createElement("button");
        discardBtn.type = "button";
        discardBtn.className = "v2-btn-secondary v2-danger-btn";
        discardBtn.textContent = "Discard Changes";
        discardBtn.addEventListener("click", () => {
            discardBtn.remove();
            closeDialogModal();
            discardUnsavedWorkspaceChanges();
            onProceed();
        });
        footer?.insertBefore(discardBtn, document.getElementById("v2DialogConfirmBtn"));

        const cleanupDiscard = () => discardBtn.remove();
        document.getElementById("v2DialogCancelBtn")?.addEventListener("click", cleanupDiscard, { once: true });
        document.getElementById("v2DialogCancelFooterBtn")?.addEventListener("click", cleanupDiscard, { once: true });

        openDialogModal({
            title: "Unsaved Workspace Changes",
            bodyEl: wrap,
            confirmLabel: "Save & Continue",
            onConfirm: () => {
                cleanupDiscard();
                const ok = persistStateNow(true);
                if (!ok) return false;
                onProceed();
                return true;
            }
        });
    };

    // =========================================================
    // CUSTOM MODAL & CONTEXT MENU INFRASTRUCTURE
    // =========================================================

    const closeContextMenu = () => {
        const menu = document.getElementById("v2ContextMenu");
        if (menu) {
            menu.hidden = true;
            menu.replaceChildren();
        }
    };

    const openContextMenu = (x, y, entries) => {
        const menu = document.getElementById("v2ContextMenu");
        if (!menu) return;
        menu.replaceChildren();
        entries.forEach(entry => {
            if (entry.separator) {
                const sep = document.createElement("div");
                sep.className = "v2-menu-sep";
                menu.appendChild(sep);
                return;
            }
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `v2-menu-option${entry.danger ? " is-danger" : ""}`;
            btn.innerHTML = `<span>${escapeHtml(entry.label)}</span>${entry.hint ? `<small>${escapeHtml(entry.hint)}</small>` : ""}`;
            btn.addEventListener("click", evt => {
                evt.stopPropagation();
                closeContextMenu();
                entry.onSelect();
            });
            menu.appendChild(btn);
        });
        menu.hidden = false;
        const maxLeft = Math.max(8, window.innerWidth - 224);
        const maxTop = Math.max(8, window.innerHeight - 280);
        menu.style.left = `${Math.min(x, maxLeft)}px`;
        menu.style.top = `${Math.min(y, maxTop)}px`;
    };

    let activeDialogConfirm = null;
    const openDialogModal = ({ title, bodyEl, confirmLabel = "Confirm", danger = false, onConfirm }) => {
        const backdrop = document.getElementById("v2DialogModalBackdrop");
        const titleEl = document.getElementById("v2DialogTitle");
        const bodyHost = document.getElementById("v2DialogBody");
        const confirmBtn = document.getElementById("v2DialogConfirmBtn");

        titleEl.textContent = title;
        bodyHost.replaceChildren(bodyEl);
        confirmBtn.textContent = confirmLabel;
        confirmBtn.className = danger ? "v2-btn-secondary v2-danger-btn" : "v2-btn-accent";
        activeDialogConfirm = () => {
            const shouldClose = onConfirm();
            if (shouldClose !== false) {
                backdrop.hidden = true;
                activeDialogConfirm = null;
            }
        };
        backdrop.hidden = false;
    };

    const closeDialogModal = () => {
        document.getElementById("v2DialogModalBackdrop").hidden = true;
        activeDialogConfirm = null;
    };

    // =========================================================
    // SIDEBAR & NAVIGATION + PREVIOUS CHATS
    // =========================================================

    const renderPreviousChats = () => {
        const list = document.getElementById("v2ChatHistoryList");
        if (!list) return;
        list.replaceChildren();

        const groupsOrder = ["Today", "Yesterday", "Previous 7 Days", "Previous 30 Days"];
        const grouped = { Today: [], Yesterday: [], "Previous 7 Days": [], "Previous 30 Days": [] };

        [...state.tutor.conversations]
            .sort((a, b) => b.timestamp - a.timestamp)
            .forEach(conv => {
                const bucket = getChatTimeBucket(conv.timestamp);
                grouped[bucket].push(conv);
            });

        let totalRendered = 0;
        groupsOrder.forEach(groupName => {
            const items = grouped[groupName];
            if (!items.length) return;
            totalRendered += items.length;

            const groupHead = document.createElement("div");
            groupHead.className = "v2-chat-group-label";
            groupHead.textContent = groupName;
            list.appendChild(groupHead);

            items.forEach(conv => {
                const row = document.createElement("div");
                row.className = `v2-chat-row${conv.id === state.tutor.activeChatId && state.destination === "ai" && state.aiMode === "tutor" ? " is-active" : ""}`;

                const openBtn = document.createElement("button");
                openBtn.type = "button";
                openBtn.className = "v2-chat-open-btn";
                openBtn.title = conv.title;
                openBtn.textContent = conv.title;
                openBtn.addEventListener("click", () => {
                    state.tutor.activeChatId = conv.id;
                    if (conv.docId && getDocumentFiles().some(d => d.id === conv.docId)) {
                        state.activeDocId = conv.docId;
                    }
                    navigateTo("ai", "tutor");
                });

                const moreBtn = document.createElement("button");
                moreBtn.type = "button";
                moreBtn.className = "v2-chat-more-btn";
                moreBtn.title = "Conversation options";
                moreBtn.textContent = "⋯";
                moreBtn.addEventListener("click", evt => {
                    evt.stopPropagation();
                    const rect = moreBtn.getBoundingClientRect();
                    showChatContextMenu(rect.right, rect.bottom + 4, conv);
                });

                row.addEventListener("contextmenu", evt => {
                    evt.preventDefault();
                    showChatContextMenu(evt.clientX, evt.clientY, conv);
                });

                row.append(openBtn, moreBtn);
                list.appendChild(row);
            });
        });

        if (totalRendered === 0) {
            const empty = document.createElement("div");
            empty.className = "v2-chat-group-label";
            empty.textContent = "No previous AI Tutor chats";
            list.appendChild(empty);
        }
    };

    const showChatContextMenu = (x, y, conv) => {
        openContextMenu(x, y, [
            {
                label: "Open Conversation",
                onSelect: () => {
                    state.tutor.activeChatId = conv.id;
                    navigateTo("ai", "tutor");
                }
            },
            {
                label: "Rename Conversation",
                onSelect: () => {
                    const wrap = document.createElement("div");
                    const input = document.createElement("input");
                    input.type = "text";
                    input.className = "v2-modal-input";
                    input.value = conv.title;
                    wrap.appendChild(input);
                    openDialogModal({
                        title: "Rename Chat",
                        bodyEl: wrap,
                        confirmLabel: "Save Name",
                        onConfirm: () => {
                            const next = input.value.trim();
                            if (!next) return false;
                            conv.title = next;
                            renderPreviousChats();
                            mountActiveTutorView();
                            scheduleAutoSave();
                            return true;
                        }
                    });
                    window.setTimeout(() => input.focus(), 20);
                }
            },
            { separator: true },
            {
                label: "Delete Conversation",
                danger: true,
                onSelect: () => {
                    const msg = document.createElement("p");
                    msg.className = "v2-modal-note";
                    msg.textContent = `Delete conversation "${conv.title}" from Previous Chats?`;
                    openDialogModal({
                        title: "Delete Conversation",
                        bodyEl: msg,
                        confirmLabel: "Delete",
                        danger: true,
                        onConfirm: () => {
                            state.tutor.conversations = state.tutor.conversations.filter(c => c.id !== conv.id);
                            if (state.tutor.activeChatId === conv.id) {
                                state.tutor.activeChatId = state.tutor.conversations[0]?.id || null;
                            }
                            renderPreviousChats();
                            mountActiveTutorView();
                            scheduleAutoSave();
                            showToast("Deleted conversation locally.");
                            return true;
                        }
                    });
                }
            }
        ]);
    };

    const syncNavigationUI = () => {
        appRoot.dataset.destination = state.destination;
        appRoot.dataset.sidebarCollapsed = String(state.sidebarCollapsed);
        appRoot.classList.toggle("is-focused-chat", Boolean(state.layout.focusedChat));
        appRoot.classList.toggle("is-focused-reading", Boolean(state.layout.focusedReading && state.destination === "workspace" && !isWorkspaceEmpty()));

        const collapseBtn = document.getElementById("v2ToggleSidebarBtn");
        if (collapseBtn) {
            collapseBtn.setAttribute("aria-label", state.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar");
            collapseBtn.title = state.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar";
        }

        document.querySelectorAll("[data-v2-dest]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.v2Dest === state.destination);
        });

        document.querySelectorAll("[data-v2-ai-mode]").forEach(btn => {
            btn.classList.toggle("is-active", state.destination === "ai" && btn.dataset.v2AiMode === state.aiMode);
        });

        document.querySelectorAll("[data-v2-ai-tab]").forEach(tab => {
            const active = tab.dataset.v2AiTab === state.aiMode;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", String(active));
        });

        document.getElementById("v2ViewLibrary")?.classList.toggle("is-active", state.destination === "library");
        document.getElementById("v2ViewWorkspace")?.classList.toggle("is-active", state.destination === "workspace");
        document.getElementById("v2ViewAi")?.classList.toggle("is-active", state.destination === "ai");

        document.getElementById("v2AiPanelTutor")?.classList.toggle("is-active", state.aiMode === "tutor");
        document.getElementById("v2AiPanelMaterials")?.classList.toggle("is-active", state.aiMode === "materials");
        document.getElementById("v2AiPanelPractice")?.classList.toggle("is-active", state.aiMode === "practice");

        const workspaceEmpty = isWorkspaceEmpty();
        const activeDoc = state.activeDocId ? getActiveDocument() : null;
        const activeNote = state.activeNoteId ? state.files.find(f => f.id === state.activeNoteId) : null;
        const aiDoc = getAiContextDocument();
        const destNames = {
            library: "Library",
            workspace: "Study Workspace",
            ai: state.aiMode === "tutor" ? "AI Tutor" : state.aiMode === "materials" ? "AI Study Materials" : "Learn & Practice"
        };
        document.getElementById("v2CrumbDestination").textContent = destNames[state.destination] || "Study Workspace";

        const crumbSep = document.getElementById("v2CrumbSep");
        const crumbDoc = document.getElementById("v2CrumbDocument");
        if (state.destination === "workspace") {
            const label = activeDoc ? activeDoc.name : activeNote ? activeNote.name.replace(/\.note$/i, "") : "";
            crumbSep.hidden = !label;
            crumbDoc.hidden = !label;
            crumbDoc.textContent = label;
        } else if (state.destination === "ai") {
            crumbSep.hidden = false;
            crumbDoc.hidden = false;
            crumbDoc.textContent = aiDoc.name;
        } else {
            crumbSep.hidden = true;
            crumbDoc.hidden = true;
        }
        document.getElementById("v2AiContextDocName").textContent = aiDoc.name;

        const toolsGroup = document.getElementById("v2ToolbarWorkspaceTools");
        if (toolsGroup) {
            const hideInEmpty = state.destination === "workspace" && workspaceEmpty;
            toolsGroup.style.display = hideInEmpty ? "none" : "flex";
        }
        const exportAnchor = document.getElementById("v2ExportPopoverAnchor");
        const isEmptyWs = state.destination === "workspace" && workspaceEmpty;
        if (exportAnchor) exportAnchor.hidden = isEmptyWs;

        renderPreviousChats();
        applyWorkspaceLayout();
        mountActiveTutorView();
        updateUnsavedUi();
    };

    const navigateTo = (destination, aiMode = null) => {
        state.destination = destination;
        if (aiMode) state.aiMode = aiMode;
        if (window.innerWidth <= 820) {
            state.sidebarCollapsed = true;
        }
        syncNavigationUI();
        if (destination === "library") renderLibraryExplorer();
        if (destination === "workspace") {
            renderWorkspaceState();
        }
        if (destination === "ai") {
            if (state.aiMode === "materials") ensureMaterialPreview();
            if (state.aiMode === "practice") renderPracticeView();
        }
        scheduleAutoSave();
    };

    // =========================================================
    // A. WINDOWS FILE EXPLORER LIBRARY
    // =========================================================

    const isFolderDescendantOrSelf = (candidateTargetFolderId, movedFolderId) => {
        let cursor = candidateTargetFolderId;
        while (cursor) {
            if (cursor === movedFolderId) return true;
            const node = state.folders.find(f => f.id === cursor);
            cursor = node ? node.parentId : null;
        }
        return false;
    };

    const getFolderPathChain = folderId => {
        const chain = [];
        let cursor = folderId;
        let guard = 0;
        while (cursor && guard < 20) {
            const folder = state.folders.find(f => f.id === cursor);
            if (!folder) break;
            chain.unshift(folder);
            cursor = folder.parentId;
            guard += 1;
        }
        return chain;
    };

    const getFolderPathString = folderId => {
        const chain = getFolderPathChain(folderId);
        return chain.length ? `Library / ${chain.map(c => c.name).join(" / ")}` : "Library";
    };

    const getFolderDirectCount = folderId => {
        const childFolders = state.folders.filter(f => f.parentId === folderId).length;
        const childFiles = getAllFiles().filter(f => f.parentId === folderId).length;
        return childFolders + childFiles;
    };

    const sortEntries = (entries, sortBy) => {
        const copy = [...entries];
        copy.sort((a, b) => {
            if (sortBy === "name_asc") return a.name.localeCompare(b.name);
            if (sortBy === "name_desc") return b.name.localeCompare(a.name);
            if (sortBy === "modified_desc") return (b.modifiedAt || 0) - (a.modifiedAt || 0);
            if (sortBy === "modified_asc") return (a.modifiedAt || 0) - (b.modifiedAt || 0);
            if (sortBy === "type") return (a.typeLabel || "Folder").localeCompare(b.typeLabel || "Folder");
            return 0;
        });
        return copy;
    };

    const getFolderExplorerIconSvg = (compact = false) =>
        `<svg class="v2-explorer-folder-svg${compact ? " is-compact" : ""}" viewBox="0 0 64 52" aria-hidden="true">
            <path d="M5 10C5 7.79 6.79 6 9 6H23.5L28.5 11.5H55C57.21 11.5 59 13.29 59 15.5V41C59 43.21 57.21 45 55 45H9C6.79 45 5 43.21 5 41V10Z" fill="#B88E26"/>
            <path d="M5 17C5 14.79 6.79 13 9 13H55C57.21 13 59 14.79 59 17V41C59 43.21 57.21 45 55 45H9C6.79 45 5 43.21 5 41V17Z" fill="#DFB64B"/>
            <path d="M9 13H55C57.21 13 59 14.79 59 17V18.5C59 16.29 57.21 14.5 55 14.5H9C6.79 14.5 5 16.29 5 18.5V17C5 14.79 6.79 13 9 13Z" fill="#EBCB6E" fill-opacity="0.72"/>
        </svg>`;

    const resolveFileIconType = file => {
        if (!file) return "doc";
        if (file.kind === "note") return "note";
        if (file.kind === "revision_sheet") return "sheet";
        if (file.kind === "flashcards" || file.materialKind === "flashcards") return "card";
        if (file.kind === "quiz" || file.materialKind === "quiz") return "quiz";
        if (file.kind === "document") {
            const lower = String(file.name || "").toLowerCase();
            if (!lower || lower.endsWith(".pdf")) return "pdf";
            return "doc";
        }
        return "doc";
    };

    const getFileExplorerIconSvg = (file, compact = false) => {
        const iconType = resolveFileIconType(file);
        const cls = `v2-explorer-file-svg${compact ? " is-compact" : ""}`;

        if (iconType === "note") {
            return `<svg class="${cls}" viewBox="0 0 56 64" aria-hidden="true">
                <rect x="11" y="4" width="38" height="56" rx="4" fill="#E2E0D8"/>
                <rect x="10" y="3" width="38" height="56" rx="4" fill="#F4F3EE"/>
                <rect x="14" y="3" width="2" height="56" fill="#DEDCD3"/>
                <g fill="#596065">
                    <rect x="5" y="10" width="8" height="3.2" rx="1.6"/>
                    <rect x="5" y="18.5" width="8" height="3.2" rx="1.6"/>
                    <rect x="5" y="27" width="8" height="3.2" rx="1.6"/>
                    <rect x="5" y="35.5" width="8" height="3.2" rx="1.6"/>
                    <rect x="5" y="44" width="8" height="3.2" rx="1.6"/>
                    <rect x="5" y="52" width="8" height="3.2" rx="1.6"/>
                </g>
                <rect x="19" y="14" width="23" height="12.5" rx="2.5" fill="none" stroke="#339A6D" stroke-width="1.8"/>
                <text x="30.5" y="22.8" text-anchor="middle" fill="#2A845C" font-family="DM Sans, Arial, sans-serif" font-size="7.4" font-weight="800" letter-spacing="0.5">NOTE</text>
                <rect x="19" y="34" width="22" height="2.4" rx="1.2" fill="#D5D3CA"/>
                <rect x="19" y="40" width="18" height="2.4" rx="1.2" fill="#D5D3CA"/>
                <rect x="19" y="46" width="20" height="2.4" rx="1.2" fill="#D5D3CA"/>
            </svg>`;
        }

        if (iconType === "card") {
            return `<svg class="${cls}" viewBox="0 0 56 64" aria-hidden="true">
                <rect x="12" y="8" width="38" height="44" rx="4" fill="#D8D6CE" transform="rotate(6 31 30)"/>
                <rect x="8" y="10" width="38" height="44" rx="4" fill="#EAE8E0" transform="rotate(-3 27 32)"/>
                <rect x="8" y="12" width="40" height="44" rx="4" fill="#F5F4EF"/>
                <rect x="14" y="23" width="28" height="14" rx="2.5" fill="none" stroke="#339A6D" stroke-width="1.7"/>
                <text x="28" y="33" text-anchor="middle" fill="#2A845C" font-family="DM Sans, Arial, sans-serif" font-size="8" font-weight="800" letter-spacing="0.6">CARD</text>
                <rect x="15" y="44" width="18" height="2.4" rx="1.2" fill="#D5D3CA"/>
            </svg>`;
        }

        const isPdf = iconType === "pdf";
        const labelMap = { pdf: "PDF", sheet: "SHEET", quiz: "QUIZ", doc: "DOC" };
        const label = labelMap[iconType] || "DOC";
        const badgeFill = isPdf ? "#D13B3B" : "#2D8E64";
        const fontSize = label.length >= 5 ? "6.8" : "8";

        return `<svg class="${cls}" viewBox="0 0 56 64" aria-hidden="true">
            <path d="M9 4H36L48 16V57C48 59.21 46.21 61 44 61H9C6.79 61 5 59.21 5 57V8C5 5.79 6.79 4 9 4Z" fill="#F4F3EE"/>
            <path d="M36 4V14C36 15.1 36.9 16 38 16H48L36 4Z" fill="#D5D3CA"/>
            <rect x="11" y="13" width="20" height="2.4" rx="1.2" fill="#DCDAD1"/>
            <rect x="11" y="19" width="28" height="2.4" rx="1.2" fill="#DCDAD1"/>
            ${iconType === "quiz"
                ? `<circle cx="12.5" cy="26" r="1.8" fill="#42B883"/><rect x="17" y="25" width="20" height="2.4" rx="1.2" fill="#DCDAD1"/>`
                : `<rect x="11" y="25" width="24" height="2.4" rx="1.2" fill="#DCDAD1"/>`}
            <rect x="10.5" y="34" width="32" height="15" rx="3" fill="${badgeFill}"/>
            <text x="26.5" y="44.3" text-anchor="middle" fill="#FFFFFF" font-family="DM Sans, Arial, sans-serif" font-size="${fontSize}" font-weight="800" letter-spacing="0.6">${label}</text>
        </svg>`;
    };

    const getFileGlyphHtml = file => getFileExplorerIconSvg(file, true);

    const getFileIconVisualHtml = file => getFileExplorerIconSvg(file, false);

    const wireLongPressMenu = (el, openFn) => {
        let timer = null;
        el.addEventListener("touchstart", evt => {
            if (evt.touches.length !== 1) return;
            const touch = evt.touches[0];
            timer = window.setTimeout(() => {
                openFn(touch.clientX, touch.clientY);
            }, 520);
        }, { passive: true });
        ["touchend", "touchmove", "touchcancel"].forEach(evName => {
            el.addEventListener(evName, () => {
                if (timer) {
                    window.clearTimeout(timer);
                    timer = null;
                }
            }, { passive: true });
        });
    };

    const openExplorerItem = (entryType, id) => {
        if (entryType === "folder") {
            state.explorer.currentFolderId = id;
            state.explorer.search = "";
            document.getElementById("v2LibrarySearchInput").value = "";
            selectedKeys.clear();
            renderLibraryExplorer();
            return;
        }
        const file = getAllFiles().find(f => f.id === id);
        if (!file) return;

        if (file.kind === "document") {
            const proceedOpenDoc = () => {
                state.activeDocId = file.id;
                const linked = state.files.find(n => n.kind === "note" && n.linkedDocId === file.id);
                state.activeNoteId = linked ? linked.id : null;
                state.reader.page = 1;
                state.reader.annotationsOpen = false;
                state.layout.showReader = true;
                state.layout.showNotes = Boolean(state.layout.keepNotesOpen);
                state.layout.readerAiOpen = false;
                state.layout.focusedReading = false;
                state.layout.preset = state.layout.showNotes ? "split" : "pdf-only";
                state.layout.mobilePane = "reader";
                pendingResumeSession = null;
                navigateTo("workspace");
            };
            if (state.activeDocId && state.activeDocId !== file.id) {
                confirmUnsavedBeforeAction(`switching to "${file.name}"`, proceedOpenDoc);
            } else {
                proceedOpenDoc();
            }
        } else if (file.kind === "note") {
            const proceedOpenNote = () => {
                state.activeNoteId = file.id;
                if (file.linkedDocId && getDocumentFiles().some(d => d.id === file.linkedDocId)) {
                    state.activeDocId = file.linkedDocId;
                    state.layout.showReader = true;
                    state.layout.preset = "split";
                } else {
                    state.activeDocId = null;
                    state.layout.showReader = false;
                    state.layout.preset = "notes-only";
                }
                state.layout.showNotes = true;
                state.layout.readerAiOpen = false;
                state.layout.focusedReading = false;
                state.layout.mobilePane = "notes";
                pendingResumeSession = null;
                navigateTo("workspace");
            };
            if (state.activeNoteId && state.activeNoteId !== file.id) {
                confirmUnsavedBeforeAction(`switching to "${file.name.replace(/\.note$/i, "")}"`, proceedOpenNote);
            } else {
                proceedOpenNote();
            }
        } else {
            if (file.linkedDocId && getDocumentFiles().some(d => d.id === file.linkedDocId)) {
                state.activeDocId = file.linkedDocId;
            }
            state.materialStudio.kind = file.materialKind || "summary";
            state.materialStudio.previewTitle = file.name.replace(/\.[^/.]+$/, "");
            state.materialStudio.previewMarkdown = file.markdown || `# ${file.name}\n\n${file.summarySnippet || ""}`;
            state.materialStudio.editing = false;
            navigateTo("ai", "materials");
        }
    };

    const handleSelectionClick = (evt, key, visibleKeysOrder) => {
        evt.stopPropagation();
        if (evt.shiftKey && lastSelectedKey && visibleKeysOrder.includes(lastSelectedKey)) {
            const a = visibleKeysOrder.indexOf(lastSelectedKey);
            const b = visibleKeysOrder.indexOf(key);
            const [start, end] = a < b ? [a, b] : [b, a];
            if (!(evt.ctrlKey || evt.metaKey)) selectedKeys.clear();
            for (let i = start; i <= end; i += 1) selectedKeys.add(visibleKeysOrder[i]);
        } else if (evt.ctrlKey || evt.metaKey) {
            if (selectedKeys.has(key)) selectedKeys.delete(key);
            else selectedKeys.add(key);
            lastSelectedKey = key;
        } else {
            selectedKeys = new Set([key]);
            lastSelectedKey = key;
        }
        renderLibraryExplorer();
    };

    const moveEntriesToFolder = (keys, targetFolderId) => {
        let movedCount = 0;
        keys.forEach(key => {
            const [kind, id] = key.split(":");
            if (kind === "folder") {
                const fld = state.folders.find(f => f.id === id);
                if (!fld) return;
                if (isFolderDescendantOrSelf(targetFolderId, fld.id)) {
                    showToast("Cannot move a folder into itself or a subfolder.");
                    return;
                }
                fld.parentId = targetFolderId;
                fld.modifiedAt = Math.floor(Date.now() / 1000);
                movedCount += 1;
            } else if (kind === "file") {
                const file = state.files.find(f => f.id === id);
                if (!file) return;
                file.parentId = targetFolderId;
                file.modifiedAt = Math.floor(Date.now() / 1000);
                movedCount += 1;
            }
        });
        if (movedCount > 0) {
            selectedKeys.clear();
            renderLibraryExplorer();
            scheduleAutoSave();
            showToast(`Moved ${movedCount} ${movedCount === 1 ? "item" : "items"} to ${targetFolderId ? getFolderPathString(targetFolderId) : "Library"}.`);
        }
    };

    const openRenameDialog = (entryType, id) => {
        const target = entryType === "folder"
            ? state.folders.find(f => f.id === id)
            : state.files.find(f => f.id === id);
        if (!target) return;

        const wrap = document.createElement("div");
        const input = document.createElement("input");
        input.type = "text";
        input.className = "v2-modal-input";
        input.value = target.name;
        wrap.appendChild(input);

        openDialogModal({
            title: entryType === "folder" ? "Rename Folder" : "Rename File",
            bodyEl: wrap,
            confirmLabel: "Rename",
            onConfirm: () => {
                const next = input.value.trim();
                if (!next) return false;
                target.name = next;
                target.modifiedAt = Math.floor(Date.now() / 1000);
                renderLibraryExplorer();
                scheduleAutoSave();
                showToast(`Renamed to "${next}".`);
                return true;
            }
        });
        window.setTimeout(() => { input.focus(); input.select(); }, 20);
    };

    const openMoveToFolderDialog = keys => {
        const wrap = document.createElement("div");
        wrap.className = "v2-field-group";
        const label = document.createElement("label");
        label.textContent = "Destination Folder";
        const select = document.createElement("select");
        select.className = "v2-select";

        const rootOpt = document.createElement("option");
        rootOpt.value = "";
        rootOpt.textContent = "Library (Root)";
        select.appendChild(rootOpt);

        state.folders.forEach(f => {
            const opt = document.createElement("option");
            opt.value = f.id;
            opt.textContent = getFolderPathString(f.id);
            select.appendChild(opt);
        });

        wrap.append(label, select);
        openDialogModal({
            title: `Move ${keys.length} ${keys.length === 1 ? "Item" : "Items"}`,
            bodyEl: wrap,
            confirmLabel: "Move Here",
            onConfirm: () => {
                moveEntriesToFolder(keys, select.value || null);
                return true;
            }
        });
    };

    const openDeleteDialog = keys => {
        const hasLiveV1 = keys.some(k => {
            const [kind, id] = k.split(":");
            return kind === "file" && v1SessionsMirrored.some(m => m.id === id);
        });
        if (hasLiveV1) {
            showToast("Mirrored Study V1 sessions are read-only here; manage them in /study.");
            return;
        }
        const msg = document.createElement("p");
        msg.className = "v2-modal-note";
        msg.textContent = keys.length === 1
            ? "Are you sure you want to delete this item from the prototype Library? Nested items in deleted folders will also be removed locally."
            : `Are you sure you want to delete ${keys.length} selected items from the prototype Library?`;

        openDialogModal({
            title: "Confirm Delete",
            bodyEl: msg,
            confirmLabel: "Delete",
            danger: true,
            onConfirm: () => {
                const collectSubfolderIds = rootId => {
                    const out = new Set([rootId]);
                    let added = true;
                    while (added) {
                        added = false;
                        state.folders.forEach(f => {
                            if (f.parentId && out.has(f.parentId) && !out.has(f.id)) {
                                out.add(f.id);
                                added = true;
                            }
                        });
                    }
                    return out;
                };

                const foldersToRemove = new Set();
                const filesToRemove = new Set();
                keys.forEach(k => {
                    const [kind, id] = k.split(":");
                    if (kind === "folder") {
                        collectSubfolderIds(id).forEach(fid => foldersToRemove.add(fid));
                    } else {
                        filesToRemove.add(id);
                    }
                });

                state.folders = state.folders.filter(f => !foldersToRemove.has(f.id));
                state.files = state.files.filter(f => !filesToRemove.has(f.id) && !(f.parentId && foldersToRemove.has(f.parentId)));
                if (foldersToRemove.has(state.explorer.currentFolderId)) {
                    state.explorer.currentFolderId = null;
                }
                selectedKeys.clear();
                renderLibraryExplorer();
                scheduleAutoSave();
                showToast("Deleted locally from prototype Library.");
                return true;
            }
        });
    };

    const toggleFavourites = keys => {
        keys.forEach(k => {
            const [kind, id] = k.split(":");
            const target = kind === "folder"
                ? state.folders.find(f => f.id === id)
                : state.files.find(f => f.id === id);
            if (target) target.favourite = !target.favourite;
        });
        renderLibraryExplorer();
        scheduleAutoSave();
    };

    const exportLibraryFiles = keys => {
        const fileTargets = keys
            .filter(k => k.startsWith("file:"))
            .map(k => getAllFiles().find(f => f.id === k.split(":")[1]))
            .filter(Boolean);
        if (!fileTargets.length) {
            showToast("Select one or more files to export.");
            return;
        }
        const target = fileTargets[0];
        if (target.kind === "document") {
            const text = (target.pages || []).map(p => `## ${p.section}\n\n${(p.paragraphs || []).join("\n\n")}`).join("\n\n");
            downloadLocalFile(`${target.name.replace(/\.[^/.]+$/, "")}.txt`, text);
        } else if (target.kind === "note") {
            const plain = (target.noteHtml || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            downloadLocalFile(`${target.name.replace(/\.[^/.]+$/, "")}.md`, `# ${target.name}\n\n${plain}`);
        } else {
            downloadLocalFile(`${target.name.replace(/\.[^/.]+$/, "")}.md`, target.markdown || "");
        }
    };

    const showItemContextMenu = (x, y, entryType, entry) => {
        const key = `${entryType}:${entry.id}`;
        if (!selectedKeys.has(key)) {
            selectedKeys = new Set([key]);
            renderLibraryExplorer();
        }
        const activeKeys = Array.from(selectedKeys);
        const menuEntries = [
            { label: "Open", onSelect: () => openExplorerItem(entryType, entry.id) },
            { label: entry.favourite ? "Remove from Favourites" : "Add to Favourites", onSelect: () => toggleFavourites(activeKeys) },
            { separator: true },
            { label: "Rename", onSelect: () => openRenameDialog(entryType, entry.id) },
            { label: "Move to Folder…", onSelect: () => openMoveToFolderDialog(activeKeys) },
            ...(entryType === "file" ? [{ label: "Download / Export", onSelect: () => exportLibraryFiles(activeKeys) }] : []),
            { separator: true },
            { label: "Delete", danger: true, onSelect: () => openDeleteDialog(activeKeys) }
        ];
        openContextMenu(x, y, menuEntries);
    };

    const openNewFolderModal = () => {
        const wrap = document.createElement("div");
        const input = document.createElement("input");
        input.type = "text";
        input.className = "v2-modal-input";
        input.placeholder = "Folder name (e.g., Lecture Notes)";
        wrap.appendChild(input);
        openDialogModal({
            title: "Create New Folder",
            bodyEl: wrap,
            confirmLabel: "Create Folder",
            onConfirm: () => {
                const name = input.value.trim();
                if (!name) return false;
                state.folders.push({
                    id: `fld-${Date.now()}`,
                    name,
                    parentId: state.explorer.currentFolderId,
                    modifiedAt: Math.floor(Date.now() / 1000),
                    favourite: false
                });
                renderLibraryExplorer();
                scheduleAutoSave();
                showToast(`Created folder "${name}".`);
                return true;
            }
        });
        window.setTimeout(() => input.focus(), 20);
    };

    const openNewStandaloneNoteModal = () => {
        const wrap = document.createElement("div");
        const input = document.createElement("input");
        input.type = "text";
        input.className = "v2-modal-input";
        input.placeholder = "Note title (e.g., Algorithms Revision Notes)";
        wrap.appendChild(input);
        openDialogModal({
            title: "Create Standalone Personal Note",
            bodyEl: wrap,
            confirmLabel: "Create & Open",
            onConfirm: () => {
                const rawTitle = input.value.trim();
                if (!rawTitle) return false;
                const fileName = rawTitle.endsWith(".note") ? rawTitle : `${rawTitle}.note`;
                const newNote = normalizeNoteRecord({
                    id: `note-${Date.now()}`,
                    kind: "note",
                    typeLabel: "Personal Note",
                    name: fileName,
                    parentId: state.explorer.currentFolderId,
                    linkedDocId: null,
                    modifiedAt: Math.floor(Date.now() / 1000),
                    sizeLabel: "Standalone Note",
                    favourite: false,
                    noteHtml: `<h2>${escapeHtml(rawTitle)}</h2><p>Write structured notes here. Standalone notes do not require an uploaded PDF.</p>`
                });
                state.files.unshift(newNote);
                openExplorerItem("file", newNote.id);
                markWorkspaceDirty("notes");
                return true;
            }
        });
        window.setTimeout(() => input.focus(), 20);
    };

    const renderExplorerBreadcrumbs = () => {
        const pathRow = document.getElementById("v2ExplorerPathRow");
        const nav = document.getElementById("v2ExplorerBreadcrumbs");
        const upBtn = document.getElementById("v2ExplorerUpBtn");
        const parentLabel = document.getElementById("v2ParentFolderLabel");
        if (!nav || !pathRow) return;

        const chain = getFolderPathChain(state.explorer.currentFolderId);
        // Hide nested navigation completely at Library root
        pathRow.hidden = chain.length === 0;
        upBtn.disabled = chain.length === 0;
        nav.replaceChildren();
        if (chain.length === 0) return;

        const parentFolder = chain.length >= 2 ? chain[chain.length - 2] : null;
        if (parentLabel) {
            parentLabel.textContent = parentFolder ? parentFolder.name : "All Folders";
        }

        const makeCrumb = (label, folderId, isCurrent) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `v2-crumb-link${isCurrent ? " is-current" : ""}`;
            btn.textContent = label;
            btn.addEventListener("click", () => {
                state.explorer.currentFolderId = folderId;
                state.explorer.search = "";
                document.getElementById("v2LibrarySearchInput").value = "";
                selectedKeys.clear();
                renderLibraryExplorer();
            });
            btn.addEventListener("dragover", evt => {
                if (!dragPayload) return;
                evt.preventDefault();
                btn.classList.add("is-drop-target");
            });
            btn.addEventListener("dragleave", () => btn.classList.remove("is-drop-target"));
            btn.addEventListener("drop", evt => {
                evt.preventDefault();
                btn.classList.remove("is-drop-target");
                if (dragPayload) {
                    moveEntriesToFolder(dragPayload, folderId);
                    dragPayload = null;
                }
            });
            return btn;
        };

        chain.forEach((folder, idx) => {
            if (idx > 0) {
                const sep = document.createElement("span");
                sep.className = "v2-crumb-sep";
                sep.textContent = "/";
                nav.appendChild(sep);
            }
            nav.appendChild(makeCrumb(folder.name, folder.id, idx === chain.length - 1));
        });
    };

    const renderLibraryExplorer = () => {
        renderExplorerBreadcrumbs();
        const canvas = document.getElementById("v2ExplorerCanvas");
        if (!canvas) return;

        document.querySelectorAll("[data-view-mode]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.viewMode === state.explorer.viewMode);
        });
        document.querySelectorAll("[data-explorer-sort]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.explorerSort === state.explorer.sortBy);
        });
        document.querySelectorAll("[data-explorer-filter]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.explorerFilter === state.explorer.typeFilter);
        });

        const filterBtn = document.getElementById("v2FilterMenuBtn");
        if (filterBtn) {
            filterBtn.classList.toggle("is-active", state.explorer.typeFilter !== "all");
        }
        const sortBtn = document.getElementById("v2SortMenuBtn");
        if (sortBtn) {
            sortBtn.classList.toggle("is-active", state.explorer.sortBy !== "name_asc");
        }

        const query = state.explorer.search.trim().toLowerCase();
        const isSearching = query.length > 0;
        const typeFilter = state.explorer.typeFilter;

        let visibleFolders = state.folders.filter(f =>
            isSearching ? f.name.toLowerCase().includes(query) : f.parentId === state.explorer.currentFolderId
        );
        if (typeFilter === "favourites") {
            visibleFolders = visibleFolders.filter(f => f.favourite);
        } else if (typeFilter !== "all" && isSearching) {
            visibleFolders = [];
        }

        let visibleFiles = getAllFiles().filter(f =>
            isSearching
                ? (`${f.name} ${f.typeLabel} ${(f.tags || []).join(" ")}`).toLowerCase().includes(query)
                : f.parentId === state.explorer.currentFolderId
        );
        if (typeFilter === "favourites") {
            visibleFiles = visibleFiles.filter(f => f.favourite);
        } else if (typeFilter === "ai_material") {
            visibleFiles = visibleFiles.filter(f => f.kind === "ai_material" || f.kind === "revision_sheet");
        } else if (typeFilter !== "all") {
            visibleFiles = visibleFiles.filter(f => f.kind === typeFilter);
        }

        visibleFolders = sortEntries(visibleFolders, state.explorer.sortBy);
        visibleFiles = sortEntries(visibleFiles, state.explorer.sortBy);

        const visibleKeysOrder = [
            ...visibleFolders.map(f => `folder:${f.id}`),
            ...visibleFiles.map(f => `file:${f.id}`)
        ];

        canvas.replaceChildren();

        if (visibleFolders.length === 0 && visibleFiles.length === 0) {
            const empty = document.createElement("div");
            empty.className = "v2-empty-banner";
            empty.textContent = isSearching
                ? `No folders or documents match "${state.explorer.search}".`
                : "This folder is empty. Right-click here to create a folder or import a document.";
            canvas.appendChild(empty);
            return;
        }

        const wireDragSource = (el, key) => {
            el.draggable = true;
            el.addEventListener("dragstart", evt => {
                dragPayload = selectedKeys.has(key) ? Array.from(selectedKeys) : [key];
                evt.dataTransfer.effectAllowed = "move";
                evt.dataTransfer.setData("text/plain", key);
            });
            el.addEventListener("dragend", () => { dragPayload = null; });
        };

        const wireFolderDropTarget = (el, folderId) => {
            el.addEventListener("dragover", evt => {
                if (!dragPayload) return;
                evt.preventDefault();
                el.classList.add("is-drop-target");
            });
            el.addEventListener("dragleave", () => el.classList.remove("is-drop-target"));
            el.addEventListener("drop", evt => {
                evt.preventDefault();
                evt.stopPropagation();
                el.classList.remove("is-drop-target");
                if (dragPayload) {
                    moveEntriesToFolder(dragPayload, folderId);
                    dragPayload = null;
                }
            });
        };

        if (state.explorer.viewMode === "icon") {
            // Unified Windows File Explorer Grid: folders first, files immediately after (no separate section headings)
            const grid = document.createElement("div");
            grid.className = "v2-explorer-unified-grid";

            visibleFolders.forEach(folder => {
                const key = `folder:${folder.id}`;
                const count = getFolderDirectCount(folder.id);
                const tile = document.createElement("div");
                tile.className = `v2-folder-tile${selectedKeys.has(key) ? " is-selected" : ""}`;
                tile.innerHTML = `
                    ${folder.favourite ? `<span class="v2-fav-star" title="Favourite">★</span>` : ""}
                    <button type="button" class="v2-item-menu-btn" aria-label="Folder actions" title="Actions">⋯</button>
                    ${getFolderExplorerIconSvg()}
                    <div class="v2-tile-text">
                        <span class="v2-tile-name" title="${escapeHtml(folder.name)}">${escapeHtml(folder.name)}</span>
                        <span class="v2-tile-sub">${isSearching ? escapeHtml(getFolderPathString(folder.parentId)) : `${count} ${count === 1 ? "item" : "items"}`}</span>
                    </div>
                `;
                tile.addEventListener("click", evt => handleSelectionClick(evt, key, visibleKeysOrder));
                tile.addEventListener("dblclick", () => openExplorerItem("folder", folder.id));
                tile.addEventListener("contextmenu", evt => {
                    evt.preventDefault();
                    evt.stopPropagation();
                    showItemContextMenu(evt.clientX, evt.clientY, "folder", folder);
                });
                tile.querySelector(".v2-item-menu-btn").addEventListener("click", evt => {
                    evt.stopPropagation();
                    const r = evt.currentTarget.getBoundingClientRect();
                    showItemContextMenu(r.right, r.bottom + 4, "folder", folder);
                });
                wireLongPressMenu(tile, (x, y) => showItemContextMenu(x, y, "folder", folder));
                wireDragSource(tile, key);
                wireFolderDropTarget(tile, folder.id);
                grid.appendChild(tile);
            });

            visibleFiles.forEach(file => {
                const key = `file:${file.id}`;
                const tile = document.createElement("div");
                tile.className = `v2-file-tile${selectedKeys.has(key) ? " is-selected" : ""}`;
                tile.innerHTML = `
                    ${file.favourite ? `<span class="v2-fav-star" title="Favourite">★</span>` : ""}
                    <button type="button" class="v2-item-menu-btn" aria-label="File actions" title="Actions">⋯</button>
                    ${getFileIconVisualHtml(file)}
                    <div class="v2-tile-text">
                        <span class="v2-tile-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
                        <span class="v2-tile-sub">${escapeHtml(file.typeLabel)}</span>
                    </div>
                `;
                tile.addEventListener("click", evt => handleSelectionClick(evt, key, visibleKeysOrder));
                tile.addEventListener("dblclick", () => openExplorerItem("file", file.id));
                tile.addEventListener("contextmenu", evt => {
                    evt.preventDefault();
                    evt.stopPropagation();
                    showItemContextMenu(evt.clientX, evt.clientY, "file", file);
                });
                tile.querySelector(".v2-item-menu-btn").addEventListener("click", evt => {
                    evt.stopPropagation();
                    const r = evt.currentTarget.getBoundingClientRect();
                    showItemContextMenu(r.right, r.bottom + 4, "file", file);
                });
                wireLongPressMenu(tile, (x, y) => showItemContextMenu(x, y, "file", file));
                wireDragSource(tile, key);
                grid.appendChild(tile);
            });

            canvas.appendChild(grid);
        } else {
            // Details View (File Explorer Table)
            const wrap = document.createElement("div");
            wrap.className = "v2-details-table-wrap";
            const table = document.createElement("table");
            table.className = "v2-details-table";
            table.innerHTML = `
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Type</th>
                        <th>Date Modified</th>
                        <th>Size</th>
                        <th></th>
                    </tr>
                </thead>
            `;
            const tbody = document.createElement("tbody");

            visibleFolders.forEach(folder => {
                const key = `folder:${folder.id}`;
                const tr = document.createElement("tr");
                tr.className = `v2-details-row${selectedKeys.has(key) ? " is-selected" : ""}`;
                const count = getFolderDirectCount(folder.id);
                tr.innerHTML = `
                    <td class="v2-details-name-cell">
                        ${getFolderExplorerIconSvg(true)}
                        <span>${escapeHtml(folder.name)}</span>
                        ${folder.favourite ? `<span class="v2-fav-star">★</span>` : ""}
                    </td>
                    <td>Folder</td>
                    <td>${escapeHtml(formatRelativeDate(folder.modifiedAt))}</td>
                    <td>${count} ${count === 1 ? "item" : "items"}</td>
                    <td><button type="button" class="v2-item-menu-btn" aria-label="Folder actions">⋯</button></td>
                `;
                tr.addEventListener("click", evt => handleSelectionClick(evt, key, visibleKeysOrder));
                tr.addEventListener("dblclick", () => openExplorerItem("folder", folder.id));
                tr.addEventListener("contextmenu", evt => {
                    evt.preventDefault();
                    evt.stopPropagation();
                    showItemContextMenu(evt.clientX, evt.clientY, "folder", folder);
                });
                tr.querySelector(".v2-item-menu-btn").addEventListener("click", evt => {
                    evt.stopPropagation();
                    const r = evt.currentTarget.getBoundingClientRect();
                    showItemContextMenu(r.right, r.bottom + 4, "folder", folder);
                });
                wireDragSource(tr, key);
                wireFolderDropTarget(tr, folder.id);
                tbody.appendChild(tr);
            });

            visibleFiles.forEach(file => {
                const key = `file:${file.id}`;
                const tr = document.createElement("tr");
                tr.className = `v2-details-row${selectedKeys.has(key) ? " is-selected" : ""}`;
                tr.innerHTML = `
                    <td class="v2-details-name-cell">
                        ${getFileGlyphHtml(file)}
                        <span>${escapeHtml(file.name)}</span>
                        ${file.favourite ? `<span class="v2-fav-star">★</span>` : ""}
                    </td>
                    <td>${escapeHtml(file.typeLabel)}</td>
                    <td>${escapeHtml(formatRelativeDate(file.modifiedAt))}</td>
                    <td>${escapeHtml(file.sizeLabel || "—")}</td>
                    <td><button type="button" class="v2-item-menu-btn" aria-label="File actions">⋯</button></td>
                `;
                tr.addEventListener("click", evt => handleSelectionClick(evt, key, visibleKeysOrder));
                tr.addEventListener("dblclick", () => openExplorerItem("file", file.id));
                tr.addEventListener("contextmenu", evt => {
                    evt.preventDefault();
                    evt.stopPropagation();
                    showItemContextMenu(evt.clientX, evt.clientY, "file", file);
                });
                tr.querySelector(".v2-item-menu-btn").addEventListener("click", evt => {
                    evt.stopPropagation();
                    const r = evt.currentTarget.getBoundingClientRect();
                    showItemContextMenu(r.right, r.bottom + 4, "file", file);
                });
                wireDragSource(tr, key);
                tbody.appendChild(tr);
            });

            table.appendChild(tbody);
            wrap.appendChild(table);
            canvas.appendChild(wrap);
        }
    };

    // =========================================================
    // B. STUDY WORKSPACE — EMPTY STATE, PDF READER & PERSONAL NOTES
    // =========================================================

    const renderResumeBanner = () => {
        const banner = document.getElementById("v2ResumeBanner");
        if (banner) {
            if (!pendingResumeSession) {
                banner.hidden = true;
            } else {
                const docExists = pendingResumeSession.activeDocId && getDocumentFiles().some(d => d.id === pendingResumeSession.activeDocId);
                const noteExists = pendingResumeSession.activeNoteId && state.files.some(n => n.id === pendingResumeSession.activeNoteId);
                if (!docExists && !noteExists) {
                    pendingResumeSession = null;
                    banner.hidden = true;
                } else {
                    const title = pendingResumeSession.docName || pendingResumeSession.noteName || "Previous session";
                    const pageMeta = docExists && pendingResumeSession.readerPage ? `Page ${pendingResumeSession.readerPage} · ` : "";
                    document.getElementById("v2ResumeTitle").textContent = `Resume "${title}"`;
                    document.getElementById("v2ResumeMeta").textContent = `${pageMeta}Saved ${formatRelativeDate(Math.floor(pendingResumeSession.timestamp / 1000))}`;
                    banner.hidden = false;
                }
            }
        }

        const draftBanner = document.getElementById("v2DraftRecoveryBanner");
        if (draftBanner) {
            if (!pendingRecoveryDraft) {
                draftBanner.hidden = true;
            } else {
                const ageText = pendingRecoveryDraft.timestamp
                    ? formatRelativeDate(Math.floor(pendingRecoveryDraft.timestamp / 1000))
                    : "earlier";
                document.getElementById("v2DraftRecoveryMeta").textContent = `Recovered draft (${ageText}) — not yet manually saved`;
                draftBanner.hidden = false;
            }
        }
    };

    const resumeSavedSession = () => {
        if (!pendingResumeSession) return;
        const { activeDocId, activeNoteId, readerPage } = pendingResumeSession;
        const docExists = activeDocId && getDocumentFiles().some(d => d.id === activeDocId);
        const noteExists = activeNoteId && state.files.some(n => n.id === activeNoteId);
        state.activeDocId = docExists ? activeDocId : null;
        state.activeNoteId = noteExists ? activeNoteId : null;
        state.reader.page = Math.max(1, Number(readerPage || 1));
        state.layout.showReader = Boolean(state.activeDocId);
        state.layout.showNotes = Boolean(state.activeNoteId && (!state.activeDocId || state.layout.keepNotesOpen));
        state.layout.preset = (state.layout.showReader && state.layout.showNotes)
            ? "split"
            : state.layout.showNotes ? "notes-only" : "pdf-only";
        pendingResumeSession = null;
        navigateTo("workspace");
        showToast("Resumed previous study session.");
    };

    const recoverDraftSession = () => {
        if (!pendingRecoveryDraft) return;
        const draft = pendingRecoveryDraft;
        if (Array.isArray(draft.noteDrafts)) {
            draft.noteDrafts.forEach(dNote => {
                const existing = state.files.find(f => f.id === dNote.id && f.kind === "note");
                if (existing) {
                    existing.name = dNote.name;
                    existing.noteHtml = dNote.noteHtml;
                    existing.cornell = dNote.cornell || existing.cornell;
                    existing.pagePrefs = { ...DEFAULT_NOTE_PREFS(), ...(dNote.pagePrefs || {}) };
                    existing.modifiedAt = dNote.modifiedAt || existing.modifiedAt;
                } else {
                    state.files.unshift(normalizeNoteRecord({
                        id: dNote.id,
                        kind: "note",
                        typeLabel: "Personal Note",
                        name: dNote.name,
                        parentId: dNote.parentId ?? null,
                        linkedDocId: dNote.linkedDocId ?? null,
                        modifiedAt: dNote.modifiedAt || Math.floor(Date.now() / 1000),
                        sizeLabel: dNote.linkedDocId ? "Linked Note" : "Standalone Note",
                        favourite: false,
                        noteHtml: dNote.noteHtml || "",
                        cornell: dNote.cornell,
                        pagePrefs: dNote.pagePrefs
                    }));
                }
            });
        }
        if (draft.annotationsByDoc) {
            state.annotationsByDoc = normalizeAnnotationsMap({ ...state.annotationsByDoc, ...draft.annotationsByDoc });
        }
        const docExists = draft.activeDocId && getDocumentFiles().some(d => d.id === draft.activeDocId);
        const noteExists = draft.activeNoteId && state.files.some(n => n.id === draft.activeNoteId);
        state.activeDocId = docExists ? draft.activeDocId : null;
        state.activeNoteId = noteExists ? draft.activeNoteId : null;
        state.reader.page = Math.max(1, Number(draft.readerPage || 1));
        state.layout.showReader = Boolean(state.activeDocId);
        state.layout.showNotes = Boolean(state.activeNoteId);
        state.layout.preset = (state.layout.showReader && state.layout.showNotes)
            ? "split"
            : state.layout.showNotes ? "notes-only" : "pdf-only";
        Object.keys(dirtyFlags).forEach(k => {
            dirtyFlags[k] = Boolean(draft.dirtyFlags?.[k] ?? true);
        });
        pendingRecoveryDraft = null;
        pendingResumeSession = null;
        navigateTo("workspace");
        updateUnsavedUi();
        showToast("Recovered unsaved draft. Click Save (Ctrl+S) to commit.");
    };

    const syncThemeUi = () => {
        const wsView = document.getElementById("v2ViewWorkspace");
        const isLight = state.reader.appearance === "day";
        if (wsView) wsView.dataset.appearance = isLight ? "day" : "night";
        const themeBtn = document.getElementById("v2ToolbarThemeBtn");
        const sunEl = document.getElementById("v2ThemeIconSun");
        const moonEl = document.getElementById("v2ThemeIconMoon");
        if (themeBtn) {
            themeBtn.setAttribute("data-tooltip", isLight ? "Switch to Night Mode" : "Switch to Day Mode");
            themeBtn.setAttribute("aria-label", isLight ? "Switch to Night Mode" : "Switch to Day Mode");
        }
        if (sunEl) sunEl.hidden = isLight;
        if (moonEl) moonEl.hidden = !isLight;
    };

    const renderWorkspaceState = () => {
        const emptyEl = document.getElementById("v2WorkspaceEmpty");
        const activeEl = document.getElementById("v2WorkspaceActive");
        const wsView = document.getElementById("v2ViewWorkspace");
        if (!emptyEl || !activeEl || !wsView) return;

        syncThemeUi();
        const empty = isWorkspaceEmpty();
        emptyEl.hidden = !empty;
        activeEl.hidden = empty;

        if (empty) {
            renderResumeBanner();
            const findBar = document.getElementById("v2FindBar");
            if (findBar) findBar.hidden = true;
            return;
        }

        applyWorkspaceLayout();
        if (state.layout.showReader && state.activeDocId) {
            renderReader();
        }
        if (state.layout.showNotes) {
            renderNotesEditor();
        }
        renderExportMenu();
        updateUnsavedUi();
    };

    // =========================================================
    // PART 1: OFFSET-BASED HIGHLIGHTING, ANCHORED COMMENTS & CONTINUOUS PDF
    // =========================================================

    const getDocumentTotalPages = doc => {
        const rt = livePdfRuntime[doc.id];
        if (rt && rt.pdfDoc) return rt.pdfDoc.numPages;
        return Math.max(1, (doc.pages || []).length);
    };

    const getTextOffsetRangeInContainer = (containerEl, range) => {
        if (!containerEl || !range) return null;
        const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT);
        let offset = 0;
        let startOffset = null;
        let endOffset = null;
        let node = walker.nextNode();
        while (node) {
            const len = node.nodeValue ? node.nodeValue.length : 0;
            if (node === range.startContainer) {
                startOffset = offset + range.startOffset;
            }
            if (node === range.endContainer) {
                endOffset = offset + range.endOffset;
            }
            offset += len;
            if (startOffset !== null && endOffset !== null) break;
            node = walker.nextNode();
        }
        if (startOffset === null || endOffset === null) return null;
        if (startOffset > endOffset) [startOffset, endOffset] = [endOffset, startOffset];
        if (startOffset === endOffset) return null;
        return { startOffset, endOffset };
    };

    const createDomRangeFromOffsets = (containerEl, startOffset, endOffset) => {
        const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT);
        let offset = 0;
        let startNode = null;
        let startInNode = 0;
        let endNode = null;
        let endInNode = 0;
        let node = walker.nextNode();
        while (node) {
            const len = node.nodeValue ? node.nodeValue.length : 0;
            if (!startNode && offset + len >= startOffset) {
                startNode = node;
                startInNode = Math.max(0, startOffset - offset);
            }
            if (!endNode && offset + len >= endOffset) {
                endNode = node;
                endInNode = Math.max(0, endOffset - offset);
                break;
            }
            offset += len;
            node = walker.nextNode();
        }
        if (!startNode || !endNode) return null;
        const r = document.createRange();
        r.setStart(startNode, startInNode);
        r.setEnd(endNode, endInNode);
        return r;
    };

    const wrapRangeTextNodesWithMark = (containerEl, startOffset, endOffset, attrs, className) => {
        const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT);
        const segments = [];
        let offset = 0;
        let node = walker.nextNode();
        while (node) {
            const len = node.nodeValue ? node.nodeValue.length : 0;
            const nodeStart = offset;
            const nodeEnd = offset + len;
            if (len > 0 && nodeEnd > startOffset && nodeStart < endOffset) {
                segments.push({
                    node,
                    localStart: Math.max(0, startOffset - nodeStart),
                    localEnd: Math.min(len, endOffset - nodeStart)
                });
            }
            offset = nodeEnd;
            if (nodeStart >= endOffset) break;
            node = walker.nextNode();
        }
        for (let i = segments.length - 1; i >= 0; i -= 1) {
            const seg = segments[i];
            if (seg.localEnd <= seg.localStart) continue;
            let targetNode = seg.node;
            if (seg.localEnd < targetNode.nodeValue.length) {
                targetNode.splitText(seg.localEnd);
            }
            if (seg.localStart > 0) {
                targetNode = targetNode.splitText(seg.localStart);
            }
            const mark = document.createElement("mark");
            mark.className = className;
            Object.entries(attrs || {}).forEach(([k, v]) => {
                if (v !== undefined && v !== null) mark.setAttribute(k, String(v));
            });
            targetNode.parentNode.insertBefore(mark, targetNode);
            mark.appendChild(targetNode);
        }
    };

    const applyStructuredPageHighlights = (contentEl, pageHighlights, findQuery = "") => {
        if (!contentEl) return;
        const fullText = contentEl.textContent || "";

        // Resolve offset ranges cleanly without mutating offsets while scanning
        const resolved = [];
        pageHighlights.forEach(item => {
            let start = item.startOffset;
            let end = item.endOffset;
            if (typeof start !== "number" || typeof end !== "number" || start < 0 || end > fullText.length || start >= end) {
                const idx = item.text ? fullText.indexOf(item.text) : -1;
                if (idx >= 0) {
                    start = idx;
                    end = idx + item.text.length;
                }
            }
            if (typeof start === "number" && typeof end === "number" && end > start) {
                resolved.push({ item, start, end });
            }
        });

        // Sort descending by start so wrapping earlier text doesn't shift later offsets (actually wrapping preserves textContent offsets, but descending avoids nested split collisions!)
        resolved.sort((a, b) => b.start - a.start);
        resolved.forEach(({ item, start, end }) => {
            wrapRangeTextNodesWithMark(
                contentEl,
                start,
                end,
                { "data-hl-id": item.id, "data-hl-color": item.color || "green" },
                "v2-pdf-highlight"
            );
        });

        if (findQuery) {
            const qLower = findQuery.toLowerCase();
            const currentText = contentEl.textContent || "";
            const lower = currentText.toLowerCase();
            const findRanges = [];
            let pos = 0;
            while (pos < lower.length) {
                const hit = lower.indexOf(qLower, pos);
                if (hit === -1) break;
                findRanges.push({ start: hit, end: hit + qLower.length });
                pos = hit + Math.max(1, qLower.length);
            }
            for (let i = findRanges.length - 1; i >= 0; i -= 1) {
                wrapRangeTextNodesWithMark(contentEl, findRanges[i].start, findRanges[i].end, {}, "v2-find-match");
            }
        }
    };

    const renderPdfJsHighlightsForPage = (wrap, textLayerDiv, hlLayerDiv, pageHighlights) => {
        if (!wrap || !textLayerDiv || !hlLayerDiv) return;
        hlLayerDiv.replaceChildren();
        if (!pageHighlights.length) return;

        const wrapRect = wrap.getBoundingClientRect();
        if (!wrapRect.width || !wrapRect.height) return;
        const fullText = textLayerDiv.textContent || "";

        pageHighlights.forEach(item => {
            let start = item.startOffset;
            let end = item.endOffset;
            if (typeof start !== "number" || typeof end !== "number" || start < 0 || end > fullText.length || start >= end) {
                const idx = item.text ? fullText.indexOf(item.text) : -1;
                if (idx >= 0) {
                    start = idx;
                    end = idx + item.text.length;
                }
            }
            if (typeof start !== "number" || typeof end !== "number" || end <= start) return;
            const range = createDomRangeFromOffsets(textLayerDiv, start, end);
            if (!range) return;

            const rects = Array.from(range.getClientRects()).filter(r => r.width > 1 && r.height > 1);
            rects.forEach(r => {
                const box = document.createElement("div");
                box.className = "v2-pdfjs-hl-rect";
                box.dataset.hlId = item.id;
                box.dataset.hlColor = item.color || "green";
                box.style.left = `${((r.left - wrapRect.left) / wrapRect.width) * 100}%`;
                box.style.top = `${((r.top - wrapRect.top) / wrapRect.height) * 100}%`;
                box.style.width = `${(r.width / wrapRect.width) * 100}%`;
                box.style.height = `${(r.height / wrapRect.height) * 100}%`;
                box.addEventListener("click", evt => {
                    evt.stopPropagation();
                    state.reader.annotationsOpen = true;
                    state.reader.annFilter = "highlights";
                    renderReaderSidebarsOnly(getActiveDocument());
                });
                hlLayerDiv.appendChild(box);
            });
        });
    };

    const renderPageCommentPins = (surfaceEl, doc, pageNum) => {
        if (!surfaceEl) return;
        let pinsLayer = surfaceEl.querySelector(".v2-pdf-pins-layer");
        if (!pinsLayer) {
            pinsLayer = document.createElement("div");
            pinsLayer.className = "v2-pdf-pins-layer";
            surfaceEl.appendChild(pinsLayer);
        }
        pinsLayer.replaceChildren();

        const ann = getAnnotationsForDoc(doc.id);
        const pageComments = ann.comments.filter(c => c.page === pageNum);
        pageComments.forEach((c, idx) => {
            const xPct = typeof c.xPct === "number" ? c.xPct : 92;
            const yPct = typeof c.yPct === "number" ? c.yPct : Math.min(82, 16 + ((idx * 10) % 64));

            const pin = document.createElement("button");
            pin.type = "button";
            pin.className = `v2-pdf-comment-pin${activeCommentPinId === c.id ? " is-active" : ""}`;
            pin.dataset.commentId = c.id;
            pin.style.left = `${xPct}%`;
            pin.style.top = `${yPct}%`;
            pin.title = c.comment;
            pin.setAttribute("aria-label", `Comment ${idx + 1} on Page ${pageNum}`);
            pin.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;

            const pop = document.createElement("div");
            pop.className = "v2-pdf-comment-popover";
            pop.hidden = activeCommentPinId !== c.id;
            pop.style.left = `${xPct}%`;
            pop.style.top = `${yPct}%`;
            pop.innerHTML = `
                <div class="v2-pdf-comment-popover-head">
                    <span>Comment · Page ${pageNum}</span>
                    <button type="button" class="v2-mini-btn v2-pin-close-btn">×</button>
                </div>
                ${c.text ? `<div class="v2-pdf-comment-popover-quote">“${escapeHtml(c.text.slice(0, 100))}${c.text.length > 100 ? "..." : ""}”</div>` : ""}
                <div class="v2-pdf-comment-popover-body">${escapeHtml(c.comment)}</div>
                <div class="v2-ann-card-actions">
                    <button type="button" class="v2-mini-btn v2-pin-sidebar-btn">Annotations</button>
                    <button type="button" class="v2-mini-btn v2-danger-btn v2-pin-del-btn">Remove</button>
                </div>
            `;

            pin.addEventListener("click", evt => {
                evt.stopPropagation();
                activeCommentPinId = activeCommentPinId === c.id ? null : c.id;
                renderPageCommentPins(surfaceEl, doc, pageNum);
            });
            pop.addEventListener("click", evt => evt.stopPropagation());
            pop.querySelector(".v2-pin-close-btn")?.addEventListener("click", () => {
                activeCommentPinId = null;
                renderPageCommentPins(surfaceEl, doc, pageNum);
            });
            pop.querySelector(".v2-pin-sidebar-btn")?.addEventListener("click", () => {
                state.reader.annotationsOpen = true;
                state.reader.annFilter = "comments";
                renderReaderSidebarsOnly(doc);
            });
            pop.querySelector(".v2-pin-del-btn")?.addEventListener("click", () => {
                ann.comments = ann.comments.filter(item => item.id !== c.id);
                if (activeCommentPinId === c.id) activeCommentPinId = null;
                renderPageCommentPins(surfaceEl, doc, pageNum);
                renderReaderSidebarsOnly(doc);
                markWorkspaceDirty("comments");
                showToast("Comment removed.");
            });

            pinsLayer.append(pin, pop);
        });
    };

    const renderThumbnailsSidebar = doc => {
        const rail = document.getElementById("v2NavRail");
        const thumbsEl = document.getElementById("v2ThumbnailsRail");
        if (!rail || !thumbsEl) return;

        const showNav = Boolean(state.reader.showThumbs && !state.layout.focusedReading);
        rail.hidden = !showNav;
        document.getElementById("v2ToggleThumbsBtn")?.setAttribute("aria-pressed", String(state.reader.showThumbs));
        if (!showNav) return;

        const annotations = getAnnotationsForDoc(doc.id);
        const totalPages = getDocumentTotalPages(doc);
        const rt = livePdfRuntime[doc.id];

        if (thumbIntersectionObserver) {
            thumbIntersectionObserver.disconnect();
            thumbIntersectionObserver = null;
        }

        thumbsEl.replaceChildren();
        const thumbCards = [];

        for (let pNum = 1; pNum <= totalPages; pNum += 1) {
            const pageObj = (doc.pages || [])[pNum - 1] || { pageNumber: pNum, section: `Page ${pNum}`, headings: "", paragraphs: [], callout: "" };
            const isBm = annotations.bookmarks.some(b => b.page === pNum);
            const hasHl = annotations.highlights.some(h => h.page === pNum);
            const hasCmt = annotations.comments.some(c => c.page === pNum);
            const card = document.createElement("button");
            card.type = "button";
            card.dataset.thumbPage = String(pNum);
            card.className = `v2-thumb-card${pNum === state.reader.page ? " is-active" : ""}`;

            const previewBox = document.createElement("div");
            previewBox.className = "v2-thumb-preview-box";

            if (rt && rt.pdfDoc) {
                const canvas = document.createElement("canvas");
                canvas.className = "v2-thumb-canvas";
                canvas.dataset.rendered = "false";
                previewBox.appendChild(canvas);
            } else {
                const mini = document.createElement("div");
                mini.className = "v2-thumb-mini-page";
                mini.innerHTML = `
                    <div class="v2-thumb-mini-title">${escapeHtml(pageObj.section || `Page ${pNum}`)}</div>
                    ${pageObj.headings ? `<div class="v2-thumb-mini-sub">${escapeHtml(pageObj.headings)}</div>` : ""}
                    <div class="v2-thumb-mini-lines">
                        <span style="width:94%"></span>
                        <span style="width:88%"></span>
                        <span style="width:92%"></span>
                        <span style="width:70%"></span>
                        <span style="width:85%"></span>
                    </div>
                    ${pageObj.callout ? `<div class="v2-thumb-mini-callout"></div>` : ""}
                `;
                previewBox.appendChild(mini);
            }

            if (isBm) {
                const flag = document.createElement("span");
                flag.className = "v2-thumb-bm-flag";
                flag.textContent = "★";
                flag.title = "Bookmarked";
                previewBox.appendChild(flag);
            }

            const footer = document.createElement("div");
            footer.className = "v2-thumb-footer";
            const indicator = [hasHl ? "●" : "", hasCmt ? "💬" : ""].filter(Boolean).join(" ");
            footer.innerHTML = `<span>Page ${pNum}</span><span>${indicator}</span>`;

            card.append(previewBox, footer);
            card.addEventListener("click", () => {
                scrollToReaderPage(pNum, { smooth: true, flash: false });
            });
            thumbsEl.appendChild(card);
            thumbCards.push(card);
        }

        if (rt && rt.pdfDoc && typeof IntersectionObserver !== "undefined") {
            thumbIntersectionObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const card = entry.target;
                    const pNum = Number(card.dataset.thumbPage);
                    const canvas = card.querySelector("canvas.v2-thumb-canvas");
                    if (!canvas || canvas.dataset.rendered === "true") return;
                    canvas.dataset.rendered = "true";
                    rt.pdfDoc.getPage(pNum).then(pdfPage => {
                        const vp = pdfPage.getViewport({ scale: 0.24 });
                        canvas.width = vp.width;
                        canvas.height = vp.height;
                        pdfPage.render({ canvasContext: canvas.getContext("2d"), viewport: vp });
                    }).catch(() => { canvas.dataset.rendered = "false"; });
                });
            }, { root: thumbsEl, rootMargin: "240px 0px" });
            thumbCards.forEach(c => thumbIntersectionObserver.observe(c));
        }
    };

    const renderAnnotationsDrawer = doc => {
        const drawer = document.getElementById("v2AnnotationsDrawer");
        const list = document.getElementById("v2AnnotationsList");
        const badge = document.getElementById("v2AnnotationsCountBadge");
        const toggleBtn = document.getElementById("v2ToggleAnnotationsBtn");
        if (!drawer || !list) return;

        const ann = getAnnotationsForDoc(doc.id);
        const totalCount = ann.highlights.length + ann.bookmarks.length + ann.comments.length;
        if (badge) {
            badge.textContent = String(totalCount);
            badge.hidden = totalCount === 0;
        }
        if (toggleBtn) {
            toggleBtn.setAttribute("aria-expanded", String(Boolean(state.reader.annotationsOpen)));
        }
        drawer.hidden = !state.reader.annotationsOpen;
        if (!state.reader.annotationsOpen) return;

        document.querySelectorAll("[data-ann-filter]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.annFilter === state.reader.annFilter);
        });

        const items = [];
        if (state.reader.annFilter === "all" || state.reader.annFilter === "highlights") {
            ann.highlights.forEach(h => items.push({ kind: "highlight", page: h.page, item: h }));
        }
        if (state.reader.annFilter === "all" || state.reader.annFilter === "bookmarks") {
            ann.bookmarks.forEach(b => items.push({ kind: "bookmark", page: b.page, item: b }));
        }
        if (state.reader.annFilter === "all" || state.reader.annFilter === "comments") {
            ann.comments.forEach(c => items.push({ kind: "comment", page: c.page, item: c }));
        }
        items.sort((a, b) => a.page - b.page);

        list.replaceChildren();
        if (!items.length) {
            list.innerHTML = `<div class="v2-outline-empty">No ${state.reader.annFilter === "all" ? "highlights, bookmarks, or comments" : state.reader.annFilter} saved for this document yet.</div>`;
            return;
        }

        items.forEach(entry => {
            const card = document.createElement("div");
            card.className = "v2-ann-card";
            const labelMap = { highlight: "Highlight", bookmark: "Bookmark", comment: "Comment" };
            const quoteText = entry.kind === "bookmark"
                ? (entry.item.text || entry.item.label || `Bookmarked Page ${entry.page}`)
                : (entry.item.text || `Page ${entry.page}`);

            card.innerHTML = `
                <div class="v2-ann-card-top">
                    <span class="v2-ann-kind-tag">
                        <span class="v2-ann-dot" data-color="${escapeHtml(entry.item.color || "green")}"></span>
                        ${labelMap[entry.kind]}
                    </span>
                    <span>Page ${entry.page}</span>
                </div>
                <div class="v2-ann-quote">${escapeHtml(quoteText.slice(0, 140))}${quoteText.length > 140 ? "..." : ""}</div>
                ${entry.item.comment ? `<div class="v2-ann-comment-text">${escapeHtml(entry.item.comment)}</div>` : ""}
                <div class="v2-ann-card-actions">
                    <button type="button" class="v2-mini-btn v2-ann-del-btn">Remove</button>
                </div>
            `;
            card.addEventListener("click", () => {
                if (entry.kind === "comment") {
                    activeCommentPinId = entry.item.id;
                }
                scrollToReaderPage(entry.page, { smooth: true, flash: true });
                if (entry.kind === "comment") {
                    const pageCard = document.querySelector(`.v2-pdf-page-card[data-page-number="${entry.page}"]`);
                    const surface = pageCard?.querySelector(".v2-pdfjs-page-wrap") || pageCard?.querySelector(".v2-pdf-page");
                    if (surface) renderPageCommentPins(surface, doc, entry.page);
                }
            });
            card.querySelector(".v2-ann-del-btn").addEventListener("click", evt => {
                evt.stopPropagation();
                if (entry.kind === "highlight") {
                    ann.highlights = ann.highlights.filter(x => x.id !== entry.item.id);
                    markWorkspaceDirty("highlights");
                } else if (entry.kind === "bookmark") {
                    ann.bookmarks = ann.bookmarks.filter(x => x.id !== entry.item.id);
                    markWorkspaceDirty("bookmarks");
                } else {
                    ann.comments = ann.comments.filter(x => x.id !== entry.item.id);
                    if (activeCommentPinId === entry.item.id) activeCommentPinId = null;
                    markWorkspaceDirty("comments");
                }
                refreshSinglePdfPageAnnotations(doc, entry.page);
                renderReaderSidebarsOnly(doc);
            });
            list.appendChild(card);
        });
    };

    const renderReaderSidebarsOnly = doc => {
        renderThumbnailsSidebar(doc);
        renderAnnotationsDrawer(doc);
    };

    const updateActivePageIndicators = pageNum => {
        const doc = getActiveDocument();
        const total = getDocumentTotalPages(doc);
        state.reader.page = Math.max(1, Math.min(total, pageNum));

        const pageJump = document.getElementById("v2PageJumpInput");
        if (pageJump && document.activeElement !== pageJump) {
            pageJump.value = String(state.reader.page);
        }

        const ann = getAnnotationsForDoc(doc.id);
        const isBookmarked = ann.bookmarks.some(b => b.page === state.reader.page);
        const bookmarkBtn = document.getElementById("v2BookmarkPageBtn");
        if (bookmarkBtn) {
            bookmarkBtn.classList.toggle("is-active", isBookmarked);
            bookmarkBtn.setAttribute("aria-pressed", String(isBookmarked));
        }

        document.querySelectorAll(".v2-pdf-page-card").forEach(card => {
            card.classList.toggle("is-current-page", Number(card.dataset.pageNumber) === state.reader.page);
        });
        document.querySelectorAll(".v2-thumb-card").forEach(card => {
            const active = Number(card.dataset.thumbPage) === state.reader.page;
            card.classList.toggle("is-active", active);
            if (active) card.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });

        const srcLabel = document.getElementById("v2ContextualAiSource");
        if (srcLabel && state.layout.readerAiOpen) {
            srcLabel.textContent = `${doc.name} · Page ${state.reader.page}`;
        }
    };

    const buildStructuredPageContent = (doc, pageNum, totalPages, isBookmarked, pageHighlights, activeFindQuery) => {
        const pageObj = (doc.pages || [])[pageNum - 1] || { pageNumber: pageNum, section: doc.name, headings: "", paragraphs: [""], callout: "" };
        const pageEl = document.createElement("article");
        pageEl.className = "v2-pdf-page";
        pageEl.style.fontSize = `${(state.reader.zoom / 100) * 15.5}px`;

        const header = document.createElement("div");
        header.className = "v2-pdf-page-header";
        header.innerHTML = `<span>${escapeHtml(doc.name)}</span><span>Page ${pageObj.pageNumber} of ${totalPages}${isBookmarked ? " · ★ Bookmarked" : ""}</span>`;

        const content = document.createElement("div");
        content.className = "v2-pdf-page-content";
        content.innerHTML = `
            <h2>${escapeHtml(pageObj.section || doc.name)}</h2>
            ${pageObj.headings ? `<h3>${escapeHtml(pageObj.headings)}</h3>` : ""}
            ${(pageObj.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join("")}
            ${pageObj.callout ? `<div class="v2-pdf-callout">${escapeHtml(pageObj.callout)}</div>` : ""}
        `;

        applyStructuredPageHighlights(content, pageHighlights, activeFindQuery);
        pageEl.append(header, content);
        renderPageCommentPins(pageEl, doc, pageNum);
        return pageEl;
    };

    const renderPdfJsPageCard = async (doc, pageNum, cardEl) => {
        const rt = livePdfRuntime[doc.id];
        if (!rt || !rt.pdfDoc || cardEl.dataset.rendering === "true") return;
        cardEl.dataset.rendering = "true";
        try {
            const pdfPage = await rt.pdfDoc.getPage(pageNum);
            const viewportEl = document.getElementById("v2PdfViewport");
            const availWidth = Math.max(320, (viewportEl?.clientWidth || 720) - 64);
            const baseViewport = pdfPage.getViewport({ scale: 1 });
            let scale = (state.reader.zoom / 100) * (availWidth / baseViewport.width) * 0.92;
            if (state.reader.zoomMode === "fit-width") {
                scale = availWidth / baseViewport.width;
            } else if (state.reader.zoomMode === "fit-page") {
                const availHeight = Math.max(360, (viewportEl?.clientHeight || 640) - 56);
                scale = Math.min(availWidth / baseViewport.width, availHeight / baseViewport.height);
            }
            scale = Math.max(0.45, Math.min(2.8, scale));

            const dpr = window.devicePixelRatio || 1;
            const vp = pdfPage.getViewport({ scale });
            const wrap = document.createElement("div");
            wrap.className = "v2-pdfjs-page-wrap";
            wrap.style.width = `${Math.round(vp.width)}px`;
            wrap.style.height = `${Math.round(vp.height)}px`;

            const canvas = document.createElement("canvas");
            canvas.width = Math.round(vp.width * dpr);
            canvas.height = Math.round(vp.height * dpr);
            canvas.style.width = `${Math.round(vp.width)}px`;
            canvas.style.height = `${Math.round(vp.height)}px`;
            const ctx = canvas.getContext("2d");
            ctx.scale(dpr, dpr);

            const hlLayerDiv = document.createElement("div");
            hlLayerDiv.className = "v2-pdfjs-hl-layer";

            const textLayerDiv = document.createElement("div");
            textLayerDiv.className = "v2-pdfjs-text-layer";

            wrap.append(canvas, hlLayerDiv, textLayerDiv);
            cardEl.replaceChildren(wrap);
            cardEl.dataset.rendered = "true";

            await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;
            const textContent = await pdfPage.getTextContent();
            textContent.items.forEach(item => {
                if (!item.str) return;
                const tx = window.pdfjsLib.Util.transform(vp.transform, item.transform);
                const fontHeight = Math.hypot(tx[2], tx[3]) || 12;
                const span = document.createElement("span");
                span.style.left = `${tx[4]}px`;
                span.style.top = `${tx[5] - fontHeight}px`;
                span.style.fontSize = `${fontHeight}px`;
                span.style.fontFamily = item.fontName || "sans-serif";
                span.textContent = item.str;
                textLayerDiv.appendChild(span);
            });

            const annotations = getAnnotationsForDoc(doc.id);
            const pageHighlights = annotations.highlights.filter(h => h.page === pageNum);
            renderPdfJsHighlightsForPage(wrap, textLayerDiv, hlLayerDiv, pageHighlights);
            renderPageCommentPins(wrap, doc, pageNum);
        } catch {
            cardEl.innerHTML = `<div class="v2-pdfjs-placeholder">Unable to render Page ${pageNum}.</div>`;
        } finally {
            cardEl.dataset.rendering = "false";
        }
    };

    const refreshSinglePdfPageAnnotations = (doc, pageNum) => {
        const card = document.querySelector(`.v2-pdf-page-card[data-page-number="${pageNum}"]`);
        if (!card) return;
        const ann = getAnnotationsForDoc(doc.id);
        const totalPages = getDocumentTotalPages(doc);
        const isBookmarked = ann.bookmarks.some(b => b.page === pageNum);
        const pageHighlights = ann.highlights.filter(h => h.page === pageNum);
        const activeFindQuery = document.getElementById("v2FindBar")?.hidden ? "" : (document.getElementById("v2FindInput")?.value.trim() || "");
        const rt = livePdfRuntime[doc.id];

        if (rt && rt.pdfDoc) {
            const wrap = card.querySelector(".v2-pdfjs-page-wrap");
            const textLayer = wrap?.querySelector(".v2-pdfjs-text-layer");
            const hlLayer = wrap?.querySelector(".v2-pdfjs-hl-layer");
            if (wrap && textLayer && hlLayer) {
                renderPdfJsHighlightsForPage(wrap, textLayer, hlLayer, pageHighlights);
                renderPageCommentPins(wrap, doc, pageNum);
            }
        } else {
            const pageEl = buildStructuredPageContent(doc, pageNum, totalPages, isBookmarked, pageHighlights, activeFindQuery);
            card.replaceChildren(pageEl);
        }
    };

    const scrollToReaderPage = (pageNum, { smooth = true, flash = false } = {}) => {
        if (!state.activeDocId) return;
        const doc = getActiveDocument();
        const total = getDocumentTotalPages(doc);
        const clamped = Math.max(1, Math.min(total, pageNum));
        updateActivePageIndicators(clamped);
        const card = document.querySelector(`.v2-pdf-page-card[data-page-number="${clamped}"]`);
        if (!card) return;
        const rt = livePdfRuntime[doc.id];
        if (rt && rt.pdfDoc && card.dataset.rendered !== "true") {
            renderPdfJsPageCard(doc, clamped, card);
        }
        card.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
        if (flash) {
            card.classList.add("is-flash");
            window.setTimeout(() => card.classList.remove("is-flash"), 1100);
        }
    };

    const renderReader = () => {
        if (!state.activeDocId) return;
        const doc = getActiveDocument();
        const totalPages = getDocumentTotalPages(doc);
        state.reader.page = Math.max(1, Math.min(state.reader.page, totalPages));
        const rt = livePdfRuntime[doc.id];

        document.getElementById("v2ReaderDocTitle").textContent = doc.name;
        const badge = document.getElementById("v2ReaderDocBadge");
        if (badge) {
            if (doc.id.startsWith("v1-")) {
                badge.textContent = "Study V1 Mirror";
                badge.hidden = false;
            } else if (doc.isLocalBinary && !rt?.pdfDoc && !rt?.objectUrl) {
                badge.textContent = "Re-upload PDF for full layout";
                badge.hidden = false;
            } else {
                badge.hidden = true;
            }
        }

        const pageJump = document.getElementById("v2PageJumpInput");
        if (pageJump) {
            pageJump.value = String(state.reader.page);
            pageJump.max = String(totalPages);
        }
        document.getElementById("v2TotalPagesLabel").textContent = String(totalPages);

        const zoomSelect = document.getElementById("v2ZoomSelect");
        if (zoomSelect) {
            const valStr = String(state.reader.zoom);
            if (!Array.from(zoomSelect.options).some(o => o.value === valStr)) {
                const opt = document.createElement("option");
                opt.value = valStr;
                opt.textContent = `${valStr}%`;
                zoomSelect.appendChild(opt);
            }
            zoomSelect.value = valStr;
        }

        document.getElementById("v2FitWidthBtn")?.classList.toggle("is-active", state.reader.zoomMode === "fit-width");
        document.getElementById("v2FitPageBtn")?.classList.toggle("is-active", state.reader.zoomMode === "fit-page");

        const notesCta = document.getElementById("v2ReaderToggleNotesBtn");
        if (notesCta) notesCta.classList.toggle("is-active", Boolean(state.layout.showNotes));

        const askAiBtn = document.getElementById("v2ReaderAskAiBtn");
        if (askAiBtn) askAiBtn.classList.toggle("is-active", Boolean(state.layout.readerAiOpen));

        renderReaderSidebarsOnly(doc);

        const viewport = document.getElementById("v2PdfViewport");
        const stage = document.getElementById("v2PdfStage");
        if (!stage || !viewport) return;

        if (readerIntersectionObserver) {
            readerIntersectionObserver.disconnect();
            readerIntersectionObserver = null;
        }

        const prevScrollTop = viewport.scrollTop;
        const annotations = getAnnotationsForDoc(doc.id);
        const activeFindQuery = document.getElementById("v2FindBar")?.hidden ? "" : (document.getElementById("v2FindInput")?.value.trim() || "");

        stage.replaceChildren();
        const cards = [];

        for (let pNum = 1; pNum <= totalPages; pNum += 1) {
            const card = document.createElement("div");
            card.className = `v2-pdf-page-card${pNum === state.reader.page ? " is-current-page" : ""}${state.reader.zoomMode === "fit-width" ? " is-fit-width" : state.reader.zoomMode === "fit-page" ? " is-fit-page" : ""}`;
            card.dataset.pageNumber = String(pNum);

            if (rt && rt.pdfDoc) {
                card.dataset.rendered = "false";
                const ph = document.createElement("div");
                ph.className = "v2-pdfjs-placeholder";
                ph.textContent = `Loading Page ${pNum}...`;
                card.appendChild(ph);
            } else {
                const isBm = annotations.bookmarks.some(b => b.page === pNum);
                const pageHighlights = annotations.highlights.filter(h => h.page === pNum);
                card.appendChild(buildStructuredPageContent(doc, pNum, totalPages, isBm, pageHighlights, activeFindQuery));
            }

            stage.appendChild(card);
            cards.push(card);
        }

        if (rt && rt.pdfDoc && typeof IntersectionObserver !== "undefined") {
            readerIntersectionObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const card = entry.target;
                    if (card.dataset.rendered !== "true") {
                        renderPdfJsPageCard(doc, Number(card.dataset.pageNumber), card);
                    }
                });
            }, { root: viewport, rootMargin: "700px 0px" });
            cards.forEach(c => readerIntersectionObserver.observe(c));
        }

        updateActivePageIndicators(state.reader.page);
        if (prevScrollTop > 0) {
            viewport.scrollTop = prevScrollTop;
        } else if (state.reader.page > 1) {
            scrollToReaderPage(state.reader.page, { smooth: false });
        }
    };

    const getActiveEditorContext = () => {
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.id === "v2NotesEditor" || activeEl.closest?.("#v2NotesEditor"))) return "notes";
        if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.isContentEditable)) return "native";
        if (state.layout.showNotes) return "notes";
        return "none";
    };

    const updateUndoRedoButtons = () => {
        const hasNote = Boolean(state.activeNoteId || (state.layout.showNotes && !isWorkspaceEmpty()));
        let canUndo = false;
        let canRedo = false;
        if (hasNote && state.activeNoteId) {
            const hist = getDocHistory(state.activeNoteId);
            canUndo = hist.undo.length > 1;
            canRedo = hist.redo.length > 0;
        }
        ["v2ToolbarUndoBtn", "v2NoteUndoBtn"].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = !canUndo;
        });
        ["v2ToolbarRedoBtn", "v2NoteRedoBtn"].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = !canRedo;
        });
    };

    const renderNoteSwitcherMenu = () => {
        const menu = document.getElementById("v2NoteSwitcherMenu");
        if (!menu) return;
        const notes = getNoteFiles();
        menu.replaceChildren();

        const title = document.createElement("div");
        title.className = "v2-popover-title";
        title.textContent = "Your Notebooks";
        menu.appendChild(title);

        notes.forEach(n => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `v2-menu-option${n.id === state.activeNoteId ? " is-active" : ""}`;
            const label = n.name.replace(/\.note$/i, "");
            const tag = n.linkedDocId ? "Linked" : "Standalone";
            btn.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(label)}</span><small>${tag}</small>`;
            btn.addEventListener("click", () => {
                closeAllPopovers();
                state.activeNoteId = n.id;
                if (n.linkedDocId && getDocumentFiles().some(d => d.id === n.linkedDocId) && !state.activeDocId) {
                    state.activeDocId = n.linkedDocId;
                }
                renderNotesEditor();
            });
            menu.appendChild(btn);
        });

        const sep = document.createElement("div");
        sep.className = "v2-menu-sep";
        menu.appendChild(sep);

        if (state.activeDocId) {
            const newLinked = document.createElement("button");
            newLinked.type = "button";
            newLinked.className = "v2-menu-option";
            newLinked.textContent = "+ New Note for Active PDF";
            newLinked.addEventListener("click", () => { closeAllPopovers(); createNewNotebook(true); });
            menu.appendChild(newLinked);
        }

        const newStandalone = document.createElement("button");
        newStandalone.type = "button";
        newStandalone.className = "v2-menu-option";
        newStandalone.textContent = "+ New Standalone Note";
        newStandalone.addEventListener("click", () => { closeAllPopovers(); createNewNotebook(false); });
        menu.appendChild(newStandalone);
    };

    const createNewNotebook = linkToActivePdf => {
        const doc = linkToActivePdf && state.activeDocId ? getActiveDocument() : null;
        const wrap = document.createElement("div");
        const input = document.createElement("input");
        input.type = "text";
        input.className = "v2-modal-input";
        input.placeholder = doc ? `${doc.name.replace(/\.[^/.]+$/, "")} Notes` : "Untitled Study Note";
        wrap.appendChild(input);

        openDialogModal({
            title: doc ? "New Linked Note" : "New Standalone Note",
            bodyEl: wrap,
            confirmLabel: "Create Note",
            onConfirm: () => {
                const rawTitle = input.value.trim() || (doc ? `${doc.name.replace(/\.[^/.]+$/, "")} Notes` : "Untitled Study Note");
                const newNote = normalizeNoteRecord({
                    id: `note-${Date.now()}`,
                    kind: "note",
                    typeLabel: "Personal Note",
                    name: rawTitle.endsWith(".note") ? rawTitle : `${rawTitle}.note`,
                    parentId: doc?.parentId ?? null,
                    linkedDocId: doc ? doc.id : null,
                    modifiedAt: Math.floor(Date.now() / 1000),
                    sizeLabel: doc ? "Linked Note" : "Standalone Note",
                    favourite: false,
                    noteHtml: `<h2>${escapeHtml(rawTitle)}</h2><p></p>`
                });
                state.files.unshift(newNote);
                state.activeNoteId = newNote.id;
                state.layout.showNotes = true;
                if (!state.activeDocId) state.layout.showReader = false;
                markWorkspaceDirty("notes");
                renderWorkspaceState();
                return true;
            }
        });
        window.setTimeout(() => input.focus(), 20);
    };

    // =========================================================
    // PART 3: NOTEBOOK PAGE STYLES, CUSTOMIZATION & PAGINATION
    // =========================================================

    const syncNotebookPagination = () => {
        const sheet = document.getElementById("v2NotebookSheet");
        const backdrop = document.getElementById("v2NotebookPagesBackdrop");
        const mainCol = document.querySelector(".v2-notebook-main-col");
        const cueCol = document.getElementById("v2CornellCueCol");
        const summaryRow = document.getElementById("v2CornellSummaryRow");
        if (!sheet || !backdrop || !mainCol) return;

        const mode = sheet.dataset.nbMode || "notebook";
        if (mode === "document") {
            backdrop.replaceChildren();
            return;
        }

        const pageHeight = sheet.dataset.nbSize === "letter" ? 860 : 920;
        const summaryH = summaryRow && !summaryRow.hidden ? summaryRow.offsetHeight : 0;
        const contentHeight = Math.max(mainCol.scrollHeight, cueCol && !cueCol.hidden ? cueCol.scrollHeight : 0) + summaryH;
        const pageCount = Math.max(1, Math.ceil(Math.max(1, contentHeight) / pageHeight));

        if (backdrop.childElementCount !== pageCount) {
            backdrop.replaceChildren();
            for (let i = 1; i <= pageCount; i += 1) {
                const pageSheet = document.createElement("div");
                pageSheet.className = "v2-notebook-page-sheet";
                pageSheet.innerHTML = `<span class="v2-notebook-page-footer">Page ${i} of ${pageCount}</span>`;
                backdrop.appendChild(pageSheet);
            }
        } else {
            Array.from(backdrop.children).forEach((el, idx) => {
                const footer = el.querySelector(".v2-notebook-page-footer");
                if (footer) footer.textContent = `Page ${idx + 1} of ${pageCount}`;
            });
        }
    };

    const applyNotebookPreferences = note => {
        const prefs = { ...DEFAULT_NOTE_PREFS(), ...(note?.pagePrefs || {}) };
        if (note) note.pagePrefs = prefs;

        const sheet = document.getElementById("v2NotebookSheet");
        if (!sheet) return;
        sheet.dataset.nbMode = prefs.mode;
        sheet.dataset.nbStyle = prefs.style;
        sheet.dataset.nbSpacing = prefs.spacing;
        sheet.dataset.nbLinecolor = prefs.lineColor;
        sheet.dataset.nbMargin = String(Boolean(prefs.leftMargin));
        sheet.dataset.nbBg = prefs.bg;
        sheet.dataset.nbSize = prefs.size;

        const isCornell = prefs.mode === "notebook" && prefs.style === "cornell";
        const cueCol = document.getElementById("v2CornellCueCol");
        const notesLabel = document.getElementById("v2CornellNotesLabel");
        const summaryRow = document.getElementById("v2CornellSummaryRow");
        const cueEditor = document.getElementById("v2CornellCueEditor");
        const summaryEditor = document.getElementById("v2CornellSummaryEditor");

        if (cueCol) cueCol.hidden = !isCornell;
        if (notesLabel) notesLabel.hidden = !isCornell;
        if (summaryRow) summaryRow.hidden = !isCornell;
        if (isCornell && note) {
            if (cueEditor && cueEditor.innerHTML !== (note.cornell?.cuesHtml || "")) {
                cueEditor.innerHTML = note.cornell?.cuesHtml || "";
            }
            if (summaryEditor && summaryEditor.innerHTML !== (note.cornell?.summaryHtml || "")) {
                summaryEditor.innerHTML = note.cornell?.summaryHtml || "";
            }
        }

        // Sync customization menu UI
        document.querySelectorAll("[data-nb-mode]").forEach(b => b.classList.toggle("is-active", b.dataset.nbMode === prefs.mode));
        document.querySelectorAll("[data-nb-style]").forEach(b => b.classList.toggle("is-active", b.dataset.nbStyle === prefs.style));
        document.querySelectorAll("[data-nb-spacing]").forEach(b => b.classList.toggle("is-active", b.dataset.nbSpacing === prefs.spacing));
        document.querySelectorAll("[data-nb-linecolor]").forEach(b => b.classList.toggle("is-active", b.dataset.nbLinecolor === prefs.lineColor));
        document.querySelectorAll("[data-nb-bg]").forEach(b => b.classList.toggle("is-active", b.dataset.nbBg === prefs.bg));
        document.querySelectorAll("[data-nb-size]").forEach(b => b.classList.toggle("is-active", b.dataset.nbSize === prefs.size));

        const marginCheck = document.getElementById("v2NbMarginCheck");
        if (marginCheck) marginCheck.checked = Boolean(prefs.leftMargin);
        const styleWrap = document.getElementById("v2NbStyleOptionsWrap");
        if (styleWrap) styleWrap.style.opacity = prefs.mode === "document" ? "0.45" : "1";

        window.requestAnimationFrame(syncNotebookPagination);
    };

    const renderNotesEditor = () => {
        const note = getActiveNoteFile(true);
        if (!note) return;
        const normalized = normalizeNoteRecord(note);
        note.pagePrefs = normalized.pagePrefs;
        note.cornell = normalized.cornell;

        const linkedDoc = note.linkedDocId ? getDocumentFiles().find(d => d.id === note.linkedDocId) : null;

        document.getElementById("v2NoteTitleInput").value = note.name.replace(/\.note$/i, "");
        const linkBtn = document.getElementById("v2LinkedDocLink");
        if (linkBtn) {
            linkBtn.textContent = linkedDoc ? `Linked to ${linkedDoc.name}` : "Standalone Note";
            linkBtn.classList.toggle("is-linked", Boolean(linkedDoc));
            linkBtn.title = linkedDoc ? `Open ${linkedDoc.name} in PDF Reader` : "Not linked to a PDF";
        }

        const editor = document.getElementById("v2NotesEditor");
        if (editor && editor.innerHTML !== note.noteHtml) {
            editor.innerHTML = note.noteHtml || "";
        }
        applyNotebookPreferences(note);
        getDocHistory(note.id);
        updateUndoRedoButtons();
        renderNoteSwitcherMenu();
    };

    const pushNoteSnapshot = html => {
        const note = getActiveNoteFile(false);
        if (!note) return;
        const hist = getDocHistory(note.id);
        if (hist.undo[hist.undo.length - 1] !== html) {
            hist.undo.push(html);
            if (hist.undo.length > 50) hist.undo.shift();
            hist.redo = [];
        }
        updateUndoRedoButtons();
    };

    const syncNoteFromDom = () => {
        const editor = document.getElementById("v2NotesEditor");
        const note = getActiveNoteFile(false);
        if (!editor || !note) return;
        note.noteHtml = editor.innerHTML;
        note.modifiedAt = Math.floor(Date.now() / 1000);
        pushNoteSnapshot(note.noteHtml);
        markWorkspaceDirty("notes");
        window.requestAnimationFrame(syncNotebookPagination);
    };

    const performNoteUndo = () => {
        if (!state.activeNoteId) return;
        const note = getActiveNoteFile(false);
        if (!note) return;
        const hist = getDocHistory(note.id);
        if (hist.undo.length <= 1) return;
        hist.redo.push(hist.undo.pop());
        const previous = hist.undo[hist.undo.length - 1];
        note.noteHtml = previous;
        document.getElementById("v2NotesEditor").innerHTML = previous;
        updateUndoRedoButtons();
        markWorkspaceDirty("notes");
        window.requestAnimationFrame(syncNotebookPagination);
    };

    const performNoteRedo = () => {
        if (!state.activeNoteId) return;
        const note = getActiveNoteFile(false);
        if (!note) return;
        const hist = getDocHistory(note.id);
        if (hist.redo.length === 0) return;
        const next = hist.redo.pop();
        hist.undo.push(next);
        note.noteHtml = next;
        document.getElementById("v2NotesEditor").innerHTML = next;
        updateUndoRedoButtons();
        markWorkspaceDirty("notes");
        window.requestAnimationFrame(syncNotebookPagination);
    };

    const insertHtmlAtEditorEndOrSelection = html => {
        const editor = document.getElementById("v2NotesEditor");
        if (!editor) return;
        editor.focus();
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
            document.execCommand("insertHTML", false, html);
        } else {
            editor.insertAdjacentHTML("beforeend", html);
        }
        syncNoteFromDom();
    };

    const applyEditorCommand = cmd => {
        const editor = document.getElementById("v2NotesEditor");
        if (!editor) return;
        if (cmd === "insertLink") {
            const selText = window.getSelection()?.toString().trim() || "";
            const wrap = document.createElement("div");
            wrap.className = "v2-field-group";
            wrap.innerHTML = `
                <label>Link Text</label>
                <input type="text" id="v2LinkTextInput" class="v2-modal-input" value="${escapeHtml(selText)}" placeholder="Reference title">
                <label>URL</label>
                <input type="url" id="v2LinkUrlInput" class="v2-modal-input" placeholder="https://...">
            `;
            openDialogModal({
                title: "Insert Link",
                bodyEl: wrap,
                confirmLabel: "Insert Link",
                onConfirm: () => {
                    const url = document.getElementById("v2LinkUrlInput").value.trim();
                    const label = document.getElementById("v2LinkTextInput").value.trim() || url;
                    if (!url) return false;
                    insertHtmlAtEditorEndOrSelection(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>&nbsp;`);
                    return true;
                }
            });
            return;
        }
        if (cmd === "insertImage") {
            document.getElementById("v2NoteImageInput")?.click();
            return;
        }
        if (cmd === "insertMath") {
            const wrap = document.createElement("div");
            wrap.className = "v2-field-group";
            wrap.innerHTML = `
                <label>Equation Expression</label>
                <input type="text" id="v2MathExprInput" class="v2-modal-input" placeholder="e.g., θ_{t+1} = θ_t − η ∇L(θ_t)">
                <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;">
                    ${["∑", "∫", "∂", "∇", "θ", "η", "α", "β", "λ", "≤", "≥", "→", "≈", "√"].map(sym => `<button type="button" class="v2-mini-btn v2-math-sym-btn">${sym}</button>`).join("")}
                </div>
            `;
            wrap.querySelectorAll(".v2-math-sym-btn").forEach(btn => {
                btn.addEventListener("click", () => {
                    const inp = document.getElementById("v2MathExprInput");
                    inp.value += btn.textContent;
                    inp.focus();
                });
            });
            openDialogModal({
                title: "Insert Mathematical Equation",
                bodyEl: wrap,
                confirmLabel: "Insert Equation",
                onConfirm: () => {
                    const expr = document.getElementById("v2MathExprInput").value.trim();
                    if (!expr) return false;
                    insertHtmlAtEditorEndOrSelection(`<div class="v2-math-block" contenteditable="false">${escapeHtml(expr)}</div><p><br></p>`);
                    return true;
                }
            });
            window.setTimeout(() => document.getElementById("v2MathExprInput")?.focus(), 20);
            return;
        }

        editor.focus();
        if (cmd === "h1" || cmd === "h2" || cmd === "h3" || cmd === "p" || cmd === "blockquote") {
            document.execCommand("formatBlock", false, `<${cmd}>`);
        } else if (cmd === "insertTable") {
            document.execCommand(
                "insertHTML",
                false,
                `<table><thead><tr><th>Concept</th><th>Mechanism</th><th>Key Takeaway</th></tr></thead><tbody><tr><td>Term 1</td><td>How it works</td><td>Why it matters</td></tr></tbody></table><p><br></p>`
            );
        } else if (cmd === "codeBlock") {
            const selText = window.getSelection()?.toString() || "// Write code or pseudocode here";
            document.execCommand("insertHTML", false, `<pre><code>${escapeHtml(selText)}</code></pre><p><br></p>`);
        } else {
            document.execCommand(cmd, false, null);
        }
        syncNoteFromDom();
    };

    // =========================================================
    // PART 2: TWO-STATE LAYOUT (STATE A: PDF+AI, STATE B: PDF+AI LEFT / NOTES RIGHT)
    // =========================================================

    const applyWorkspaceLayout = () => {
        const grid = document.getElementById("v2WorkspaceGrid");
        const leftCol = document.getElementById("v2LeftColumn");
        const readerPane = document.getElementById("v2ReaderPane");
        const notesPane = document.getElementById("v2NotesPane");
        const mainSplitter = document.getElementById("v2MainSplitter");
        const leftSplitter = document.getElementById("v2LeftColumnSplitter");
        const contextualAiPane = document.getElementById("v2ContextualAiPane");
        const mobileTabs = document.getElementById("v2MobileWorkspaceTabs");
        const focusedBar = document.getElementById("v2FocusedExitBar");
        if (!grid || !leftCol) return;

        appRoot.style.setProperty("--v2-reader-width", `${state.layout.readerPct}%`);
        appRoot.style.setProperty("--v2-ai-col-width", `${state.layout.aiColPct}%`);
        appRoot.style.setProperty("--v2-ai-row-height", `${state.layout.aiRowPct}%`);
        appRoot.classList.toggle("is-focused-reading", Boolean(state.layout.focusedReading && state.destination === "workspace" && !isWorkspaceEmpty()));

        const hasDoc = Boolean(state.activeDocId);
        const showReader = Boolean(hasDoc && state.layout.showReader);
        const showNotes = Boolean(state.layout.showNotes && !state.layout.focusedReading);
        const showAiInReader = Boolean(showReader && state.layout.readerAiOpen && !state.layout.focusedReading);

        grid.dataset.hasNotes = String(showNotes);
        grid.dataset.hasAi = String(showAiInReader);

        if (showReader && !showNotes && !showAiInReader) state.layout.mobilePane = "reader";
        if (!showReader && showNotes) state.layout.mobilePane = "notes";
        grid.dataset.mobilePane = state.layout.mobilePane;

        leftCol.hidden = !showReader;
        readerPane.hidden = !showReader;
        notesPane.hidden = !showNotes;
        mainSplitter.hidden = !(showReader && showNotes);
        if (contextualAiPane) contextualAiPane.hidden = !showAiInReader;
        if (leftSplitter) leftSplitter.hidden = !(showReader && showAiInReader);
        if (focusedBar) focusedBar.hidden = !state.layout.focusedReading;

        if (mobileTabs) {
            mobileTabs.hidden = !(showReader && (showNotes || showAiInReader));
            const aiTab = mobileTabs.querySelector('[data-mobile-pane="ai"]');
            if (aiTab) aiTab.hidden = !showAiInReader;
            const notesTab = mobileTabs.querySelector('[data-mobile-pane="notes"]');
            if (notesTab) notesTab.hidden = !showNotes;
        }

        document.querySelectorAll("[data-mobile-pane]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.mobilePane === state.layout.mobilePane);
        });
    };

    const setLayoutPreset = preset => {
        if (isWorkspaceEmpty()) return;
        state.layout.preset = preset;
        state.layout.focusedReading = false;
        if (preset === "pdf-only") {
            if (!state.activeDocId) {
                showToast("Open a PDF from Library to switch to PDF view.");
                return;
            }
            state.layout.showReader = true;
            state.layout.showNotes = false;
        } else if (preset === "split") {
            if (!state.activeDocId) {
                showToast("Open a PDF from Library to view side-by-side with Notes.");
                return;
            }
            state.layout.showReader = true;
            state.layout.showNotes = true;
            state.layout.readerPct = 55;
            state.layout.mobilePane = "reader";
        } else if (preset === "notes-only") {
            state.layout.showReader = false;
            state.layout.showNotes = true;
            state.layout.mobilePane = "notes";
        } else if (preset === "focused-reading") {
            if (!state.activeDocId) {
                showToast("Open a PDF from Library to enter Focused Reading.");
                return;
            }
            state.layout.showReader = true;
            state.layout.showNotes = false;
            state.layout.readerAiOpen = false;
            state.layout.focusedReading = true;
        }
        renderWorkspaceState();
        scheduleAutoSave();
    };

    const togglePersonalNotesPanel = () => {
        if (isWorkspaceEmpty()) return;
        if (state.layout.focusedReading) state.layout.focusedReading = false;
        if (state.layout.showNotes && !state.layout.showReader) {
            if (state.activeDocId) {
                state.layout.showReader = true;
                state.layout.showNotes = false;
                state.layout.preset = "pdf-only";
            } else {
                showToast("Standalone note is currently open.");
                return;
            }
        } else {
            state.layout.showNotes = !state.layout.showNotes;
            if (state.layout.showNotes) {
                if (!state.activeNoteId) getActiveNoteFile(true);
                state.layout.preset = state.layout.showReader ? "split" : "notes-only";
                state.layout.mobilePane = "notes";
            } else {
                state.layout.preset = "pdf-only";
                state.layout.mobilePane = "reader";
            }
        }
        renderWorkspaceState();
        scheduleAutoSave();
    };

    // =========================================================
    // C. CONTEXTUAL AI & AI WORKSPACE
    // =========================================================

    const getActiveConversation = () => {
        let conv = state.tutor.conversations.find(c => c.id === state.tutor.activeChatId);
        if (!conv) {
            const doc = getAiContextDocument();
            conv = {
                id: `chat-${Date.now()}`,
                title: `${doc.name.replace(/\.[^/.]+$/, "")} Discussion`,
                docId: doc.id,
                timestamp: Math.floor(Date.now() / 1000),
                messages: [
                    {
                        role: "assistant",
                        title: `AI Tutor — ${doc.name}`,
                        body: "Ask a question about this document or select text in the Reader for contextual help (simulated prototype).",
                        citation: { doc: doc.name, section: doc.pages?.[0]?.section || "Overview", page: "Page 1" }
                    }
                ]
            };
            state.tutor.conversations.unshift(conv);
            state.tutor.activeChatId = conv.id;
        }
        return conv;
    };

    const buildSimulatedTutorReply = (question, action, excerpt, doc, pageNumOverride = null) => {
        const pageNum = pageNumOverride || state.reader.page || 1;
        const refPage = doc.pages?.[Math.min(pageNum - 1, Math.max(0, (doc.pages?.length || 1) - 1))] || { section: `Page ${pageNum}`, pageNumber: pageNum };
        const focusExcerpt = excerpt ? `“${excerpt.slice(0, 140)}${excerpt.length > 140 ? "..." : ""}”` : `**${refPage.section}**`;

        if (action === "summarize") {
            return {
                title: "Concise Summary (Simulated AI)",
                body: `Based on ${focusExcerpt} in **${doc.name}** (Page ${pageNum}):\n• Captures the core relationship in ${refPage.section}.\n• Connects the mechanism to practical tradeoffs on Page ${pageNum}.`,
                citation: { doc: doc.name, docId: doc.id, section: refPage.section, page: `Page ${pageNum}`, pageNum }
            };
        }
        if (action === "simplify") {
            return {
                title: "Plain-Language Breakdown (Simulated AI)",
                body: `In simple terms, ${focusExcerpt} describes taking small, predictable feedback steps rather than guessing all at once.`,
                citation: { doc: doc.name, docId: doc.id, section: refPage.section, page: `Page ${pageNum}`, pageNum }
            };
        }
        if (action === "examples") {
            return {
                title: "Concrete Study Example (Simulated AI)",
                body: `Example grounded in **${refPage.section}** (Page ${pageNum}): apply the rule on a small initial state, measure error, and observe convergence.`,
                citation: { doc: doc.name, docId: doc.id, section: refPage.section, page: `Page ${pageNum}`, pageNum }
            };
        }
        return {
            title: "Document-Grounded Explanation (Simulated AI)",
            body: `Regarding **“${question.slice(0, 100)}”**: Within **${refPage.section}** (Page ${pageNum}), ${focusExcerpt} highlights how the underlying mechanism preserves stability and accuracy.`,
            citation: { doc: doc.name, docId: doc.id, section: refPage.section, page: `Page ${pageNum}`, pageNum }
        };
    };

    const insertAiMessageIntoNotes = msg => {
        const note = getActiveNoteFile(true);
        const docId = msg.citation?.docId || state.activeDocId || "";
        const docName = msg.citation?.doc || getAiContextDocument().name;
        const pageNum = msg.citation?.pageNum || state.reader.page || 1;
        const refBadge = docId
            ? `<p><button type="button" class="v2-note-source-ref" contenteditable="false" data-doc-id="${escapeHtml(docId)}" data-page="${pageNum}">Source: ${escapeHtml(docName)} · Page ${pageNum}</button></p>`
            : "";
        const formattedBody = escapeHtml(msg.body).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
        const block = `<blockquote><p><strong>${escapeHtml(msg.title || "AI Explanation")}</strong></p><p>${formattedBody}</p>${refBadge}</blockquote><p><br></p>`;

        note.noteHtml = `${note.noteHtml || ""}${block}`;
        note.modifiedAt = Math.floor(Date.now() / 1000);
        pushNoteSnapshot(note.noteHtml);
        markWorkspaceDirty("notes");

        if (state.destination === "workspace") {
            state.layout.showNotes = true;
            state.layout.focusedReading = false;
            state.layout.preset = state.layout.showReader ? "split" : "notes-only";
            state.layout.mobilePane = "notes";
            renderWorkspaceState();
        }
        showToast(`Inserted into Personal Notes with Page ${pageNum} reference.`);
    };

    const renderTutorShellInto = (mountEl, isContextual = false) => {
        if (!mountEl) return;
        const conv = getActiveConversation();
        const titleEl = document.getElementById("v2TutorThreadTitle");
        if (titleEl && !isContextual) titleEl.textContent = conv.title;

        const srcLabel = document.getElementById("v2ContextualAiSource");
        if (srcLabel && isContextual) {
            const doc = getActiveDocument();
            srcLabel.textContent = `${doc.name} · Page ${state.reader.page}`;
        }

        mountEl.replaceChildren();
        const msgFeed = document.createElement("div");
        msgFeed.className = "v2-tutor-messages";
        conv.messages.forEach(m => {
            const bubble = document.createElement("article");
            bubble.className = `v2-tutor-msg ${m.role === "user" ? "is-user" : "is-ai"}`;
            if (m.role === "user") {
                bubble.textContent = m.body;
            } else {
                const linesHtml = escapeHtml(m.body).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
                bubble.innerHTML = `
                    ${m.title ? `<h4>${escapeHtml(m.title)}</h4>` : ""}
                    <div>${linesHtml}</div>
                    ${m.citation ? `<details class="v2-tutor-citation"><summary>Source: ${escapeHtml(m.citation.section)} (${escapeHtml(m.citation.page)})</summary><div>${escapeHtml(m.citation.doc)}</div></details>` : ""}
                `;
                if (isContextual) {
                    const insertBtn = document.createElement("button");
                    insertBtn.type = "button";
                    insertBtn.className = "v2-tutor-insert-btn";
                    insertBtn.textContent = "+ Insert into Notes";
                    insertBtn.addEventListener("click", () => insertAiMessageIntoNotes(m));
                    bubble.appendChild(insertBtn);
                }
            }
            msgFeed.appendChild(bubble);
        });

        const promptsRow = document.createElement("div");
        promptsRow.className = "v2-tutor-prompts";
        ["Key mechanism in this page?", "Compare methods", "Likely exam questions"].forEach(promptText => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "v2-prompt-chip";
            chip.textContent = promptText;
            chip.addEventListener("click", () => {
                state.tutor.draft = promptText;
                submitTutorPrompt();
            });
            promptsRow.appendChild(chip);
        });

        const actionsRow = document.createElement("div");
        actionsRow.className = "v2-tutor-action-row";
        [["explain", "Explain"], ["summarize", "Summarize"], ["simplify", "Simplify"], ["examples", "Give Examples"]].forEach(([key, label]) => {
            const pill = document.createElement("button");
            pill.type = "button";
            pill.className = `v2-tutor-action-pill${state.tutor.action === key ? " is-active" : ""}`;
            pill.textContent = label;
            pill.addEventListener("click", () => {
                state.tutor.action = key;
                mountActiveTutorView();
            });
            actionsRow.appendChild(pill);
        });

        mountEl.appendChild(msgFeed);

        if (state.tutor.attachedSelection) {
            const banner = document.createElement("div");
            banner.className = "v2-tutor-context-banner";
            const pageTag = state.tutor.attachedPage ? ` (Page ${state.tutor.attachedPage})` : "";
            banner.innerHTML = `<span><strong>Selected Excerpt${pageTag}:</strong> “${escapeHtml(state.tutor.attachedSelection.slice(0, 110))}${state.tutor.attachedSelection.length > 110 ? "..." : ""}”</span>`;
            const clearBtn = document.createElement("button");
            clearBtn.type = "button";
            clearBtn.className = "v2-mini-btn";
            clearBtn.textContent = "×";
            clearBtn.addEventListener("click", () => {
                state.tutor.attachedSelection = "";
                state.tutor.attachedPage = null;
                mountActiveTutorView();
            });
            banner.appendChild(clearBtn);
            mountEl.appendChild(banner);
        }

        mountEl.append(actionsRow, promptsRow);

        const composer = document.createElement("form");
        composer.className = "v2-tutor-composer";
        const textarea = document.createElement("textarea");
        textarea.placeholder = "Ask a follow-up question about this document...";
        textarea.value = state.tutor.draft;
        textarea.addEventListener("input", () => { state.tutor.draft = textarea.value; });
        textarea.addEventListener("keydown", evt => {
            if (evt.key === "Enter" && !evt.shiftKey) {
                evt.preventDefault();
                submitTutorPrompt();
            }
        });
        const sendBtn = document.createElement("button");
        sendBtn.type = "submit";
        sendBtn.className = "v2-btn-accent";
        sendBtn.textContent = "Send";
        composer.addEventListener("submit", evt => {
            evt.preventDefault();
            submitTutorPrompt();
        });
        composer.append(textarea, sendBtn);
        mountEl.appendChild(composer);
        msgFeed.scrollTop = msgFeed.scrollHeight;
    };

    const mountActiveTutorView = () => {
        if (state.destination === "workspace" && state.layout.readerAiOpen && state.activeDocId) {
            renderTutorShellInto(document.getElementById("v2DockTutorMount"), true);
        }
        if (state.destination === "ai" && state.aiMode === "tutor") {
            renderTutorShellInto(document.getElementById("v2FullTutorMount"), false);
        }
    };

    const submitTutorPrompt = () => {
        const query = state.tutor.draft.trim();
        if (!query) return;
        const doc = getAiContextDocument();
        const conv = getActiveConversation();
        if (conv.messages.length <= 1 && conv.title.endsWith("Discussion")) {
            conv.title = query.slice(0, 42);
        }
        conv.timestamp = Math.floor(Date.now() / 1000);
        conv.messages.push({ role: "user", body: query });
        conv.messages.push({
            role: "assistant",
            ...buildSimulatedTutorReply(query, state.tutor.action, state.tutor.attachedSelection, doc, state.tutor.attachedPage || state.reader.page)
        });
        state.tutor.draft = "";
        state.tutor.attachedSelection = "";
        renderPreviousChats();
        mountActiveTutorView();
        scheduleAutoSave();
    };

    const hideSelectionPopovers = () => {
        const pdfPop = document.getElementById("v2SelectionPopover");
        const notesPop = document.getElementById("v2NotesSelectionPopover");
        if (pdfPop) pdfPop.hidden = true;
        if (notesPop) notesPop.hidden = true;
    };

    const positionPopoverNearRange = (pop, rect) => {
        pop.hidden = false;
        const popRect = pop.getBoundingClientRect();
        const top = rect.top > 106 ? rect.top - popRect.height - 8 : rect.bottom + 8;
        const left = Math.min(window.innerWidth - popRect.width - 12, Math.max(12, rect.left));
        pop.style.top = `${Math.max(54, top)}px`;
        pop.style.left = `${left}px`;
    };

    const inspectTextSelections = () => {
        const pdfStage = document.getElementById("v2PdfStage");
        const notesEditor = document.getElementById("v2NotesEditor");
        const pdfPop = document.getElementById("v2SelectionPopover");
        const notesPop = document.getElementById("v2NotesSelectionPopover");
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
            hideSelectionPopovers();
            return;
        }
        const text = sel.toString().trim();
        if (text.length < 2) {
            hideSelectionPopovers();
            return;
        }
        const range = sel.getRangeAt(0);
        const anchorNode = range.commonAncestorContainer || sel.anchorNode;
        const anchorEl = anchorNode?.nodeType === 3 ? anchorNode.parentElement : anchorNode;
        const rect = range.getBoundingClientRect();
        if (!rect || (!rect.width && !rect.height)) {
            hideSelectionPopovers();
            return;
        }

        const pageCard = anchorEl?.closest?.(".v2-pdf-page-card");
        if (pdfStage && pageCard && pdfStage.contains(pageCard) && pdfPop) {
            if (notesPop) notesPop.hidden = true;
            const pageNum = Number(pageCard.dataset.pageNumber || state.reader.page || 1);
            const textContainer = pageCard.querySelector(".v2-pdfjs-text-layer") || pageCard.querySelector(".v2-pdf-page-content");
            const surface = pageCard.querySelector(".v2-pdfjs-page-wrap") || pageCard.querySelector(".v2-pdf-page");
            const offsets = textContainer ? getTextOffsetRangeInContainer(textContainer, range) : null;
            let xPct = 90;
            let yPct = 20;
            if (surface) {
                const sRect = surface.getBoundingClientRect();
                if (sRect.width > 0 && sRect.height > 0) {
                    xPct = Math.max(4, Math.min(96, ((rect.right - sRect.left) / sRect.width) * 100));
                    yPct = Math.max(4, Math.min(96, ((rect.top - sRect.top) / sRect.height) * 100));
                }
            }
            pendingPdfSelection = {
                docId: state.activeDocId,
                page: pageNum,
                text,
                startOffset: offsets?.startOffset ?? null,
                endOffset: offsets?.endOffset ?? null,
                xPct,
                yPct
            };
            positionPopoverNearRange(pdfPop, rect);
        } else if (notesEditor && notesEditor.contains(anchorEl) && notesPop) {
            if (pdfPop) pdfPop.hidden = true;
            pendingNotesSelectionText = text;
            pendingNotesRange = range.cloneRange();
            positionPopoverNearRange(notesPop, rect);
        } else {
            hideSelectionPopovers();
        }
    };

    const triggerContextualAskAi = (selectionObjOrText, actionKey) => {
        const isObj = selectionObjOrText && typeof selectionObjOrText === "object";
        const cleaned = (isObj ? selectionObjOrText.text : selectionObjOrText || "").trim();
        const doc = getActiveDocument();
        const pageNum = (isObj && selectionObjOrText.page) || state.reader.page || 1;
        const action = actionKey === "ask" ? "explain" : actionKey;

        let conv = state.tutor.conversations.find(c => c.docId === doc.id && c.isContextual);
        if (!conv) {
            conv = {
                id: `chat-ctx-${doc.id}-${Date.now()}`,
                title: `${doc.name.replace(/\.[^/.]+$/, "")} · Study Q&A`,
                docId: doc.id,
                isContextual: true,
                timestamp: Math.floor(Date.now() / 1000),
                messages: []
            };
            state.tutor.conversations.unshift(conv);
        }
        state.tutor.activeChatId = conv.id;
        state.tutor.action = action;
        state.tutor.attachedSelection = cleaned;
        state.tutor.attachedPage = pageNum;

        if (cleaned) {
            const verbMap = {
                explain: "Explain this passage",
                summarize: "Summarize this passage",
                simplify: "Simplify this passage",
                examples: "Give concrete examples for this"
            };
            const promptLabel = `${verbMap[action] || "Explain"} (Page ${pageNum}): "${cleaned.slice(0, 120)}${cleaned.length > 120 ? "..." : ""}"`;
            conv.timestamp = Math.floor(Date.now() / 1000);
            conv.messages.push({ role: "user", body: promptLabel });
            conv.messages.push({
                role: "assistant",
                ...buildSimulatedTutorReply(promptLabel, action, cleaned, doc, pageNum)
            });
            state.tutor.draft = "";
        }

        state.layout.showReader = true;
        state.layout.focusedReading = false;
        state.layout.readerAiOpen = true;
        state.reader.annotationsOpen = false;
        state.layout.mobilePane = "ai";
        applyWorkspaceLayout();
        renderAnnotationsDrawer(doc);
        mountActiveTutorView();
        renderPreviousChats();
        hideSelectionPopovers();
        scheduleAutoSave();
        document.querySelector("#v2DockTutorMount textarea")?.focus();
    };

    const buildSimulatedNotesAiPreview = (selectedText, actionKey) => {
        const snippet = selectedText.trim();
        const map = {
            improve: {
                label: "Improve Writing (Simulated Preview)",
                text: `${snippet.charAt(0).toUpperCase()}${snippet.slice(1).replace(/\s+/g, " ")}${/[.!?]$/.test(snippet) ? "" : "."} Specifically, this clarifies the causal relationship and sharpens academic phrasing for revision.`
            },
            explain: {
                label: "Explain Selection (Simulated Preview)",
                text: `Explanation: "${snippet.slice(0, 80)}${snippet.length > 80 ? "..." : ""}" refers to the underlying mechanism connecting input assumptions to measurable outcomes.`
            },
            simplify: {
                label: "Simplify Selection (Simulated Preview)",
                text: `Plain-language version: In short, ${snippet.toLowerCase().slice(0, 100)} means focusing on one steady adjustment at a time instead of abrupt jumps.`
            },
            expand: {
                label: "Expand Selection (Simulated Preview)",
                text: `${snippet} — Furthermore, consider the trade-off between computation cost, stability across edge cases, and generalization performance in practice.`
            },
            summarize: {
                label: "Summarize Selection (Simulated Preview)",
                text: `Key takeaway: ${snippet.slice(0, 90)}${snippet.length > 90 ? "..." : ""}`
            }
        };
        return map[actionKey] || map.improve;
    };

    const triggerNotesSelectionAi = actionKey => {
        if (!pendingNotesSelectionText) return;
        const preview = buildSimulatedNotesAiPreview(pendingNotesSelectionText, actionKey);
        pendingNotesAiResult = preview.text;
        document.getElementById("v2NotesAiPreviewAction").textContent = preview.label;
        document.getElementById("v2NotesAiPreviewBody").textContent = preview.text;
        document.getElementById("v2NotesAiPreviewCard").hidden = false;
        hideSelectionPopovers();
        document.getElementById("v2NotesAiPreviewCard").scrollIntoView({ behavior: "smooth", block: "nearest" });
    };

    const applyNotesAiPreview = mode => {
        const editor = document.getElementById("v2NotesEditor");
        const card = document.getElementById("v2NotesAiPreviewCard");
        if (!editor || !pendingNotesAiResult) return;

        editor.focus();
        if (pendingNotesRange && editor.contains(pendingNotesRange.commonAncestorContainer)) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(pendingNotesRange);
            if (mode === "replace") {
                document.execCommand("insertText", false, pendingNotesAiResult);
            } else {
                pendingNotesRange.collapse(false);
                sel.removeAllRanges();
                sel.addRange(pendingNotesRange);
                document.execCommand("insertHTML", false, `<p>${escapeHtml(pendingNotesAiResult)}</p>`);
            }
        } else {
            editor.insertAdjacentHTML("beforeend", `<p>${escapeHtml(pendingNotesAiResult)}</p>`);
        }
        syncNoteFromDom();
        card.hidden = true;
        pendingNotesAiResult = null;
        pendingNotesRange = null;
        showToast(mode === "replace" ? "Replaced selection (Ctrl+Z to undo)." : "Inserted preview below selection.");
    };

    // Highlight, Bookmark, and Anchored Comment Helpers
    const addHighlightFromSelection = (selObj, color = "green") => {
        if (!state.activeDocId || !selObj || !selObj.text) return;
        const doc = getActiveDocument();
        const ann = getAnnotationsForDoc(doc.id);
        const page = selObj.page || state.reader.page || 1;
        const sOff = selObj.startOffset;
        const eOff = selObj.endOffset;

        let existing = null;
        if (typeof sOff === "number" && typeof eOff === "number") {
            existing = ann.highlights.find(h =>
                h.page === page &&
                typeof h.startOffset === "number" &&
                typeof h.endOffset === "number" &&
                Math.min(h.endOffset, eOff) - Math.max(h.startOffset, sOff) >= Math.min(eOff - sOff, h.endOffset - h.startOffset) * 0.75
            );
        }
        if (!existing) {
            existing = ann.highlights.find(h => h.page === page && h.text === selObj.text && h.startOffset == null);
        }

        if (existing) {
            existing.color = color;
            if (typeof sOff === "number") existing.startOffset = sOff;
            if (typeof eOff === "number") existing.endOffset = eOff;
        } else {
            ann.highlights.push({
                id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                page,
                color,
                text: selObj.text,
                startOffset: typeof sOff === "number" ? sOff : null,
                endOffset: typeof eOff === "number" ? eOff : null,
                createdAt: Math.floor(Date.now() / 1000)
            });
        }
        refreshSinglePdfPageAnnotations(doc, page);
        renderReaderSidebarsOnly(doc);
        markWorkspaceDirty("highlights");
        window.getSelection()?.removeAllRanges();
        showToast(`Applied ${color} highlight.`);
    };

    const toggleBookmarkOnActivePage = (selObjOrText = "") => {
        if (!state.activeDocId) return;
        const doc = getActiveDocument();
        const ann = getAnnotationsForDoc(doc.id);
        const isObj = selObjOrText && typeof selObjOrText === "object";
        const passageText = isObj ? (selObjOrText.text || "") : String(selObjOrText || "");
        const page = (isObj && selObjOrText.page) || state.reader.page || 1;

        if (passageText) {
            ann.bookmarks.push({
                id: `bm-${Date.now()}`,
                page,
                text: passageText,
                label: `Passage on Page ${page}`,
                createdAt: Math.floor(Date.now() / 1000)
            });
            showToast(`Bookmarked passage on Page ${page}.`);
        } else {
            const exists = ann.bookmarks.some(b => b.page === page && !b.text);
            if (exists) {
                ann.bookmarks = ann.bookmarks.filter(b => !(b.page === page && !b.text));
                showToast(`Removed bookmark from Page ${page}.`);
            } else {
                const pageObj = (doc.pages || [])[page - 1];
                ann.bookmarks.push({
                    id: `bm-${Date.now()}`,
                    page,
                    text: "",
                    label: pageObj?.section ? `Page ${page} · ${pageObj.section}` : `Page ${page}`,
                    createdAt: Math.floor(Date.now() / 1000)
                });
                showToast(`Bookmarked Page ${page}.`);
            }
        }
        refreshSinglePdfPageAnnotations(doc, page);
        renderReaderSidebarsOnly(doc);
        updateActivePageIndicators(state.reader.page);
        markWorkspaceDirty("bookmarks");
    };

    const setCommentPlacementMode = active => {
        isPlacingComment = Boolean(active);
        document.getElementById("v2CommentPlaceBar").hidden = !isPlacingComment;
        document.getElementById("v2PdfViewport")?.classList.toggle("is-placing-comment", isPlacingComment);
        document.getElementById("v2AddCommentBtn")?.classList.toggle("is-active", isPlacingComment);
    };

    const openAddCommentDialog = anchor => {
        if (!state.activeDocId) return;
        const doc = getActiveDocument();
        const isObj = anchor && typeof anchor === "object";
        const passageText = isObj ? (anchor.text || "") : String(anchor || "");
        const page = (isObj && anchor.page) || state.reader.page || 1;
        const xPct = isObj && typeof anchor.xPct === "number" ? anchor.xPct : 92;
        const yPct = isObj && typeof anchor.yPct === "number" ? anchor.yPct : 18;
        const startOffset = isObj && typeof anchor.startOffset === "number" ? anchor.startOffset : null;
        const endOffset = isObj && typeof anchor.endOffset === "number" ? anchor.endOffset : null;

        const wrap = document.createElement("div");
        wrap.className = "v2-field-group";
        wrap.innerHTML = `
            ${passageText ? `<p class="v2-modal-note">Anchored to: “${escapeHtml(passageText.slice(0, 120))}${passageText.length > 120 ? "..." : ""}” (Page ${page})</p>` : `<p class="v2-modal-note">Anchored on Page ${page} of ${escapeHtml(doc.name)}</p>`}
            <textarea id="v2CommentInput" class="v2-written-answer" placeholder="Write your annotation comment..."></textarea>
        `;
        openDialogModal({
            title: "Add Annotation Comment",
            bodyEl: wrap,
            confirmLabel: "Add Comment",
            onConfirm: () => {
                const comment = document.getElementById("v2CommentInput").value.trim();
                if (!comment) return false;
                const ann = getAnnotationsForDoc(doc.id);
                const newComment = {
                    id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    page,
                    text: passageText,
                    comment,
                    startOffset,
                    endOffset,
                    xPct,
                    yPct,
                    createdAt: Math.floor(Date.now() / 1000)
                };
                ann.comments.push(newComment);
                activeCommentPinId = newComment.id;
                refreshSinglePdfPageAnnotations(doc, page);
                renderReaderSidebarsOnly(doc);
                markWorkspaceDirty("comments");
                showToast("Comment anchored on page (remember to Save).");
                return true;
            }
        });
        window.setTimeout(() => document.getElementById("v2CommentInput")?.focus(), 20);
    };

    // Compact In-Workspace Find (Ctrl+F)
    const runWorkspaceFind = (jumpToFirst = false) => {
        const query = (document.getElementById("v2FindInput")?.value || "").trim().toLowerCase();
        const countEl = document.getElementById("v2FindCount");
        activeFindMatches = [];
        activeFindIndex = -1;

        if (!query) {
            if (countEl) countEl.textContent = "0 / 0";
            if (state.activeDocId && state.layout.showReader) renderReader();
            return;
        }

        if ((findScope === "all" || findScope === "pdf") && state.activeDocId) {
            const doc = getActiveDocument();
            const rt = livePdfRuntime[doc.id];
            const total = getDocumentTotalPages(doc);
            for (let p = 1; p <= total; p += 1) {
                const pageText = rt?.extractedPages?.[p - 1]
                    || `${doc.pages?.[p - 1]?.section || ""} ${doc.pages?.[p - 1]?.headings || ""} ${(doc.pages?.[p - 1]?.paragraphs || []).join(" ")} ${doc.pages?.[p - 1]?.callout || ""}`;
                if (pageText.toLowerCase().includes(query)) {
                    activeFindMatches.push({ kind: "pdf", page: p });
                }
            }
        }

        if ((findScope === "all" || findScope === "notes") && state.activeNoteId) {
            const note = getActiveNoteFile(false);
            const plain = (note?.noteHtml || "").replace(/<[^>]+>/g, " ").toLowerCase();
            if (plain.includes(query)) {
                activeFindMatches.push({ kind: "notes" });
            }
        }

        if (state.activeDocId && state.layout.showReader) {
            renderReader();
        }
        if (activeFindMatches.length > 0 && jumpToFirst) {
            activeFindIndex = 0;
            focusFindMatch(activeFindMatches[0]);
        }
        if (countEl) {
            countEl.textContent = activeFindMatches.length
                ? `${Math.max(1, activeFindIndex + 1)} / ${activeFindMatches.length}`
                : "0 / 0";
        }
    };

    const focusFindMatch = match => {
        if (!match) return;
        if (match.kind === "pdf") {
            state.layout.showReader = true;
            state.layout.mobilePane = "reader";
            applyWorkspaceLayout();
            scrollToReaderPage(match.page, { smooth: true, flash: true });
        } else if (match.kind === "notes") {
            state.layout.showNotes = true;
            state.layout.mobilePane = "notes";
            applyWorkspaceLayout();
            renderNotesEditor();
        }
    };

    const openWorkspaceFindBar = (preferredScope = "all") => {
        if (isWorkspaceEmpty()) return;
        findScope = preferredScope;
        document.querySelectorAll("[data-find-scope]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.findScope === findScope);
        });
        const bar = document.getElementById("v2FindBar");
        bar.hidden = false;
        const input = document.getElementById("v2FindInput");
        input.focus();
        input.select();
        runWorkspaceFind(false);
    };

    // AI Study Materials Studio
    const buildSimulatedStudyMaterial = (doc, kind, depth, scope) => {
        const pages = doc.pages || [];
        const pageObj = pages[Math.min(state.reader.page - 1, Math.max(0, pages.length - 1))] || { section: "Overview", headings: doc.name, paragraphs: [""], callout: "", pageNumber: 1 };
        const scopeText = scope === "current_page" ? `${pageObj.section} (Page ${pageObj.pageNumber})` : `All ${pages.length} pages`;
        const detailTag = depth.charAt(0).toUpperCase() + depth.slice(1);
        const baseName = doc.name.replace(/\.[^/.]+$/, "");

        const templates = {
            summary: {
                title: `${baseName} — Executive Summary`,
                markdown: `## Executive Overview (${detailTag} · ${scopeText})\n\n${doc.summarySnippet || ""}\n\n### Core Sections Covered\n${pages.map(p => `- **${p.section}**: ${(p.paragraphs[0] || "").slice(0, 120)}...`).join("\n")}`
            },
            detailed_notes: {
                title: `${baseName} — Detailed Study Notes`,
                markdown: `## Structured Study Notes (${detailTag})\n\n### ${pageObj.section}\n- **Core Idea**: ${pageObj.paragraphs[0] || ""}\n- **Mechanism**: ${pageObj.paragraphs[1] || pageObj.callout || ""}`
            },
            topic_explanation: {
                title: `Deep Explanation: ${pageObj.section}`,
                markdown: `## Deep Dive: ${pageObj.headings}\n\n${(pageObj.paragraphs || []).join("\n\n")}`
            },
            exam_prep: {
                title: `${baseName} — Exam Preparation`,
                markdown: `## Exam Priorities (${scopeText})\n\n- **High-Priority Mechanism**: ${pageObj.section}\n- **Core Distinction**: ${pageObj.callout || doc.summarySnippet || ""}\n\n### Practice Questions\n- **3-Mark**: Define the main mechanism in ${pageObj.section}.\n- **5-Mark**: Compare trade-offs across ${(doc.tags || ["concepts"]).join(" vs ")}.`
            },
            revision_sheet: {
                title: `${baseName} — Quick Revision Sheet`,
                markdown: `## Last-Minute Sheet (${detailTag})\n\n- **Scope**: ${scopeText}\n- **Keywords**: ${(doc.tags || []).join(", ")}\n- **Anchor Rule**: ${pageObj.callout || doc.summarySnippet || ""}`
            }
        };
        return templates[kind] || templates.summary;
    };

    const renderMarkdownPreviewSafe = (container, markdown) => {
        container.replaceChildren();
        const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
        let i = 0;
        while (i < lines.length) {
            const trimmed = lines[i].trim();
            if (!trimmed) { i += 1; continue; }
            if (trimmed.startsWith("## ")) {
                const h2 = document.createElement("h2"); h2.textContent = trimmed.slice(3); container.appendChild(h2); i += 1; continue;
            }
            if (trimmed.startsWith("### ")) {
                const h3 = document.createElement("h3"); h3.textContent = trimmed.slice(4); container.appendChild(h3); i += 1; continue;
            }
            if (trimmed.includes("|") && i + 1 < lines.length && lines[i + 1].includes("---")) {
                const parseRow = r => r.replace(/^\||\|$/g, "").split("|").map(c => c.trim());
                const headers = parseRow(trimmed);
                i += 2;
                const table = document.createElement("table");
                const thead = document.createElement("thead");
                const thr = document.createElement("tr");
                headers.forEach(h => { const th = document.createElement("th"); th.textContent = h; thr.appendChild(th); });
                thead.appendChild(thr); table.appendChild(thead);
                const tbody = document.createElement("tbody");
                while (i < lines.length && lines[i].trim().includes("|")) {
                    const tr = document.createElement("tr");
                    const cells = parseRow(lines[i].trim());
                    headers.forEach((_, idx) => { const td = document.createElement("td"); td.textContent = cells[idx] || ""; tr.appendChild(td); });
                    tbody.appendChild(tr); i += 1;
                }
                table.appendChild(tbody); container.appendChild(table); continue;
            }
            if (trimmed.startsWith("- ")) {
                const ul = document.createElement("ul");
                while (i < lines.length && lines[i].trim().startsWith("- ")) {
                    const li = document.createElement("li");
                    li.innerHTML = escapeHtml(lines[i].trim().slice(2)).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
                    ul.appendChild(li); i += 1;
                }
                container.appendChild(ul); continue;
            }
            const p = document.createElement("p");
            p.innerHTML = escapeHtml(trimmed).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
            container.appendChild(p); i += 1;
        }
    };

    const ensureMaterialPreview = (forceGenerate = false) => {
        const doc = getAiContextDocument();
        if (forceGenerate || !state.materialStudio.previewMarkdown) {
            const generated = buildSimulatedStudyMaterial(doc, state.materialStudio.kind, state.materialStudio.depth, state.materialStudio.scope);
            state.materialStudio.previewTitle = generated.title;
            state.materialStudio.previewMarkdown = generated.markdown;
        }
        document.querySelectorAll("[data-material-type]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.materialType === state.materialStudio.kind);
        });
        document.getElementById("v2MaterialDepthSelect").value = state.materialStudio.depth;
        document.getElementById("v2MaterialScopeSelect").value = state.materialStudio.scope;
        document.getElementById("v2MaterialPreviewKind").textContent = state.materialStudio.kind.replace("_", " ").toUpperCase();
        document.getElementById("v2MaterialPreviewTitle").textContent = state.materialStudio.previewTitle;

        const bodyEl = document.getElementById("v2MaterialPreviewBody");
        const rawEl = document.getElementById("v2MaterialRawEditor");
        const editBtn = document.getElementById("v2EditMaterialBtn");
        if (state.materialStudio.editing) {
            bodyEl.hidden = true; rawEl.hidden = false; rawEl.value = state.materialStudio.previewMarkdown; editBtn.textContent = "Done Editing";
        } else {
            bodyEl.hidden = false; rawEl.hidden = true; editBtn.textContent = "Edit Preview";
            renderMarkdownPreviewSafe(bodyEl, state.materialStudio.previewMarkdown);
        }
    };

    // Learn & Practice
    const renderPracticeView = () => {
        const pack = getLearningPackForDoc(getAiContextDocument().id);
        const content = document.getElementById("v2PracticeContent");
        if (!content) return;

        document.querySelectorAll("[data-practice-mode]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.practiceMode === state.practiceMode);
        });

        const topics = new Set(["all"]);
        [...(pack.flashcards || []), ...(pack.mcqs || []), ...(pack.written || [])].forEach(item => {
            if (item.topic) topics.add(item.topic);
        });
        const topicSel = document.getElementById("v2PracticeTopicSelect");
        topicSel.replaceChildren();
        topics.forEach(t => {
            const opt = document.createElement("option");
            opt.value = t; opt.textContent = t === "all" ? "Topic: All Sections" : `Topic: ${t}`; opt.selected = t === state.practiceTopic;
            topicSel.appendChild(opt);
        });

        const filterList = items => (items || []).filter(item =>
            (state.practiceTopic === "all" || item.topic === state.practiceTopic) &&
            (state.practiceDifficulty === "all" || item.difficulty === state.practiceDifficulty)
        );

        content.replaceChildren();
        const grid = document.createElement("div");
        grid.className = "v2-practice-grid";

        if (state.practiceMode === "beginner") {
            const b = pack.beginner;
            grid.innerHTML = `
                <article class="v2-surface-box">
                    <p class="v2-section-kicker">BEGINNER MODE · SIMULATED GUIDE</p>
                    <h2>${escapeHtml(b.topic)}</h2>
                    <div class="v2-pdf-callout"><strong>Everyday Analogy:</strong> ${escapeHtml(b.analogy)}</div>
                    <h3>Key Terms First</h3>
                    <ul>${(b.terms || []).map(t => `<li><strong>${escapeHtml(t.term)}:</strong> ${escapeHtml(t.meaning)}</li>`).join("")}</ul>
                </article>
                <article class="v2-surface-box">
                    <p class="v2-section-kicker">STEP-BY-STEP INTUITION</p>
                    <div class="v2-beginner-steps">${(b.steps || []).map(s => `<div class="v2-step-tile"><span>${escapeHtml(s.label)}</span><strong>${escapeHtml(s.title)}</strong><p>${escapeHtml(s.text)}</p></div>`).join("")}</div>
                </article>
                <article class="v2-surface-box">
                    <p class="v2-section-kicker">QUICK REVISION POINTS</p>
                    <ul>${(b.takeaways || []).map(t => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
                </article>
            `;
        } else if (state.practiceMode === "flashcards") {
            const cards = filterList(pack.flashcards);
            if (!cards.length) {
                grid.innerHTML = `<div class="v2-empty-banner">No flashcards match the current filter.</div>`;
            } else {
                state.practiceProgress.flashcardIndex = Math.max(0, Math.min(state.practiceProgress.flashcardIndex, cards.length - 1));
                const card = cards[state.practiceProgress.flashcardIndex];
                const isMastered = state.practiceProgress.masteredIds.includes(card.id);
                const stage = document.createElement("div");
                stage.className = "v2-flashcard-stage";
                stage.innerHTML = `
                    <div class="v2-flashcard${state.practiceProgress.flipped ? " is-flipped" : ""}" id="v2ActiveFlashcard">
                        <div class="v2-lib-item-top">
                            <span class="v2-lib-kind">${escapeHtml(card.topic)} · ${escapeHtml(card.difficulty)}</span>
                            <span class="v2-lib-source-tag">${state.practiceProgress.flashcardIndex + 1} / ${cards.length} · ${isMastered ? "Mastered" : "In Review"}</span>
                        </div>
                        <div>
                            <p class="v2-section-kicker">${state.practiceProgress.flipped ? "ANSWER" : "PROMPT (CLICK TO FLIP)"}</p>
                            <h3>${escapeHtml(state.practiceProgress.flipped ? card.back : card.front)}</h3>
                        </div>
                        <span class="v2-tile-sub">Source: ${escapeHtml(card.page)}</span>
                    </div>
                `;
                stage.querySelector("#v2ActiveFlashcard").addEventListener("click", () => {
                    state.practiceProgress.flipped = !state.practiceProgress.flipped;
                    renderPracticeView();
                });

                const controls = document.createElement("div");
                controls.className = "v2-flashcard-controls";
                const mkBtn = (label, cls, fn) => {
                    const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label; b.addEventListener("click", fn); return b;
                };
                controls.append(
                    mkBtn("← Previous", "v2-btn-secondary", () => { state.practiceProgress.flashcardIndex = (state.practiceProgress.flashcardIndex - 1 + cards.length) % cards.length; state.practiceProgress.flipped = false; renderPracticeView(); }),
                    mkBtn("Flip Card", "v2-btn-accent", () => { state.practiceProgress.flipped = !state.practiceProgress.flipped; renderPracticeView(); }),
                    mkBtn(isMastered ? "Mastered ✓" : "Mark Mastered", "v2-btn-secondary", () => {
                        if (!state.practiceProgress.masteredIds.includes(card.id)) state.practiceProgress.masteredIds.push(card.id);
                        state.practiceProgress.flashcardIndex = (state.practiceProgress.flashcardIndex + 1) % cards.length;
                        state.practiceProgress.flipped = false;
                        renderPracticeView();
                        scheduleAutoSave();
                    }),
                    mkBtn("Next →", "v2-btn-secondary", () => { state.practiceProgress.flashcardIndex = (state.practiceProgress.flashcardIndex + 1) % cards.length; state.practiceProgress.flipped = false; renderPracticeView(); })
                );
                grid.append(stage, controls);
            }
        } else if (state.practiceMode === "quiz") {
            const mcqs = filterList(pack.mcqs);
            if (!mcqs.length) {
                grid.innerHTML = `<div class="v2-empty-banner">No quiz questions match the current filter.</div>`;
            } else {
                const selections = state.practiceProgress.quizSelections || {};
                let correctCount = 0;
                const weakTopics = new Set();
                mcqs.forEach(q => {
                    if (state.practiceProgress.quizChecked) {
                        if (selections[q.id] === q.correctIndex) correctCount += 1;
                        else weakTopics.add(q.topic);
                    }
                });
                if (state.practiceProgress.quizChecked) {
                    const summary = document.createElement("div");
                    summary.className = "v2-results-strip";
                    summary.innerHTML = `
                        <div class="v2-metric-card"><span>Quiz Score</span><strong>${correctCount} / ${mcqs.length}</strong></div>
                        <div class="v2-metric-card"><span>Accuracy</span><strong>${Math.round((correctCount / mcqs.length) * 100)}%</strong></div>
                        <div class="v2-metric-card"><span>Revision Priority</span><strong>${weakTopics.size ? Array.from(weakTopics).join(", ") : "All Solid"}</strong></div>
                    `;
                    grid.appendChild(summary);
                }
                mcqs.forEach((q, qIdx) => {
                    const card = document.createElement("article");
                    card.className = "v2-quiz-card";
                    card.innerHTML = `<div class="v2-lib-item-top"><span class="v2-lib-kind">Q${qIdx + 1} · ${escapeHtml(q.topic)}</span><span class="v2-lib-source-tag">${escapeHtml(q.difficulty)}</span></div><h3>${escapeHtml(q.question)}</h3>`;
                    const opts = document.createElement("div");
                    opts.className = "v2-quiz-options";
                    q.options.forEach((optText, optIdx) => {
                        const btn = document.createElement("button");
                        btn.type = "button"; btn.className = "v2-quiz-option";
                        const isPicked = selections[q.id] === optIdx;
                        if (state.practiceProgress.quizChecked) {
                            if (optIdx === q.correctIndex) btn.classList.add("is-correct");
                            else if (isPicked) btn.classList.add("is-wrong");
                        } else if (isPicked) btn.classList.add("is-selected");
                        btn.textContent = optText;
                        btn.addEventListener("click", () => { state.practiceProgress.quizSelections[q.id] = optIdx; renderPracticeView(); });
                        opts.appendChild(btn);
                    });
                    card.appendChild(opts);
                    if (state.practiceProgress.quizChecked) {
                        const fb = document.createElement("div"); fb.className = "v2-quiz-feedback"; fb.textContent = q.explanation; card.appendChild(fb);
                    }
                    grid.appendChild(card);
                });
                const quizFooter = document.createElement("div");
                quizFooter.className = "v2-flashcard-controls";
                const checkBtn = document.createElement("button");
                checkBtn.type = "button"; checkBtn.className = "v2-btn-accent";
                checkBtn.textContent = state.practiceProgress.quizChecked ? "Retake Quiz" : "Submit & Check Answers";
                checkBtn.addEventListener("click", () => {
                    if (state.practiceProgress.quizChecked) {
                        state.practiceProgress.quizChecked = false; state.practiceProgress.quizSelections = {};
                    } else state.practiceProgress.quizChecked = true;
                    renderPracticeView(); scheduleAutoSave();
                });
                quizFooter.appendChild(checkBtn);
                grid.appendChild(quizFooter);
            }
        } else {
            const writtenItems = filterList(pack.written);
            if (!writtenItems.length) {
                grid.innerHTML = `<div class="v2-empty-banner">No written prompts match the current filter.</div>`;
            } else {
                writtenItems.forEach(item => {
                    const card = document.createElement("article");
                    card.className = "v2-quiz-card";
                    card.innerHTML = `<div class="v2-lib-item-top"><span class="v2-lib-kind">${escapeHtml(item.marks)} · ${escapeHtml(item.topic)}</span><span class="v2-lib-source-tag">${escapeHtml(item.difficulty)}</span></div><h3>${escapeHtml(item.prompt)}</h3>`;
                    const area = document.createElement("textarea"); area.className = "v2-written-answer"; area.placeholder = "Draft your response here...";
                    const modelBox = document.createElement("div"); modelBox.className = "v2-quiz-feedback"; modelBox.hidden = true;
                    modelBox.innerHTML = `<strong>Marking Checklist:</strong><ul>${(item.rubric || []).map(r => `<li>${escapeHtml(r)}</li>`).join("")}</ul><p><strong>Sample Answer:</strong> ${escapeHtml(item.modelAnswer)}</p>`;
                    const revealBtn = document.createElement("button"); revealBtn.type = "button"; revealBtn.className = "v2-btn-secondary"; revealBtn.textContent = "Reveal Rubric & Sample Answer";
                    revealBtn.addEventListener("click", () => { modelBox.hidden = !modelBox.hidden; revealBtn.textContent = modelBox.hidden ? "Reveal Rubric & Sample Answer" : "Hide Rubric"; });
                    card.append(area, revealBtn, modelBox);
                    grid.appendChild(card);
                });
            }
        }
        content.appendChild(grid);
    };

    // =========================================================
    // DOWNLOAD, CONTEXTUAL EXPORT, SEARCH, UPLOAD & V1 MIRROR
    // =========================================================

    const downloadLocalFile = (filename, content, mime = "text/plain;charset=utf-8") => {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = filename; a.click();
        URL.revokeObjectURL(url);
        showToast(`Downloaded ${filename} locally.`);
    };

    const noteHtmlToPlainText = html =>
        String(html || "")
            .replace(/<\/h[1-6]>/gi, "\n\n")
            .replace(/<h[1-6][^>]*>/gi, "## ")
            .replace(/<\/p>|<\/li>|<\/blockquote>|<\/tr>/gi, "\n")
            .replace(/<li[^>]*>/gi, "- ")
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<[^>]+>/g, "")
            .replace(/\n{3,}/g, "\n\n")
            .trim();

    const renderExportMenu = () => {
        const menu = document.getElementById("v2ExportMenu");
        if (!menu) return;
        menu.replaceChildren();

        const title = document.createElement("div");
        title.className = "v2-popover-title";
        title.textContent = "Export";
        menu.appendChild(title);

        const addOpt = (label, hint, format) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "v2-menu-option";
            btn.innerHTML = `<span>${escapeHtml(label)}</span><small>${escapeHtml(hint)}</small>`;
            btn.addEventListener("click", () => {
                closeAllPopovers();
                handleExportFormat(format);
            });
            menu.appendChild(btn);
        };

        const inAi = state.destination === "ai";
        const hasDoc = Boolean(state.activeDocId) || inAi;
        const hasNotes = Boolean(state.activeNoteId && (state.layout.showNotes || state.destination === "workspace"));

        if (hasDoc) {
            const doc = getAiContextDocument();
            const rt = livePdfRuntime[doc.id];
            if (rt && rt.objectUrl) {
                addOpt("Original PDF (.pdf)", "Source file", "original-pdf");
            } else {
                addOpt("Document Text (.txt)", "Local file", "doc-text");
            }
            const ann = getAnnotationsForDoc(doc.id);
            if (ann.highlights.length || ann.bookmarks.length || ann.comments.length) {
                addOpt("PDF Annotations (.md)", "Highlights & notes", "annotations-md");
            }
        }

        if (hasNotes) {
            addOpt("Personal Notes (.md)", "Markdown", "note-md");
            addOpt("Personal Notes (.txt)", "Plain text", "note-txt");
            addOpt("Personal Notes (.pdf)", "Formatted PDF", "note-pdf");
        }

        if (inAi) {
            addOpt("Study Materials & Quiz (.json)", "Local file", "json");
        }

        if (menu.children.length === 1) {
            const empty = document.createElement("div");
            empty.className = "v2-outline-empty";
            empty.textContent = "Open a document or note to export.";
            menu.appendChild(empty);
        }
    };

    const handleExportFormat = async format => {
        const doc = getAiContextDocument();
        const note = getActiveNoteFile(false);
        const docStem = (doc?.name || "document").replace(/\.[^/.]+$/, "").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
        const noteStem = (note?.name || "study-notes").replace(/\.[^/.]+$/, "").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();

        if (format === "original-pdf") {
            const rt = livePdfRuntime[doc.id];
            if (!rt?.objectUrl) {
                showToast("Original PDF file is not loaded in memory.");
                return;
            }
            const a = document.createElement("a");
            a.href = rt.objectUrl;
            a.download = doc.name;
            a.click();
            showToast(`Exported ${doc.name}.`);
            return;
        }
        if (format === "doc-text") {
            const rt = livePdfRuntime[doc.id];
            const text = rt?.extractedPages?.length
                ? rt.extractedPages.map((t, i) => `--- Page ${i + 1} ---\n${t}`).join("\n\n")
                : (doc.pages || []).map(p => `## ${p.section}\n\n${(p.paragraphs || []).join("\n\n")}`).join("\n\n");
            downloadLocalFile(`${docStem}.txt`, text);
            return;
        }
        if (format === "annotations-md") {
            const ann = getAnnotationsForDoc(doc.id);
            const lines = [`# Annotations — ${doc.name}`, ""];
            if (ann.bookmarks.length) {
                lines.push("## Bookmarks", ...ann.bookmarks.map(b => `- Page ${b.page}: ${b.text || b.label}`), "");
            }
            if (ann.highlights.length) {
                lines.push("## Highlights", ...ann.highlights.map(h => `- [Page ${h.page}] (${h.color}) "${h.text}"`), "");
            }
            if (ann.comments.length) {
                lines.push("## Comments", ...ann.comments.map(c => `- [Page ${c.page}] ${c.comment}${c.text ? ` (on "${c.text}")` : ""}`), "");
            }
            downloadLocalFile(`${docStem}-annotations.md`, lines.join("\n"));
            return;
        }
        if (format === "note-md" && note) {
            const plain = noteHtmlToPlainText(note.noteHtml);
            downloadLocalFile(`${noteStem}.md`, `# ${note.name.replace(/\.note$/i, "")}\n\n${plain}`);
            return;
        }
        if (format === "note-txt" && note) {
            const plain = noteHtmlToPlainText(note.noteHtml);
            downloadLocalFile(`${noteStem}.txt`, `${note.name.replace(/\.note$/i, "")}\n\n${plain}`);
            return;
        }
        if (format === "note-pdf" && note) {
            const titleText = note.name.replace(/\.note$/i, "") || "CareerMind Study Note";
            const plain = noteHtmlToPlainText(note.noteHtml) || "Empty study note.";
            try {
                const resp = await fetch("/api/notes/export-pdf", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ title: titleText, content: plain })
                });
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                const blob = await resp.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${noteStem}.pdf`;
                a.click();
                URL.revokeObjectURL(url);
                showToast(`Exported ${noteStem}.pdf via backend PDF generator.`);
            } catch {
                showToast("PDF export endpoint unavailable; use Markdown or Plain Text export instead.");
            }
            return;
        }
        if (format === "json") {
            downloadLocalFile(`${docStem}.json`, JSON.stringify({ document: doc.name, note: note?.name || null, learningModule: getLearningPackForDoc(doc.id) }, null, 2), "application/json");
        }
    };

    const renderGlobalSearchResults = query => {
        const listEl = document.getElementById("v2GlobalSearchResults");
        if (!listEl) return;
        const q = query.trim().toLowerCase();
        const results = [
            ...state.folders.map(f => ({ kind: "folder", id: f.id, name: f.name, sub: getFolderPathString(f.parentId), label: "FOLDER" })),
            ...getAllFiles().map(f => ({ kind: "file", id: f.id, name: f.name, sub: `${f.typeLabel} · ${getFolderPathString(f.parentId)}`, label: f.typeLabel.toUpperCase() }))
        ].filter(r => !q || `${r.name} ${r.sub} ${r.label}`.toLowerCase().includes(q)).slice(0, 14);

        listEl.replaceChildren();
        if (!results.length) {
            listEl.innerHTML = `<div class="v2-empty-banner">No matches for “${escapeHtml(query)}”.</div>`;
            return;
        }
        results.forEach(item => {
            const btn = document.createElement("button");
            btn.type = "button"; btn.className = "v2-search-result-item";
            btn.innerHTML = `<div><strong>${escapeHtml(item.name)}</strong><div class="v2-tile-sub">${escapeHtml(item.sub)}</div></div><span>${escapeHtml(item.label)}</span>`;
            btn.addEventListener("click", () => {
                document.getElementById("v2SearchModalBackdrop").hidden = true;
                openExplorerItem(item.kind, item.id);
            });
            listEl.appendChild(btn);
        });
    };

    const openUploadModal = () => {
        const sel = document.getElementById("v2UploadFolderSelect");
        sel.replaceChildren();
        const rootOpt = document.createElement("option");
        rootOpt.value = "";
        rootOpt.textContent = "Library (Root)";
        sel.appendChild(rootOpt);
        state.folders.forEach(f => {
            const opt = document.createElement("option");
            opt.value = f.id;
            opt.textContent = getFolderPathString(f.id);
            opt.selected = f.id === state.explorer.currentFolderId;
            sel.appendChild(opt);
        });
        document.getElementById("v2UploadModalBackdrop").hidden = false;
    };

    const addLocalPrototypeDocument = (filename, snippetText, fullBodyText = "", targetFolderId = null, openImmediately = false, extraMeta = {}) => {
        const newDoc = {
            id: `doc-local-${Date.now()}`,
            kind: "document",
            typeLabel: "PDF Document",
            name: filename,
            parentId: targetFolderId,
            modifiedAt: Math.floor(Date.now() / 1000),
            sizeLabel: extraMeta.sizeLabel || "Local Prototype",
            isLocalBinary: Boolean(extraMeta.isLocalBinary),
            favourite: false,
            tags: ["Uploaded Document"],
            summarySnippet: snippetText,
            pages: extraMeta.pages || [
                {
                    pageNumber: 1,
                    section: "1. Document Preview",
                    headings: filename.replace(/\.[^/.]+$/, ""),
                    paragraphs: fullBodyText
                        ? fullBodyText.split(/\n\s*\n/).filter(p => p.trim()).slice(0, 12)
                        : [`Local preview staged for ${filename}. Select text to highlight, bookmark, or Ask AI.`],
                    callout: ""
                }
            ]
        };
        state.files.unshift(newDoc);
        document.getElementById("v2UploadModalBackdrop").hidden = true;
        renderLibraryExplorer();
        scheduleAutoSave();

        if (openImmediately) {
            openExplorerItem("file", newDoc.id);
        } else {
            showToast(`Added "${filename}" to Library.`);
        }
        return newDoc;
    };

    const ingestUploadedFile = async (file, openImmediately = false, targetFolderId = null) => {
        if (!file) return;
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".txt") || lower.endsWith(".md")) {
            const text = await file.text();
            addLocalPrototypeDocument(file.name, "Local text document imported.", text, targetFolderId, openImmediately);
            return;
        }
        if (!lower.endsWith(".pdf")) {
            showToast("Please upload a .pdf, .txt, or .md document.");
            return;
        }

        const sizeLabel = `${Math.max(1, Math.round(file.size / 1024))} KB · PDF`;
        const arrayBuffer = await file.arrayBuffer();
        const objectUrl = URL.createObjectURL(file);

        const doc = addLocalPrototypeDocument(
            file.name,
            `Local PDF (${sizeLabel}) loaded in browser.`,
            "",
            targetFolderId,
            openImmediately,
            { sizeLabel, isLocalBinary: true }
        );
        livePdfRuntime[doc.id] = { objectUrl, arrayBuffer, pdfDoc: null, outline: [], extractedPages: [] };

        const pdfjs = await ensurePdfJsLoaded();
        if (!pdfjs) {
            if (state.activeDocId === doc.id) renderReader();
            return;
        }
        try {
            const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
            livePdfRuntime[doc.id].pdfDoc = pdfDoc;
            const rawOutline = await pdfDoc.getOutline().catch(() => null);
            const outlineList = [];
            if (Array.isArray(rawOutline)) {
                for (const item of rawOutline.slice(0, 40)) {
                    let pageNum = 1;
                    try {
                        if (Array.isArray(item.dest)) {
                            const idx = await pdfDoc.getPageIndex(item.dest[0]);
                            pageNum = idx + 1;
                        } else if (typeof item.dest === "string") {
                            const resolved = await pdfDoc.getDestination(item.dest);
                            if (Array.isArray(resolved)) {
                                const idx = await pdfDoc.getPageIndex(resolved[0]);
                                pageNum = idx + 1;
                            }
                        }
                    } catch {
                        pageNum = 1;
                    }
                    outlineList.push({ title: item.title || "Section", page: pageNum });
                }
            }
            livePdfRuntime[doc.id].outline = outlineList;

            const extractedPages = [];
            const structuredPages = [];
            for (let p = 1; p <= pdfDoc.numPages; p += 1) {
                const pg = await pdfDoc.getPage(p);
                const tc = await pg.getTextContent();
                const text = tc.items.map(it => it.str).join(" ").replace(/\s+/g, " ").trim();
                extractedPages.push(text);
                structuredPages.push({
                    pageNumber: p,
                    section: outlineList.find(o => o.page === p)?.title || `Page ${p}`,
                    headings: "",
                    paragraphs: text ? [text] : ["(Rendered PDF page)"],
                    callout: ""
                });
            }
            livePdfRuntime[doc.id].extractedPages = extractedPages;
            doc.pages = structuredPages;
            doc.sizeLabel = `${pdfDoc.numPages} pages · ${sizeLabel}`;
            if (state.activeDocId === doc.id) {
                renderReader();
            }
            scheduleAutoSave();
        } catch {
            if (state.activeDocId === doc.id) renderReader();
        }
    };

    const loadReadOnlyV1Sessions = async () => {
        try {
            const resp = await fetch("/sessions");
            if (!resp.ok) return;
            const data = await resp.json();
            if (!Array.isArray(data.sessions)) return;
            v1SessionsMirrored = data.sessions.slice(0, 6).map(sess => ({
                id: `v1-${sess.session_id}`,
                kind: "document",
                typeLabel: "PDF (Study V1)",
                name: sess.filename || "Study V1 Document.pdf",
                parentId: null,
                modifiedAt: NOW_SEC - 86400 * 6,
                sizeLabel: `${sess.chunk_count || 0} chunks · V1`,
                favourite: false,
                tags: [sess.processing_mode || "basic"],
                summarySnippet: `Read-only mirror of existing Study V1 session (${sess.chunk_count || 0} chunks).`,
                pages: [
                    {
                        pageNumber: 1,
                        section: "1. Synced Study V1 Session Preview",
                        headings: sess.filename || "Study V1 Document",
                        paragraphs: [`Mirrored from GET /sessions (${sess.session_id}). Processing mode: ${sess.processing_mode || "basic"} (${sess.chunk_count || 0} chunks). Open /study for live NVIDIA RAG chat.`],
                        callout: "Read-only mirror from V1."
                    }
                ]
            }));
            if (state.destination === "library") renderLibraryExplorer();
        } catch {
            // Silent graceful fallback
        }
    };

    const bindResizer = (splitterId, onDrag) => {
        const splitter = document.getElementById(splitterId);
        if (!splitter) return;
        splitter.addEventListener("mousedown", evt => {
            evt.preventDefault();
            splitter.classList.add("is-dragging");
            const onMove = moveEvt => onDrag(moveEvt);
            const onUp = () => {
                splitter.classList.remove("is-dragging");
                window.removeEventListener("mousemove", onMove);
                window.removeEventListener("mouseup", onUp);
                scheduleAutoSave();
            };
            window.addEventListener("mousemove", onMove);
            window.addEventListener("mouseup", onUp);
        });
    };

    // =========================================================
    // EVENT WIRING
    // =========================================================

    document.querySelectorAll("[data-v2-dest]").forEach(btn => {
        btn.addEventListener("click", () => navigateTo(btn.dataset.v2Dest));
    });

    // Allow dropping files/folders onto Sidebar "Library" nav item to move to Root
    const sidebarLibBtn = document.querySelector('[data-v2-dest="library"]');
    sidebarLibBtn?.addEventListener("dragover", evt => {
        if (!dragPayload) return;
        evt.preventDefault();
        sidebarLibBtn.classList.add("is-drop-target");
    });
    sidebarLibBtn?.addEventListener("dragleave", () => sidebarLibBtn.classList.remove("is-drop-target"));
    sidebarLibBtn?.addEventListener("drop", evt => {
        evt.preventDefault();
        sidebarLibBtn.classList.remove("is-drop-target");
        if (dragPayload) {
            moveEntriesToFolder(dragPayload, null);
            dragPayload = null;
        }
    });

    document.querySelectorAll("[data-v2-ai-mode]").forEach(btn => {
        btn.addEventListener("click", () => navigateTo("ai", btn.dataset.v2AiMode));
    });
    document.querySelectorAll("[data-v2-ai-tab]").forEach(tab => {
        tab.addEventListener("click", () => navigateTo("ai", tab.dataset.v2AiTab));
    });

    document.getElementById("v2ToggleSidebarBtn")?.addEventListener("click", () => {
        state.sidebarCollapsed = !state.sidebarCollapsed;
        syncNavigationUI();
        scheduleAutoSave();
    });

    document.getElementById("v2NewTutorChatBtn")?.addEventListener("click", () => {
        const doc = getAiContextDocument();
        const conv = {
            id: `chat-${Date.now()}`,
            title: "New Tutor Conversation",
            docId: doc.id,
            timestamp: Math.floor(Date.now() / 1000),
            messages: [
                {
                    role: "assistant",
                    title: `New Thread — ${doc.name}`,
                    body: "Ask a question about your active document or switch documents from the Library (simulated preview).",
                    citation: { doc: doc.name, section: doc.pages?.[0]?.section || "Overview", page: "Page 1" }
                }
            ]
        };
        state.tutor.conversations.unshift(conv);
        state.tutor.activeChatId = conv.id;
        navigateTo("ai", "tutor");
    });

    // Global Popovers
    const closeAllPopovers = () => {
        [
            "v2LibraryLayoutMenu", "v2ExportMenu",
            "v2NoteSwitcherMenu", "v2NotesMoreMenu", "v2PageStyleMenu",
            "v2EditorMoreMenu", "v2FilterDropdown", "v2SortDropdown"
        ].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.hidden = true;
        });
        [
            "v2LibraryFloatingLayoutBtn", "v2ToolbarExportBtn",
            "v2NoteSwitcherBtn", "v2NotesMoreBtn", "v2PageStyleBtn",
            "v2EditorMoreBtn", "v2FilterMenuBtn", "v2SortMenuBtn"
        ].forEach(id => {
            document.getElementById(id)?.setAttribute("aria-expanded", "false");
        });
    };

    const toggleMenuPopover = (btnId, menuId) => {
        const menu = document.getElementById(menuId);
        const btn = document.getElementById(btnId);
        if (!menu) return;
        const shouldShow = menu.hidden;
        closeAllPopovers();
        closeContextMenu();
        menu.hidden = !shouldShow;
        btn?.setAttribute("aria-expanded", String(shouldShow));
    };

    document.getElementById("v2LibraryFloatingLayoutBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2LibraryFloatingLayoutBtn", "v2LibraryLayoutMenu"); });
    document.getElementById("v2LibraryFloatingUploadBtn")?.addEventListener("click", openUploadModal);
    document.getElementById("v2ToolbarExportBtn")?.addEventListener("click", evt => {
        evt.stopPropagation();
        renderExportMenu();
        toggleMenuPopover("v2ToolbarExportBtn", "v2ExportMenu");
    });
    document.getElementById("v2NoteSwitcherBtn")?.addEventListener("click", evt => {
        evt.stopPropagation();
        renderNoteSwitcherMenu();
        toggleMenuPopover("v2NoteSwitcherBtn", "v2NoteSwitcherMenu");
    });
    document.getElementById("v2NotesMoreBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2NotesMoreBtn", "v2NotesMoreMenu"); });
    document.getElementById("v2PageStyleBtn")?.addEventListener("click", evt => {
        evt.stopPropagation();
        applyNotebookPreferences(getActiveNoteFile(false));
        toggleMenuPopover("v2PageStyleBtn", "v2PageStyleMenu");
    });
    document.getElementById("v2EditorMoreBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2EditorMoreBtn", "v2EditorMoreMenu"); });
    document.getElementById("v2FilterMenuBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2FilterMenuBtn", "v2FilterDropdown"); });
    document.getElementById("v2SortMenuBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2SortMenuBtn", "v2SortDropdown"); });

    document.addEventListener("click", evt => {
        if (!evt.target.closest(".v2-popover-anchor")) closeAllPopovers();
        if (!evt.target.closest("#v2ContextMenu")) closeContextMenu();
    });

    // Global Toolbar Actions (Save | Undo | Redo | Theme Toggle | Download)
    document.getElementById("v2ToolbarSaveBtn")?.addEventListener("click", () => persistStateNow(true));
    document.getElementById("v2ToolbarUndoBtn")?.addEventListener("click", performNoteUndo);
    document.getElementById("v2ToolbarRedoBtn")?.addEventListener("click", performNoteRedo);
    document.getElementById("v2ToolbarThemeBtn")?.addEventListener("click", () => {
        state.reader.appearance = state.reader.appearance === "day" ? "night" : "day";
        try {
            localStorage.setItem(THEME_STORAGE_KEY, state.reader.appearance);
        } catch {
            // Non-blocking fallback
        }
        syncThemeUi();
        renderWorkspaceState();
        persistNonWorkspaceState();
    });
    document.getElementById("v2ReaderToggleNotesBtn")?.addEventListener("click", togglePersonalNotesPanel);

    const closeActiveWorkspaceSession = () => {
        confirmUnsavedBeforeAction("closing this document", () => {
            closeAllPopovers();
            state.activeDocId = null;
            state.activeNoteId = null;
            state.layout.readerAiOpen = false;
            state.layout.focusedReading = false;
            state.reader.annotationsOpen = false;
            setCommentPlacementMode(false);
            syncNavigationUI();
            renderWorkspaceState();
        });
    };

    // State A: Empty Workspace Actions, Crash Recovery & Drag-and-Drop
    document.getElementById("v2EmptyUploadBtn")?.addEventListener("click", () => document.getElementById("v2DirectPdfInput")?.click());
    document.getElementById("v2EmptyLibraryBtn")?.addEventListener("click", () => navigateTo("library"));
    document.getElementById("v2ResumeSessionBtn")?.addEventListener("click", resumeSavedSession);
    document.getElementById("v2DismissResumeBtn")?.addEventListener("click", () => {
        pendingResumeSession = null;
        state.savedSession = null;
        renderResumeBanner();
        persistNonWorkspaceState();
    });
    document.getElementById("v2RecoverDraftBtn")?.addEventListener("click", recoverDraftSession);
    document.getElementById("v2DiscardDraftBtn")?.addEventListener("click", () => {
        clearCrashRecoveryDraft();
        renderResumeBanner();
        showToast("Discarded un-saved recovery draft.");
    });
    document.getElementById("v2DirectPdfInput")?.addEventListener("change", evt => {
        const file = evt.target.files?.[0];
        if (file) ingestUploadedFile(file, true, null);
        evt.target.value = "";
    });
    const emptyDropzone = document.getElementById("v2WorkspaceEmptyDropzone");
    if (emptyDropzone) {
        emptyDropzone.addEventListener("dragover", evt => {
            evt.preventDefault();
            emptyDropzone.classList.add("is-drag-over");
        });
        emptyDropzone.addEventListener("dragleave", () => emptyDropzone.classList.remove("is-drag-over"));
        emptyDropzone.addEventListener("drop", evt => {
            evt.preventDefault();
            emptyDropzone.classList.remove("is-drag-over");
            const file = evt.dataTransfer?.files?.[0];
            if (file) ingestUploadedFile(file, true, null);
        });
    }

    // Find Bar Events
    document.getElementById("v2FindInput")?.addEventListener("input", () => runWorkspaceFind(true));
    document.getElementById("v2FindInput")?.addEventListener("keydown", evt => {
        if (evt.key === "Enter") {
            evt.preventDefault();
            if (activeFindMatches.length) {
                activeFindIndex = (activeFindIndex + (evt.shiftKey ? -1 : 1) + activeFindMatches.length) % activeFindMatches.length;
                focusFindMatch(activeFindMatches[activeFindIndex]);
                document.getElementById("v2FindCount").textContent = `${activeFindIndex + 1} / ${activeFindMatches.length}`;
            }
        }
    });
    document.querySelectorAll("[data-find-scope]").forEach(btn => {
        btn.addEventListener("click", () => {
            findScope = btn.dataset.findScope;
            document.querySelectorAll("[data-find-scope]").forEach(b => b.classList.toggle("is-active", b === btn));
            runWorkspaceFind(true);
        });
    });
    document.getElementById("v2FindPrevBtn")?.addEventListener("click", () => {
        if (!activeFindMatches.length) return;
        activeFindIndex = (activeFindIndex - 1 + activeFindMatches.length) % activeFindMatches.length;
        focusFindMatch(activeFindMatches[activeFindIndex]);
        document.getElementById("v2FindCount").textContent = `${activeFindIndex + 1} / ${activeFindMatches.length}`;
    });
    document.getElementById("v2FindNextBtn")?.addEventListener("click", () => {
        if (!activeFindMatches.length) return;
        activeFindIndex = (activeFindIndex + 1) % activeFindMatches.length;
        focusFindMatch(activeFindMatches[activeFindIndex]);
        document.getElementById("v2FindCount").textContent = `${activeFindIndex + 1} / ${activeFindMatches.length}`;
    });
    document.getElementById("v2FindCloseBtn")?.addEventListener("click", () => {
        document.getElementById("v2FindBar").hidden = true;
        if (state.activeDocId && state.layout.showReader) renderReader();
    });

    // Explorer Toolbar & Canvas Events
    document.getElementById("v2ExplorerUpBtn")?.addEventListener("click", () => {
        const current = state.folders.find(f => f.id === state.explorer.currentFolderId);
        state.explorer.currentFolderId = current ? current.parentId : null;
        selectedKeys.clear();
        renderLibraryExplorer();
    });
    document.getElementById("v2LibrarySearchInput")?.addEventListener("input", evt => {
        state.explorer.search = evt.target.value;
        renderLibraryExplorer();
    });
    document.querySelectorAll("[data-explorer-sort]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.explorer.sortBy = btn.dataset.explorerSort;
            closeAllPopovers();
            renderLibraryExplorer();
            scheduleAutoSave();
        });
    });
    document.querySelectorAll("[data-explorer-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.explorer.typeFilter = btn.dataset.explorerFilter;
            closeAllPopovers();
            renderLibraryExplorer();
        });
    });
    document.querySelectorAll("[data-view-mode]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.explorer.viewMode = btn.dataset.viewMode;
            renderLibraryExplorer();
            scheduleAutoSave();
        });
    });

    const explorerCanvas = document.getElementById("v2ExplorerCanvas");
    explorerCanvas?.addEventListener("click", () => {
        if (selectedKeys.size > 0) {
            selectedKeys.clear();
            renderLibraryExplorer();
        }
    });
    explorerCanvas?.addEventListener("contextmenu", evt => {
        evt.preventDefault();
        openContextMenu(evt.clientX, evt.clientY, [
            { label: "New Folder", onSelect: openNewFolderModal },
            { label: "Import / Upload Document", onSelect: openUploadModal },
            { separator: true },
            { label: "New Personal Note", onSelect: openNewStandaloneNoteModal }
        ]);
    });

    // Modals (Search, Upload, Dialog)
    const openSearchModal = () => {
        document.getElementById("v2SearchModalBackdrop").hidden = false;
        const input = document.getElementById("v2GlobalSearchInput");
        input.value = "";
        renderGlobalSearchResults("");
        input.focus();
    };
    document.getElementById("v2CloseSearchModalBtn")?.addEventListener("click", () => { document.getElementById("v2SearchModalBackdrop").hidden = true; });
    document.getElementById("v2SearchModalBackdrop")?.addEventListener("click", evt => { if (evt.target.id === "v2SearchModalBackdrop") evt.target.hidden = true; });
    document.getElementById("v2GlobalSearchInput")?.addEventListener("input", evt => renderGlobalSearchResults(evt.target.value));

    document.getElementById("v2CloseUploadModalBtn")?.addEventListener("click", () => { document.getElementById("v2UploadModalBackdrop").hidden = true; });
    document.getElementById("v2UploadModalBackdrop")?.addEventListener("click", evt => { if (evt.target.id === "v2UploadModalBackdrop") evt.target.hidden = true; });
    document.getElementById("v2PickLocalFileBtn")?.addEventListener("click", () => document.getElementById("v2PrototypeFileInput").click());
    document.getElementById("v2PrototypeDropzone")?.addEventListener("click", () => document.getElementById("v2PrototypeFileInput").click());
    document.getElementById("v2PrototypeFileInput")?.addEventListener("change", evt => {
        const file = evt.target.files?.[0];
        const folderId = document.getElementById("v2UploadFolderSelect").value || null;
        if (file) ingestUploadedFile(file, false, folderId);
        evt.target.value = "";
    });
    document.getElementById("v2AddSampleDocBtn")?.addEventListener("click", () => {
        const folderId = document.getElementById("v2UploadFolderSelect").value || null;
        addLocalPrototypeDocument("Transformer Attention Architecture.pdf", "Self-attention and multi-head projections.", "Attention mechanisms allow sequence models to relate distant tokens in O(1) path length.", folderId, false);
    });

    document.getElementById("v2DialogCancelBtn")?.addEventListener("click", closeDialogModal);
    document.getElementById("v2DialogCancelFooterBtn")?.addEventListener("click", closeDialogModal);
    document.getElementById("v2DialogConfirmBtn")?.addEventListener("click", () => activeDialogConfirm?.());
    document.getElementById("v2DialogModalBackdrop")?.addEventListener("click", evt => { if (evt.target.id === "v2DialogModalBackdrop") closeDialogModal(); });

    // Reader Controls
    document.getElementById("v2ToggleThumbsBtn")?.addEventListener("click", () => {
        state.reader.showThumbs = !state.reader.showThumbs;
        renderReader();
        persistNonWorkspaceState();
    });
    document.getElementById("v2PrevPageBtn")?.addEventListener("click", () => {
        scrollToReaderPage(Math.max(1, state.reader.page - 1), { smooth: true, flash: true });
    });
    document.getElementById("v2NextPageBtn")?.addEventListener("click", () => {
        const total = getDocumentTotalPages(getActiveDocument());
        scrollToReaderPage(Math.min(total, state.reader.page + 1), { smooth: true, flash: true });
    });
    document.getElementById("v2PageJumpInput")?.addEventListener("change", evt => {
        const total = getDocumentTotalPages(getActiveDocument());
        const num = parseInt(evt.target.value, 10);
        if (!Number.isNaN(num)) {
            scrollToReaderPage(Math.max(1, Math.min(total, num)), { smooth: true, flash: true });
        }
    });
    document.getElementById("v2ZoomOutBtn")?.addEventListener("click", () => {
        state.reader.zoomMode = "custom";
        state.reader.zoom = Math.max(60, state.reader.zoom - 15);
        renderReader();
    });
    document.getElementById("v2ZoomInBtn")?.addEventListener("click", () => {
        state.reader.zoomMode = "custom";
        state.reader.zoom = Math.min(180, state.reader.zoom + 15);
        renderReader();
    });
    document.getElementById("v2ZoomSelect")?.addEventListener("change", evt => {
        state.reader.zoomMode = "custom";
        state.reader.zoom = Number(evt.target.value) || 100;
        renderReader();
    });
    document.getElementById("v2FitWidthBtn")?.addEventListener("click", () => {
        state.reader.zoomMode = state.reader.zoomMode === "fit-width" ? "custom" : "fit-width";
        state.reader.zoom = state.reader.zoomMode === "fit-width" ? 115 : 100;
        renderReader();
    });
    document.getElementById("v2FitPageBtn")?.addEventListener("click", () => {
        state.reader.zoomMode = state.reader.zoomMode === "fit-page" ? "custom" : "fit-page";
        state.reader.zoom = state.reader.zoomMode === "fit-page" ? 90 : 100;
        renderReader();
    });

    document.getElementById("v2HighlightSelectionBtn")?.addEventListener("click", () => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && pendingPdfSelection?.text) {
            addHighlightFromSelection(pendingPdfSelection, "green");
            return;
        }
        const doc = getActiveDocument();
        const pageObj = (doc.pages || [])[state.reader.page - 1];
        const fallback = (pageObj?.paragraphs?.[0] || "").slice(0, 80);
        if (fallback) {
            addHighlightFromSelection({ docId: doc.id, page: state.reader.page, text: fallback }, "green");
        } else {
            showToast("Select text inside any PDF page to highlight.");
        }
    });
    document.getElementById("v2BookmarkPageBtn")?.addEventListener("click", () => {
        if (pendingPdfSelection?.text && !window.getSelection()?.isCollapsed) {
            toggleBookmarkOnActivePage(pendingPdfSelection);
        } else {
            toggleBookmarkOnActivePage("");
        }
    });
    document.getElementById("v2AddCommentBtn")?.addEventListener("click", () => {
        if (pendingPdfSelection?.text && !window.getSelection()?.isCollapsed) {
            setCommentPlacementMode(false);
            openAddCommentDialog(pendingPdfSelection);
        } else {
            setCommentPlacementMode(!isPlacingComment);
        }
    });
    document.getElementById("v2CancelCommentPlaceBtn")?.addEventListener("click", () => setCommentPlacementMode(false));

    // Continuous PDF Viewport Scroll Tracking & Click-to-Anchor Comment Placement
    const pdfViewportEl = document.getElementById("v2PdfViewport");
    let scrollTrackRaf = null;
    pdfViewportEl?.addEventListener("scroll", () => {
        if (scrollTrackRaf) return;
        scrollTrackRaf = window.requestAnimationFrame(() => {
            scrollTrackRaf = null;
            if (!state.activeDocId || state.destination !== "workspace") return;
            const vpRect = pdfViewportEl.getBoundingClientRect();
            const cards = Array.from(document.querySelectorAll("#v2PdfStage .v2-pdf-page-card"));
            if (!cards.length) return;
            const targetLine = vpRect.top + vpRect.height * 0.35;
            let bestPage = state.reader.page;
            let bestDist = Infinity;
            for (const card of cards) {
                const cRect = card.getBoundingClientRect();
                const dist = cRect.top <= targetLine && cRect.bottom >= targetLine
                    ? 0
                    : Math.min(Math.abs(cRect.top - targetLine), Math.abs(cRect.bottom - targetLine));
                if (dist < bestDist) {
                    bestDist = dist;
                    bestPage = Number(card.dataset.pageNumber || 1);
                }
            }
            if (bestPage !== state.reader.page) {
                updateActivePageIndicators(bestPage);
            }
        });
    }, { passive: true });

    document.getElementById("v2PdfStage")?.addEventListener("click", evt => {
        if (isPlacingComment) {
            const pageCard = evt.target.closest(".v2-pdf-page-card");
            if (!pageCard) return;
            const surface = pageCard.querySelector(".v2-pdfjs-page-wrap") || pageCard.querySelector(".v2-pdf-page");
            if (!surface) return;
            const sRect = surface.getBoundingClientRect();
            const xPct = Math.max(4, Math.min(96, ((evt.clientX - sRect.left) / Math.max(1, sRect.width)) * 100));
            const yPct = Math.max(4, Math.min(96, ((evt.clientY - sRect.top) / Math.max(1, sRect.height)) * 100));
            const pageNum = Number(pageCard.dataset.pageNumber || state.reader.page || 1);
            setCommentPlacementMode(false);
            openAddCommentDialog({ page: pageNum, text: "", xPct, yPct });
            return;
        }
        const hl = evt.target.closest(".v2-pdf-highlight, .v2-pdfjs-hl-rect");
        if (hl && window.getSelection()?.isCollapsed) {
            state.reader.annotationsOpen = true;
            state.reader.annFilter = "highlights";
            state.layout.readerAiOpen = false;
            applyWorkspaceLayout();
            renderReaderSidebarsOnly(getActiveDocument());
            return;
        }
        if (!evt.target.closest(".v2-pdf-comment-pin, .v2-pdf-comment-popover")) {
            activeCommentPinId = null;
            document.querySelectorAll("#v2PdfStage .v2-pdf-comment-popover").forEach(pop => {
                pop.hidden = true;
            });
            document.querySelectorAll("#v2PdfStage .v2-pdf-comment-pin").forEach(p => {
                p.classList.remove("is-active");
            });
        }
    });
    document.getElementById("v2ReaderFindBtn")?.addEventListener("click", () => openWorkspaceFindBar("pdf"));
    document.getElementById("v2FullscreenReaderBtn")?.addEventListener("click", () => {
        const pane = document.getElementById("v2ReaderPane");
        if (document.fullscreenElement) {
            document.exitFullscreen?.();
        } else if (pane?.requestFullscreen) {
            pane.requestFullscreen().catch(() => setLayoutPreset("focused-reading"));
        } else {
            setLayoutPreset("focused-reading");
        }
    });

    document.getElementById("v2ToggleAnnotationsBtn")?.addEventListener("click", () => {
        state.reader.annotationsOpen = !state.reader.annotationsOpen;
        if (state.reader.annotationsOpen) state.layout.readerAiOpen = false;
        applyWorkspaceLayout();
        renderReader();
    });
    document.getElementById("v2CloseAnnotationsBtn")?.addEventListener("click", () => {
        state.reader.annotationsOpen = false;
        renderReader();
    });
    document.querySelectorAll("[data-ann-filter]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.reader.annFilter = btn.dataset.annFilter;
            renderReader();
        });
    });

    document.getElementById("v2ReaderAskAiBtn")?.addEventListener("click", () => {
        if (state.layout.readerAiOpen) {
            state.layout.readerAiOpen = false;
            applyWorkspaceLayout();
            renderReader();
            return;
        }
        const selText = window.getSelection()?.toString().trim() || "";
        triggerContextualAskAi(selText, "ask");
    });
    document.getElementById("v2CloseContextualAiBtn")?.addEventListener("click", () => {
        state.layout.readerAiOpen = false;
        applyWorkspaceLayout();
        renderReader();
    });
    document.getElementById("v2ExpandTutorFullBtn")?.addEventListener("click", () => {
        state.layout.readerAiOpen = false;
        navigateTo("ai", "tutor");
    });

    // Removed legacy Reader overflow listeners cleanly; exit focused reading keeps notes state
    document.getElementById("v2ExitFocusedReadingBtn")?.addEventListener("click", () => {
        setLayoutPreset(state.layout.showNotes ? "split" : "pdf-only");
    });

    // Personal Notes Controls & Page Customization
    document.getElementById("v2CollapseNotesBtn")?.addEventListener("click", togglePersonalNotesPanel);
    document.getElementById("v2LinkedDocLink")?.addEventListener("click", () => {
        const note = getActiveNoteFile(false);
        if (!note?.linkedDocId) return;
        confirmUnsavedBeforeAction("switching to the linked document", () => {
            state.activeDocId = note.linkedDocId;
            state.layout.showReader = true;
            state.layout.preset = "split";
            state.layout.mobilePane = "reader";
            renderWorkspaceState();
        });
    });
    document.getElementById("v2NewLinkedNoteBtn")?.addEventListener("click", () => { closeAllPopovers(); createNewNotebook(true); });
    document.getElementById("v2NewStandaloneNoteBtn")?.addEventListener("click", () => { closeAllPopovers(); createNewNotebook(false); });
    document.getElementById("v2ToggleLinkNoteBtn")?.addEventListener("click", () => {
        closeAllPopovers();
        const note = getActiveNoteFile(false);
        if (!note) return;
        if (note.linkedDocId) {
            note.linkedDocId = null;
            note.sizeLabel = "Standalone Note";
            showToast("Converted to standalone note.");
        } else if (state.activeDocId) {
            note.linkedDocId = state.activeDocId;
            note.sizeLabel = "Linked Note";
            showToast(`Linked note to ${getActiveDocument().name}.`);
        } else {
            showToast("Open a PDF first to link this note.");
        }
        renderNotesEditor();
        markWorkspaceDirty("notes");
    });
    document.getElementById("v2DeleteCurrentNoteBtn")?.addEventListener("click", () => {
        closeAllPopovers();
        const note = getActiveNoteFile(false);
        if (!note) return;
        const msg = document.createElement("p");
        msg.className = "v2-modal-note";
        msg.textContent = `Delete "${note.name.replace(/\.note$/i, "")}" from your Library and workspace?`;
        openDialogModal({
            title: "Delete Note",
            bodyEl: msg,
            confirmLabel: "Delete",
            danger: true,
            onConfirm: () => {
                state.files = state.files.filter(f => f.id !== note.id);
                state.activeNoteId = null;
                if (!state.activeDocId) {
                    state.layout.showNotes = false;
                } else {
                    state.layout.showNotes = false;
                    state.layout.preset = "pdf-only";
                }
                syncNavigationUI();
                renderWorkspaceState();
                markWorkspaceDirty("notes");
                showToast("Note deleted.");
                return true;
            }
        });
    });

    const updateActiveNotePrefs = patch => {
        const note = getActiveNoteFile(true);
        if (!note) return;
        note.pagePrefs = { ...DEFAULT_NOTE_PREFS(), ...(note.pagePrefs || {}), ...patch };
        note.modifiedAt = Math.floor(Date.now() / 1000);
        applyNotebookPreferences(note);
        markWorkspaceDirty("notes");
    };
    document.getElementById("v2PageStyleMenu")?.addEventListener("click", evt => evt.stopPropagation());
    document.querySelectorAll("[data-nb-mode]").forEach(btn => btn.addEventListener("click", () => updateActiveNotePrefs({ mode: btn.dataset.nbMode })));
    document.querySelectorAll("[data-nb-style]").forEach(btn => btn.addEventListener("click", () => updateActiveNotePrefs({ mode: "notebook", style: btn.dataset.nbStyle })));
    document.querySelectorAll("[data-nb-spacing]").forEach(btn => btn.addEventListener("click", () => updateActiveNotePrefs({ spacing: btn.dataset.nbSpacing })));
    document.querySelectorAll("[data-nb-linecolor]").forEach(btn => btn.addEventListener("click", () => updateActiveNotePrefs({ lineColor: btn.dataset.nbLinecolor })));
    document.querySelectorAll("[data-nb-bg]").forEach(btn => btn.addEventListener("click", () => updateActiveNotePrefs({ bg: btn.dataset.nbBg })));
    document.querySelectorAll("[data-nb-size]").forEach(btn => btn.addEventListener("click", () => updateActiveNotePrefs({ size: btn.dataset.nbSize })));
    document.getElementById("v2NbMarginCheck")?.addEventListener("change", evt => updateActiveNotePrefs({ leftMargin: evt.target.checked }));

    document.getElementById("v2FormatBlockSelect")?.addEventListener("change", evt => applyEditorCommand(evt.target.value));
    document.querySelectorAll("[data-editor-cmd]").forEach(btn => btn.addEventListener("click", () => {
        closeAllPopovers();
        applyEditorCommand(btn.dataset.editorCmd);
    }));
    document.getElementById("v2NoteImageInput")?.addEventListener("change", evt => {
        const file = evt.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            insertHtmlAtEditorEndOrSelection(`<img src="${reader.result}" alt="${escapeHtml(file.name)}"><p><br></p>`);
        };
        reader.readAsDataURL(file);
        evt.target.value = "";
    });
    document.getElementById("v2NoteUndoBtn")?.addEventListener("click", performNoteUndo);
    document.getElementById("v2NoteRedoBtn")?.addEventListener("click", performNoteRedo);
    document.getElementById("v2NotesEditor")?.addEventListener("input", syncNoteFromDom);
    document.getElementById("v2CornellCueEditor")?.addEventListener("input", evt => {
        const note = getActiveNoteFile(false);
        if (!note) return;
        note.cornell = { ...(note.cornell || {}), cuesHtml: evt.target.innerHTML };
        note.modifiedAt = Math.floor(Date.now() / 1000);
        markWorkspaceDirty("notes");
        window.requestAnimationFrame(syncNotebookPagination);
    });
    document.getElementById("v2CornellSummaryEditor")?.addEventListener("input", evt => {
        const note = getActiveNoteFile(false);
        if (!note) return;
        note.cornell = { ...(note.cornell || {}), summaryHtml: evt.target.innerHTML };
        note.modifiedAt = Math.floor(Date.now() / 1000);
        markWorkspaceDirty("notes");
        window.requestAnimationFrame(syncNotebookPagination);
    });
    if (window.ResizeObserver && document.getElementById("v2NotesEditor")) {
        const notesRo = new ResizeObserver(() => window.requestAnimationFrame(syncNotebookPagination));
        notesRo.observe(document.getElementById("v2NotesEditor"));
    }
    document.getElementById("v2NotesEditor")?.addEventListener("click", evt => {
        const refBtn = evt.target.closest(".v2-note-source-ref");
        if (!refBtn) return;
        const targetDocId = refBtn.dataset.docId;
        const targetPage = Math.max(1, parseInt(refBtn.dataset.page || "1", 10));
        if (targetDocId && getDocumentFiles().some(d => d.id === targetDocId)) {
            if (targetDocId !== state.activeDocId) {
                confirmUnsavedBeforeAction("opening the referenced PDF", () => {
                    state.activeDocId = targetDocId;
                    state.reader.page = targetPage;
                    state.layout.showReader = true;
                    state.layout.mobilePane = "reader";
                    state.layout.preset = state.layout.showNotes ? "split" : "pdf-only";
                    renderWorkspaceState();
                    scrollToReaderPage(targetPage, { smooth: true, flash: true });
                });
            } else {
                scrollToReaderPage(targetPage, { smooth: true, flash: true });
            }
            showToast(`Navigated to Page ${targetPage}.`);
        }
    });
    document.getElementById("v2NoteTitleInput")?.addEventListener("input", evt => {
        const note = getActiveNoteFile(false);
        if (!note) return;
        const raw = evt.target.value.trim() || "Untitled";
        note.name = raw.endsWith(".note") ? raw : `${raw}.note`;
        note.modifiedAt = Math.floor(Date.now() / 1000);
        markWorkspaceDirty("notes");
    });

    // Notes AI Preview Card Actions
    document.getElementById("v2NotesAiReplaceBtn")?.addEventListener("click", () => applyNotesAiPreview("replace"));
    document.getElementById("v2NotesAiInsertBtn")?.addEventListener("click", () => applyNotesAiPreview("insert"));
    const discardNotesAi = () => {
        document.getElementById("v2NotesAiPreviewCard").hidden = true;
        pendingNotesAiResult = null;
        pendingNotesRange = null;
    };
    document.getElementById("v2NotesAiDiscardBtn")?.addEventListener("click", discardNotesAi);
    document.getElementById("v2NotesAiCancelBtn")?.addEventListener("click", discardNotesAi);

    // Selection Listeners (PDF Reader & Notes Editor)
    ["v2PdfStage", "v2NotesEditor"].forEach(id => {
        const el = document.getElementById(id);
        el?.addEventListener("mouseup", () => window.setTimeout(inspectTextSelections, 15));
        el?.addEventListener("keyup", () => window.setTimeout(inspectTextSelections, 15));
    });
    ["v2SelectionPopover", "v2NotesSelectionPopover"].forEach(popId => {
        document.getElementById(popId)?.addEventListener("mousedown", evt => {
            evt.preventDefault();
        });
    });
    document.querySelectorAll("#v2SelectionPopover [data-sel-action]").forEach(btn => {
        btn.addEventListener("click", () => {
            const action = btn.dataset.selAction;
            const selObj = pendingPdfSelection;
            if (!selObj?.text) return;
            if (action === "copy") {
                navigator.clipboard?.writeText(selObj.text).then(() => showToast("Copied selected text.")).catch(() => {});
                hideSelectionPopovers();
            } else if (action === "bookmark") {
                toggleBookmarkOnActivePage(selObj);
                hideSelectionPopovers();
            } else if (action === "comment") {
                openAddCommentDialog(selObj);
                hideSelectionPopovers();
            } else {
                triggerContextualAskAi(selObj, action);
            }
        });
    });
    document.querySelectorAll("#v2SelectionPopover [data-hl-color]").forEach(btn => {
        btn.addEventListener("click", () => {
            if (pendingPdfSelection?.text) {
                addHighlightFromSelection(pendingPdfSelection, btn.dataset.hlColor);
            }
            hideSelectionPopovers();
        });
    });
    document.querySelectorAll("#v2NotesSelectionPopover [data-notes-ai]").forEach(btn => {
        btn.addEventListener("click", () => triggerNotesSelectionAi(btn.dataset.notesAi));
    });

    // Mobile Tabs & Draggable Splitters (State A horizontal + State B two-column)
    document.querySelectorAll("[data-mobile-pane]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.layout.mobilePane = btn.dataset.mobilePane;
            applyWorkspaceLayout();
        });
    });

    bindResizer("v2MainSplitter", evt => {
        const grid = document.getElementById("v2WorkspaceGrid");
        if (!grid) return;
        const rect = grid.getBoundingClientRect();
        const available = Math.max(600, rect.width);
        const pct = ((evt.clientX - rect.left) / available) * 100;
        const minPct = Math.max(30, (320 / available) * 100);
        const maxPct = Math.min(72, 100 - minPct);
        state.layout.readerPct = Math.round(Math.max(minPct, Math.min(maxPct, pct)));
        appRoot.style.setProperty("--v2-reader-width", `${state.layout.readerPct}%`);
    });

    bindResizer("v2LeftColumnSplitter", evt => {
        const col = document.getElementById("v2LeftColumn");
        if (!col) return;
        const rect = col.getBoundingClientRect();
        if (state.layout.showNotes) {
            const availH = Math.max(360, rect.height);
            const aiPct = ((rect.bottom - evt.clientY) / availH) * 100;
            state.layout.aiRowPct = Math.round(Math.max(25, Math.min(64, aiPct)));
            appRoot.style.setProperty("--v2-ai-row-height", `${state.layout.aiRowPct}%`);
        } else {
            const availW = Math.max(500, rect.width);
            const pdfPct = ((evt.clientX - rect.left) / availW) * 100;
            const aiPct = Math.round(Math.max(24, Math.min(56, 100 - pdfPct)));
            state.layout.aiColPct = aiPct;
            appRoot.style.setProperty("--v2-ai-col-width", `${aiPct}%`);
        }
    });

    // Global Keyboard Shortcuts (Section 11)
    document.addEventListener("keydown", evt => {
        const mod = evt.ctrlKey || evt.metaKey;
        const keyLower = evt.key.toLowerCase();
        const activeTag = document.activeElement?.tagName;
        const inInput = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT" || document.activeElement?.isContentEditable;

        if (mod && keyLower === "s") {
            evt.preventDefault();
            persistStateNow(true);
        } else if (mod && keyLower === "f" && state.destination === "workspace" && !isWorkspaceEmpty()) {
            evt.preventDefault();
            openWorkspaceFindBar("all");
        } else if (mod && keyLower === "k") {
            evt.preventDefault();
            openSearchModal();
        } else if (mod && keyLower === "z" && !evt.shiftKey && state.destination === "workspace") {
            const ctx = getActiveEditorContext();
            if (ctx === "notes") {
                evt.preventDefault();
                performNoteUndo();
            }
        } else if (mod && (keyLower === "y" || (keyLower === "z" && evt.shiftKey)) && state.destination === "workspace") {
            const ctx = getActiveEditorContext();
            if (ctx === "notes") {
                evt.preventDefault();
                performNoteRedo();
            }
        } else if (evt.key === "Escape") {
            setCommentPlacementMode(false);
            document.getElementById("v2SearchModalBackdrop").hidden = true;
            document.getElementById("v2UploadModalBackdrop").hidden = true;
            closeDialogModal();
            closeAllPopovers();
            closeContextMenu();
            hideSelectionPopovers();
            const findBar = document.getElementById("v2FindBar");
            const notesAiCard = document.getElementById("v2NotesAiPreviewCard");
            if (notesAiCard && !notesAiCard.hidden) {
                discardNotesAi();
            } else if (findBar && !findBar.hidden) {
                findBar.hidden = true;
                if (state.activeDocId && state.layout.showReader) renderReader();
            } else if (state.reader.annotationsOpen) {
                state.reader.annotationsOpen = false;
                renderReaderSidebarsOnly(getActiveDocument());
            } else if (state.layout.readerAiOpen) {
                state.layout.readerAiOpen = false;
                applyWorkspaceLayout();
                renderWorkspaceState();
            } else if (state.layout.focusedReading) {
                setLayoutPreset(state.layout.showNotes ? "split" : "pdf-only");
            }
        } else if (!inInput && state.destination === "workspace" && state.activeDocId && state.layout.showReader) {
            if (evt.key === "ArrowUp") {
                evt.preventDefault();
                scrollToReaderPage(Math.max(1, state.reader.page - 1), { smooth: true, flash: true });
            } else if (evt.key === "ArrowDown") {
                evt.preventDefault();
                const total = getDocumentTotalPages(getActiveDocument());
                scrollToReaderPage(Math.min(total, state.reader.page + 1), { smooth: true, flash: true });
            }
        }
    });

    window.addEventListener("beforeunload", evt => {
        if (hasUnsavedChanges()) {
            evt.preventDefault();
            evt.returnValue = "";
        }
    });

    // AI Workspace Controls
    document.getElementById("v2ToggleFocusedChatBtn")?.addEventListener("click", () => { state.layout.focusedChat = !state.layout.focusedChat; syncNavigationUI(); });
    document.getElementById("v2ClearTutorChatBtn")?.addEventListener("click", () => {
        getActiveConversation().messages = [];
        mountActiveTutorView();
        scheduleAutoSave();
    });

    document.querySelectorAll("[data-material-type]").forEach(btn => {
        btn.addEventListener("click", () => { state.materialStudio.kind = btn.dataset.materialType; state.materialStudio.editing = false; ensureMaterialPreview(true); });
    });
    document.getElementById("v2MaterialDepthSelect")?.addEventListener("change", evt => { state.materialStudio.depth = evt.target.value; });
    document.getElementById("v2MaterialScopeSelect")?.addEventListener("change", evt => { state.materialStudio.scope = evt.target.value; });
    document.getElementById("v2GenerateMaterialBtn")?.addEventListener("click", () => { state.materialStudio.editing = false; ensureMaterialPreview(true); showToast("Generated simulated study material preview."); });
    document.getElementById("v2EditMaterialBtn")?.addEventListener("click", () => {
        if (state.materialStudio.editing) {
            state.materialStudio.previewMarkdown = document.getElementById("v2MaterialRawEditor").value;
            state.materialStudio.editing = false;
        } else state.materialStudio.editing = true;
        ensureMaterialPreview(false);
    });
    document.getElementById("v2SaveMaterialBtn")?.addEventListener("click", () => {
        const doc = getAiContextDocument();
        const kind = state.materialStudio.kind;
        const isSheet = kind === "revision_sheet";
        state.files.unshift({
            id: `mat-saved-${Date.now()}`,
            kind: isSheet ? "revision_sheet" : "ai_material",
            materialKind: kind,
            typeLabel: isSheet ? "Revision Sheet" : "AI Study Material",
            name: `${state.materialStudio.previewTitle || doc.name}.${isSheet ? "sheet" : "ai"}`,
            parentId: state.explorer.currentFolderId ?? doc.parentId ?? null,
            linkedDocId: doc.id,
            modifiedAt: Math.floor(Date.now() / 1000),
            sizeLabel: isSheet ? "Revision Sheet" : "AI Material",
            favourite: false,
            markdown: state.materialStudio.previewMarkdown
        });
        scheduleAutoSave();
        showToast("Saved AI material into current Library folder.");
    });
    document.getElementById("v2InsertMaterialNotesBtn")?.addEventListener("click", () => {
        const note = getActiveNoteFile(true);
        const temp = document.createElement("div");
        renderMarkdownPreviewSafe(temp, state.materialStudio.previewMarkdown);
        note.noteHtml = `${note.noteHtml}<hr>${temp.innerHTML}`;
        pushNoteSnapshot(note.noteHtml);
        markWorkspaceDirty("notes");
        state.layout.showNotes = true;
        state.layout.mobilePane = "notes";
        navigateTo("workspace");
        showToast("Inserted generated study material into Personal Notes. Press Ctrl+S to save.");
    });

    document.querySelectorAll("[data-practice-mode]").forEach(btn => {
        btn.addEventListener("click", () => { state.practiceMode = btn.dataset.practiceMode; renderPracticeView(); });
    });
    document.getElementById("v2PracticeTopicSelect")?.addEventListener("change", evt => { state.practiceTopic = evt.target.value; state.practiceProgress.flashcardIndex = 0; renderPracticeView(); });
    document.getElementById("v2PracticeDifficultySelect")?.addEventListener("change", evt => { state.practiceDifficulty = evt.target.value; state.practiceProgress.flashcardIndex = 0; renderPracticeView(); });

    // Initial Boot
    syncThemeUi();
    syncNavigationUI();
    renderLibraryExplorer();
    renderWorkspaceState();
    ensureMaterialPreview();
    renderPracticeView();
    loadReadOnlyV1Sessions();
})();
