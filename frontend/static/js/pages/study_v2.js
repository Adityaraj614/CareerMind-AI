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
        activeDocId: "doc-dl",
        activeNoteId: "note-dl-linked",
        reader: {
            page: 1,
            zoom: 100,
            showThumbs: true
        },
        annotationsByDoc: {
            "doc-dl": {
                bookmarks: [2],
                highlights: [{ page: 2, text: "repeated multiplication causes exponential shrinking known as vanishing gradients" }]
            }
        },
        layout: {
            preset: "split",
            showReader: true,
            showNotes: true,
            showTutorDock: false,
            swapped: false,
            readerPct: 50,
            tutorPx: 340,
            mobilePane: "reader",
            focusedChat: false
        },
        tutor: {
            activeChatId: "chat-1",
            action: "explain",
            draft: "",
            attachedSelection: "",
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

    const loadSavedState = () => {
        const base = createDefaultState();
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return base;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") return base;
            return {
                ...base,
                ...parsed,
                explorer: { ...base.explorer, ...(parsed.explorer || {}) },
                reader: { ...base.reader, ...(parsed.reader || {}) },
                layout: { ...base.layout, ...(parsed.layout || {}) },
                tutor: { ...base.tutor, ...(parsed.tutor || {}) },
                materialStudio: { ...base.materialStudio, ...(parsed.materialStudio || {}) },
                practiceProgress: { ...base.practiceProgress, ...(parsed.practiceProgress || {}) },
                annotationsByDoc: { ...base.annotationsByDoc, ...(parsed.annotationsByDoc || {}) }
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
    let saveTimer = null;
    let toastTimer = null;
    let pendingSelectionText = "";
    const noteHistory = {};

    // Helpers
    const getAllFiles = () => [...state.files, ...v1SessionsMirrored];
    const getDocumentFiles = () => getAllFiles().filter(f => f.kind === "document");

    const getActiveDocument = () =>
        getDocumentFiles().find(d => d.id === state.activeDocId) ||
        getDocumentFiles()[0] || {
            id: "empty-doc",
            name: "No PDF Selected",
            kind: "document",
            pages: [{ pageNumber: 1, section: "Standalone Note Mode", headings: "No PDF Attached", paragraphs: ["You are currently working on a standalone Personal Note. Open any PDF from Library to view pages alongside your notes."], callout: "" }],
            tags: ["Notes"]
        };

    const getActiveNoteFile = () => {
        let note = state.files.find(f => f.id === state.activeNoteId && f.kind === "note");
        if (!note) {
            note = state.files.find(f => f.kind === "note" && f.linkedDocId === state.activeDocId);
        }
        if (!note) {
            const doc = getActiveDocument();
            note = {
                id: `note-auto-${doc.id}`,
                kind: "note",
                typeLabel: "Personal Note",
                name: `${doc.name.replace(/\.[^/.]+$/, "")} Notes.note`,
                parentId: doc.parentId ?? null,
                linkedDocId: doc.id,
                modifiedAt: Math.floor(Date.now() / 1000),
                sizeLabel: "Linked Note",
                favourite: false,
                noteHtml: `<p>Start writing structured study notes linked to <strong>${escapeHtml(doc.name)}</strong>.</p>`
            };
            state.files.push(note);
        }
        state.activeNoteId = note.id;
        return note;
    };

    const getDocHistory = noteId => {
        if (!noteHistory[noteId]) {
            const note = getActiveNoteFile();
            noteHistory[noteId] = { undo: [note.noteHtml || ""], redo: [] };
        }
        return noteHistory[noteId];
    };

    const getAnnotationsForDoc = docId => {
        if (!state.annotationsByDoc[docId]) {
            state.annotationsByDoc[docId] = { bookmarks: [], highlights: [] };
        }
        return state.annotationsByDoc[docId];
    };

    const getLearningPackForDoc = docId =>
        LEARNING_MODULES[docId] || LEARNING_MODULES["doc-dl"];

    const showToast = message => {
        const toast = document.getElementById("v2Toast");
        if (!toast) return;
        toast.textContent = message;
        toast.hidden = false;
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { toast.hidden = true; }, 2400);
    };

    const setSaveIndicator = status => {
        const pill = document.getElementById("v2GlobalSaveStatus");
        const noteBadge = document.getElementById("v2NoteSaveIndicator");
        [pill, noteBadge].forEach(el => {
            if (!el) return;
            el.classList.remove("is-saved", "is-saving", "is-unsaved");
            if (status === "saving") {
                el.classList.add("is-saving");
                el.textContent = "Saving...";
            } else if (status === "unsaved") {
                el.classList.add("is-unsaved");
                el.textContent = "Unsaved changes";
            } else {
                el.classList.add("is-saved");
                el.textContent = "Saved locally";
            }
        });
    };

    const persistStateNow = (announce = false) => {
        setSaveIndicator("saving");
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            console.warn("Unable to persist Study V2 prototype state locally:", err);
        }
        window.setTimeout(() => {
            setSaveIndicator("saved");
            if (announce) showToast("Saved locally in browser storage (prototype).");
        }, 180);
    };

    const scheduleAutoSave = () => {
        setSaveIndicator("unsaved");
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(() => persistStateNow(false), 600);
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

        const activeDoc = getActiveDocument();
        const destNames = {
            library: "Library",
            workspace: "Study Workspace",
            ai: state.aiMode === "tutor" ? "AI Tutor" : state.aiMode === "materials" ? "AI Study Materials" : "Learn & Practice"
        };
        document.getElementById("v2CrumbDestination").textContent = destNames[state.destination] || "Study Workspace";
        document.getElementById("v2CrumbDocument").textContent = activeDoc.name;
        document.getElementById("v2AiContextDocName").textContent = activeDoc.name;

        renderPreviousChats();
        applyWorkspaceLayout();
        mountActiveTutorView();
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
            renderReader();
            renderNotesEditor();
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
            state.activeDocId = file.id;
            const linked = state.files.find(n => n.kind === "note" && n.linkedDocId === file.id);
            if (linked) state.activeNoteId = linked.id;
            state.reader.page = 1;
            state.layout.showReader = true;
            state.layout.mobilePane = "reader";
            navigateTo("workspace");
        } else if (file.kind === "note") {
            state.activeNoteId = file.id;
            if (file.linkedDocId && getDocumentFiles().some(d => d.id === file.linkedDocId)) {
                state.activeDocId = file.linkedDocId;
                state.layout.showReader = true;
            } else {
                state.layout.showReader = false;
            }
            state.layout.showNotes = true;
            state.layout.mobilePane = "notes";
            navigateTo("workspace");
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
                const newNote = {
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
                };
                state.files.unshift(newNote);
                scheduleAutoSave();
                openExplorerItem("file", newNote.id);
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
    // B. STUDY WORKSPACE — PDF READER & PERSONAL NOTES EDITOR
    // =========================================================

    const applyHighlightsToParagraph = (text, pageHighlights) => {
        let html = escapeHtml(text);
        pageHighlights.forEach(item => {
            const snippet = escapeHtml(item.text);
            if (snippet && html.includes(snippet)) {
                html = html.replace(snippet, `<mark class="v2-pdf-highlight">${snippet}</mark>`);
            }
        });
        return html;
    };

    const renderReader = () => {
        const doc = getActiveDocument();
        const pages = doc.pages || [];
        const totalPages = Math.max(1, pages.length);
        state.reader.page = Math.max(1, Math.min(state.reader.page, totalPages));

        const currentPageObj = pages[state.reader.page - 1] || { pageNumber: 1, section: doc.name, headings: "", paragraphs: [""], callout: "" };
        const annotations = getAnnotationsForDoc(doc.id);
        const isBookmarked = annotations.bookmarks.includes(state.reader.page);
        const pageHighlights = annotations.highlights.filter(h => h.page === state.reader.page);

        document.getElementById("v2ReaderDocTitle").textContent = doc.name;
        document.getElementById("v2PageIndicator").textContent = `${state.reader.page} / ${totalPages}`;
        document.getElementById("v2ZoomIndicator").textContent = `${state.reader.zoom}%`;

        const bookmarkBtn = document.getElementById("v2BookmarkPageBtn");
        bookmarkBtn.classList.toggle("is-active", isBookmarked);
        bookmarkBtn.textContent = isBookmarked ? "Bookmarked" : "Bookmark";

        document.getElementById("v2ToggleThumbsBtn").classList.toggle("is-active", state.reader.showThumbs);

        const rail = document.getElementById("v2ThumbnailsRail");
        rail.hidden = !state.reader.showThumbs;
        if (state.reader.showThumbs) {
            rail.replaceChildren();
            pages.forEach(p => {
                const thumb = document.createElement("button");
                thumb.type = "button";
                thumb.className = `v2-thumb-card${p.pageNumber === state.reader.page ? " is-active" : ""}`;
                const bm = annotations.bookmarks.includes(p.pageNumber) ? "★" : "";
                thumb.innerHTML = `<div class="v2-thumb-head"><span>P.${p.pageNumber}</span><span>${bm}</span></div><div class="v2-thumb-snippet">${escapeHtml(p.section)}</div>`;
                thumb.addEventListener("click", () => {
                    state.reader.page = p.pageNumber;
                    renderReader();
                });
                rail.appendChild(thumb);
            });
        }

        const pageCanvas = document.getElementById("v2PdfPageCanvas");
        pageCanvas.style.fontSize = `${(state.reader.zoom / 100) * 15.5}px`;
        pageCanvas.innerHTML = `
            <div class="v2-pdf-page-header">
                <span>${escapeHtml(doc.name)}</span>
                <span>Page ${currentPageObj.pageNumber} of ${totalPages}${isBookmarked ? " · ★ Bookmarked" : ""}</span>
            </div>
            <h2>${escapeHtml(currentPageObj.section)}</h2>
            <h3>${escapeHtml(currentPageObj.headings)}</h3>
            ${(currentPageObj.paragraphs || []).map(p => `<p>${applyHighlightsToParagraph(p, pageHighlights)}</p>`).join("")}
            ${currentPageObj.callout ? `<div class="v2-pdf-callout">${escapeHtml(currentPageObj.callout)}</div>` : ""}
        `;

        const annWrap = document.getElementById("v2ReaderAnnotations");
        annWrap.replaceChildren();
        pageHighlights.forEach(h => {
            const chip = document.createElement("div");
            chip.className = "v2-annotation-chip";
            chip.innerHTML = `<span>Highlight (P.${h.page}): “${escapeHtml(h.text.slice(0, 95))}${h.text.length > 95 ? "..." : ""}”</span>`;
            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.className = "v2-mini-btn";
            removeBtn.textContent = "Remove";
            removeBtn.addEventListener("click", () => {
                annotations.highlights = annotations.highlights.filter(item => !(item.page === h.page && item.text === h.text));
                renderReader();
                scheduleAutoSave();
            });
            chip.appendChild(removeBtn);
            annWrap.appendChild(chip);
        });
    };

    const updateUndoRedoButtons = () => {
        const note = getActiveNoteFile();
        const hist = getDocHistory(note.id);
        const canUndo = hist.undo.length > 1;
        const canRedo = hist.redo.length > 0;
        ["v2ToolbarUndoBtn", "v2NoteUndoBtn"].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = !canUndo;
        });
        ["v2ToolbarRedoBtn", "v2NoteRedoBtn"].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = !canRedo;
        });
    };

    const renderNotesEditor = () => {
        const note = getActiveNoteFile();
        const linkedDoc = note.linkedDocId ? getDocumentFiles().find(d => d.id === note.linkedDocId) : null;
        document.getElementById("v2NoteTitleInput").value = note.name.replace(/\.note$/i, "");
        document.getElementById("v2LinkedDocChip").textContent = linkedDoc
            ? `Linked: ${linkedDoc.name}`
            : `Standalone · ${getFolderPathString(note.parentId)}`;

        const editor = document.getElementById("v2NotesEditor");
        if (editor.innerHTML !== note.noteHtml) {
            editor.innerHTML = note.noteHtml || "";
        }
        getDocHistory(note.id);
        updateUndoRedoButtons();
    };

    const pushNoteSnapshot = html => {
        const note = getActiveNoteFile();
        const hist = getDocHistory(note.id);
        if (hist.undo[hist.undo.length - 1] !== html) {
            hist.undo.push(html);
            if (hist.undo.length > 40) hist.undo.shift();
            hist.redo = [];
        }
        updateUndoRedoButtons();
    };

    const syncNoteFromDom = () => {
        const editor = document.getElementById("v2NotesEditor");
        const note = getActiveNoteFile();
        note.noteHtml = editor.innerHTML;
        note.modifiedAt = Math.floor(Date.now() / 1000);
        pushNoteSnapshot(note.noteHtml);
        scheduleAutoSave();
    };

    const performNoteUndo = () => {
        const note = getActiveNoteFile();
        const hist = getDocHistory(note.id);
        if (hist.undo.length <= 1) return;
        hist.redo.push(hist.undo.pop());
        const previous = hist.undo[hist.undo.length - 1];
        note.noteHtml = previous;
        document.getElementById("v2NotesEditor").innerHTML = previous;
        updateUndoRedoButtons();
        scheduleAutoSave();
    };

    const performNoteRedo = () => {
        const note = getActiveNoteFile();
        const hist = getDocHistory(note.id);
        if (hist.redo.length === 0) return;
        const next = hist.redo.pop();
        hist.undo.push(next);
        note.noteHtml = next;
        document.getElementById("v2NotesEditor").innerHTML = next;
        updateUndoRedoButtons();
        scheduleAutoSave();
    };

    const applyEditorCommand = cmd => {
        const editor = document.getElementById("v2NotesEditor");
        editor.focus();
        if (cmd === "h1" || cmd === "h2" || cmd === "p" || cmd === "blockquote") {
            document.execCommand("formatBlock", false, `<${cmd}>`);
        } else if (cmd === "insertTable") {
            document.execCommand("insertHTML", false, `<table><thead><tr><th>Concept</th><th>Mechanism</th><th>Key Takeaway</th></tr></thead><tbody><tr><td>Term 1</td><td>How it works</td><td>Why it matters</td></tr></tbody></table><p></p>`);
        } else {
            document.execCommand(cmd, false, null);
        }
        syncNoteFromDom();
    };

    const applyWorkspaceLayout = () => {
        const grid = document.getElementById("v2WorkspaceGrid");
        const readerPane = document.getElementById("v2ReaderPane");
        const notesPane = document.getElementById("v2NotesPane");
        const tutorDock = document.getElementById("v2TutorDock");
        const mainSplitter = document.getElementById("v2MainSplitter");
        const tutorSplitter = document.getElementById("v2TutorSplitter");
        const restoreBar = document.getElementById("v2CollapsedRestoreBar");
        if (!grid) return;

        appRoot.style.setProperty("--v2-reader-width", `${state.layout.readerPct}%`);
        appRoot.style.setProperty("--v2-tutor-width", `${state.layout.tutorPx}px`);
        grid.dataset.swapped = String(state.layout.swapped);
        grid.dataset.mobilePane = state.layout.mobilePane;

        const showReader = Boolean(state.layout.showReader);
        const showNotes = Boolean(state.layout.showNotes);
        const showTutor = Boolean(state.layout.showTutorDock);

        readerPane.hidden = !showReader;
        notesPane.hidden = !showNotes;
        tutorDock.hidden = !showTutor;
        mainSplitter.hidden = !(showReader && showNotes);
        tutorSplitter.hidden = !(showTutor && (showReader || showNotes));
        readerPane.style.flex = (!showNotes && showReader) ? "1 1 0" : "";

        document.getElementById("v2ToggleReaderCheck").checked = showReader;
        document.getElementById("v2ToggleNotesCheck").checked = showNotes;
        document.getElementById("v2ToggleTutorDockCheck").checked = showTutor;

        document.querySelectorAll("[data-layout-preset]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.layoutPreset === state.layout.preset);
        });
        document.querySelectorAll("[data-mobile-pane]").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.mobilePane === state.layout.mobilePane);
        });

        const hiddenList = [];
        if (!showReader) hiddenList.push({ label: "Show PDF Reader", key: "showReader" });
        if (!showNotes) hiddenList.push({ label: "Show Notes Editor", key: "showNotes" });
        restoreBar.replaceChildren();
        restoreBar.hidden = hiddenList.length === 0;
        if (hiddenList.length > 0) {
            const label = document.createElement("span");
            label.textContent = "Collapsed panels:";
            restoreBar.appendChild(label);
            hiddenList.forEach(item => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "v2-mini-btn";
                btn.textContent = `+ ${item.label}`;
                btn.addEventListener("click", () => {
                    state.layout[item.key] = true;
                    state.layout.preset = "split";
                    applyWorkspaceLayout();
                });
                restoreBar.appendChild(btn);
            });
        }
    };

    const setLayoutPreset = preset => {
        state.layout.preset = preset;
        if (preset === "split") {
            state.layout.showReader = true; state.layout.showNotes = true; state.layout.readerPct = 50;
        } else if (preset === "wide-reader") {
            state.layout.showReader = true; state.layout.showNotes = true; state.layout.readerPct = 65;
        } else if (preset === "wide-notes") {
            state.layout.showReader = true; state.layout.showNotes = true; state.layout.readerPct = 35;
        } else if (preset === "focus-reader") {
            state.layout.showReader = true; state.layout.showNotes = false;
        } else if (preset === "focus-notes") {
            state.layout.showReader = false; state.layout.showNotes = true;
        }
        applyWorkspaceLayout();
        scheduleAutoSave();
    };

    // =========================================================
    // C. AI TUTOR, MATERIALS & LEARN PRACTICE (UNCHANGED FLOW)
    // =========================================================

    const getActiveConversation = () => {
        let conv = state.tutor.conversations.find(c => c.id === state.tutor.activeChatId);
        if (!conv) {
            const doc = getActiveDocument();
            conv = {
                id: `chat-${Date.now()}`,
                title: `${doc.name.replace(/\.[^/.]+$/, "")} Discussion`,
                docId: doc.id,
                timestamp: Math.floor(Date.now() / 1000),
                messages: [
                    {
                        role: "assistant",
                        title: `AI Tutor — ${doc.name}`,
                        body: "Ask a question about this document or select text in the Reader / Notes Editor for contextual help (simulated prototype).",
                        citation: { doc: doc.name, section: doc.pages?.[0]?.section || "Overview", page: "Page 1" }
                    }
                ]
            };
            state.tutor.conversations.unshift(conv);
            state.tutor.activeChatId = conv.id;
        }
        return conv;
    };

    const buildSimulatedTutorReply = (question, action, excerpt, doc) => {
        const refPage = doc.pages?.[Math.min(state.reader.page - 1, (doc.pages?.length || 1) - 1)] || { section: "Overview", pageNumber: 1 };
        const focusExcerpt = excerpt ? `“${excerpt.slice(0, 140)}${excerpt.length > 140 ? "..." : ""}”` : `**${refPage.section}**`;

        if (action === "summarize") {
            return {
                title: "Concise Summary (Simulated AI)",
                body: `Based on ${focusExcerpt} in **${doc.name}**:\n• Captures the core relationship in ${refPage.section}.\n• Connects the mechanism to practical tradeoffs on Page ${refPage.pageNumber}.`,
                citation: { doc: doc.name, section: refPage.section, page: `Page ${refPage.pageNumber}` }
            };
        }
        if (action === "simplify") {
            return {
                title: "Plain-Language Breakdown (Simulated AI)",
                body: `In simple terms, ${focusExcerpt} describes taking small, predictable feedback steps rather than guessing all at once.`,
                citation: { doc: doc.name, section: refPage.section, page: `Page ${refPage.pageNumber}` }
            };
        }
        if (action === "examples") {
            return {
                title: "Concrete Study Example (Simulated AI)",
                body: `Example grounded in **${refPage.section}** (Page ${refPage.pageNumber}): apply the rule on a small initial state, measure error, and observe convergence.`,
                citation: { doc: doc.name, section: refPage.section, page: `Page ${refPage.pageNumber}` }
            };
        }
        return {
            title: "Document-Grounded Explanation (Simulated AI)",
            body: `Regarding **“${question.slice(0, 100)}”**: Within **${refPage.section}** (Page ${refPage.pageNumber}), ${focusExcerpt} highlights how the underlying mechanism preserves stability and accuracy.`,
            citation: { doc: doc.name, section: refPage.section, page: `Page ${refPage.pageNumber}` }
        };
    };

    const renderTutorShellInto = mountEl => {
        if (!mountEl) return;
        const conv = getActiveConversation();
        const titleEl = document.getElementById("v2TutorThreadTitle");
        if (titleEl) titleEl.textContent = conv.title;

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
            }
            msgFeed.appendChild(bubble);
        });

        const promptsRow = document.createElement("div");
        promptsRow.className = "v2-tutor-prompts";
        ["Key mechanism in this page?", "Compare methods in table", "3 likely exam questions"].forEach(promptText => {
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
            banner.innerHTML = `<span><strong>Selected Excerpt:</strong> “${escapeHtml(state.tutor.attachedSelection.slice(0, 110))}${state.tutor.attachedSelection.length > 110 ? "..." : ""}”</span>`;
            const clearBtn = document.createElement("button");
            clearBtn.type = "button";
            clearBtn.className = "v2-mini-btn";
            clearBtn.textContent = "×";
            clearBtn.addEventListener("click", () => {
                state.tutor.attachedSelection = "";
                mountActiveTutorView();
            });
            banner.appendChild(clearBtn);
            mountEl.appendChild(banner);
        }

        mountEl.append(actionsRow, promptsRow);

        const composer = document.createElement("form");
        composer.className = "v2-tutor-composer";
        const textarea = document.createElement("textarea");
        textarea.placeholder = "Ask AI Tutor about this document or selection...";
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
        if (state.destination === "workspace" && state.layout.showTutorDock) {
            renderTutorShellInto(document.getElementById("v2DockTutorMount"));
        }
        if (state.destination === "ai" && state.aiMode === "tutor") {
            renderTutorShellInto(document.getElementById("v2FullTutorMount"));
        }
    };

    const submitTutorPrompt = () => {
        const query = state.tutor.draft.trim();
        if (!query) return;
        const doc = getActiveDocument();
        const conv = getActiveConversation();
        if (conv.messages.length <= 1 && conv.title.endsWith("Discussion")) {
            conv.title = query.slice(0, 42);
        }
        conv.timestamp = Math.floor(Date.now() / 1000);
        conv.messages.push({ role: "user", body: query });
        conv.messages.push({ role: "assistant", ...buildSimulatedTutorReply(query, state.tutor.action, state.tutor.attachedSelection, doc) });
        state.tutor.draft = "";
        state.tutor.attachedSelection = "";
        renderPreviousChats();
        mountActiveTutorView();
        scheduleAutoSave();
    };

    const hideSelectionPopover = () => {
        const pop = document.getElementById("v2SelectionPopover");
        if (pop) pop.hidden = true;
    };

    const inspectSelectionForAskAi = () => {
        const readerCanvas = document.getElementById("v2PdfPageCanvas");
        const notesEditor = document.getElementById("v2NotesEditor");
        const pop = document.getElementById("v2SelectionPopover");
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || !pop) { hideSelectionPopover(); return; }
        const text = sel.toString().trim();
        if (text.length < 4) { hideSelectionPopover(); return; }
        const anchorNode = sel.anchorNode;
        if (!((readerCanvas && readerCanvas.contains(anchorNode)) || (notesEditor && notesEditor.contains(anchorNode)))) {
            hideSelectionPopover();
            return;
        }
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        pendingSelectionText = text;
        pop.hidden = false;
        pop.style.top = `${Math.max(70, rect.top - 44)}px`;
        pop.style.left = `${Math.min(window.innerWidth - 340, Math.max(12, rect.left))}px`;
    };

    const triggerContextualAskAi = (selectionText, actionKey) => {
        const cleaned = selectionText.trim();
        if (!cleaned) return;
        const action = actionKey === "ask" ? "explain" : actionKey;
        const verbMap = {
            explain: "Explain this concept in context",
            summarize: "Summarize this excerpt cleanly",
            simplify: "Simplify this passage in plain language",
            examples: "Give concrete examples for this"
        };
        state.tutor.action = action;
        state.tutor.attachedSelection = cleaned;
        state.tutor.draft = `${verbMap[action] || "Explain"}: "${cleaned.slice(0, 140)}${cleaned.length > 140 ? "..." : ""}"`;

        if (state.destination === "workspace") {
            state.layout.showTutorDock = true;
            state.layout.mobilePane = "tutor";
            applyWorkspaceLayout();
            mountActiveTutorView();
            document.querySelector("#v2DockTutorMount textarea")?.focus();
        } else {
            navigateTo("ai", "tutor");
            document.querySelector("#v2FullTutorMount textarea")?.focus();
        }
        hideSelectionPopover();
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
        const doc = getActiveDocument();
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
        const pack = getLearningPackForDoc(state.activeDocId);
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
    // DOWNLOAD, SEARCH MODAL, UPLOAD & READ-ONLY V1 MIRROR
    // =========================================================

    const downloadLocalFile = (filename, content) => {
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = filename; a.click();
        URL.revokeObjectURL(url);
        showToast(`Downloaded ${filename} locally.`);
    };

    const handleExportFormat = format => {
        const doc = getActiveDocument();
        const note = getActiveNoteFile();
        const safeStem = (note.name || doc.name).replace(/\.[^/.]+$/, "").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "study-v2";
        if (format === "pdf-preview") {
            showToast("PDF export menu previewed (simulated in prototype; no backend write triggered).");
            return;
        }
        if (format === "markdown") {
            const plain = (note.noteHtml || "").replace(/<\/h[1-6]>/gi, "\n\n").replace(/<h[1-6][^>]*>/gi, "## ").replace(/<\/p>|<\/li>/gi, "\n").replace(/<li[^>]*>/gi, "- ").replace(/<[^>]+>/g, "").trim();
            downloadLocalFile(`${safeStem}.md`, `# ${note.name}\n\n${plain}`);
        } else if (format === "json") {
            downloadLocalFile(`${safeStem}.json`, JSON.stringify({ document: doc.name, note: note.name, learningModule: getLearningPackForDoc(doc.id) }, null, 2));
        } else {
            downloadLocalFile(`${safeStem}.txt`, `${note.name}\n\n${(note.noteHtml || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
        }
    };

    const renderGlobalSearchResults = query => {
        const listEl = document.getElementById("v2GlobalSearchResults");
        if (!listEl) return;
        const q = query.trim().toLowerCase();
        const results = [
            ...state.folders.map(f => ({ kind: "folder", id: f.id, name: f.name, sub: getFolderPathString(f.parentId), label: "FOLDER" })),
            ...getAllFiles().map(f => ({ kind: "file", id: f.id, name: f.name, sub: `${f.typeLabel} · ${getFolderPathString(f.parentId)}`, label: f.typeLabel.toUpperCase() }))
        ].filter(r => !q || `${r.name} ${r.sub} ${r.label}`.toLowerCase().includes(q)).slice(0, 12);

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

    const addLocalPrototypeDocument = (filename, snippetText, fullBodyText = "") => {
        const folderId = document.getElementById("v2UploadFolderSelect").value || null;
        const newDoc = {
            id: `doc-local-${Date.now()}`,
            kind: "document",
            typeLabel: "PDF Document",
            name: filename,
            parentId: folderId,
            modifiedAt: Math.floor(Date.now() / 1000),
            sizeLabel: "Local Prototype",
            favourite: false,
            tags: ["Local Prototype"],
            summarySnippet: snippetText,
            pages: [
                {
                    pageNumber: 1,
                    section: "1. Document Preview",
                    headings: filename.replace(/\.[^/.]+$/, ""),
                    paragraphs: fullBodyText
                        ? fullBodyText.split(/\n\s*\n/).filter(p => p.trim()).slice(0, 6)
                        : [`Prototype local preview staged for ${filename}. Select any text to test highlights and Contextual Ask AI.`],
                    callout: "Prototype Note: Backend upload routes were intentionally not modified."
                }
            ]
        };
        state.files.unshift(newDoc);
        document.getElementById("v2UploadModalBackdrop").hidden = true;
        renderLibraryExplorer();
        scheduleAutoSave();
        showToast(`Added "${filename}" to prototype Library.`);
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
        const doc = getActiveDocument();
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

    // Global Popovers (Layout, Export, Filter, Sort, Bottom-Right Layout)
    const closeAllPopovers = () => {
        ["v2LayoutMenu", "v2LibraryLayoutMenu", "v2ExportMenu", "v2FilterDropdown", "v2SortDropdown"].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.hidden = true;
        });
        ["v2ToolbarLayoutBtn", "v2LibraryFloatingLayoutBtn", "v2ToolbarExportBtn", "v2FilterMenuBtn", "v2SortMenuBtn"].forEach(id => {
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

    document.getElementById("v2ToolbarLayoutBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2ToolbarLayoutBtn", "v2LayoutMenu"); });
    document.getElementById("v2LibraryFloatingLayoutBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2LibraryFloatingLayoutBtn", "v2LibraryLayoutMenu"); });
    document.getElementById("v2LibraryFloatingUploadBtn")?.addEventListener("click", openUploadModal);
    document.getElementById("v2ToolbarExportBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2ToolbarExportBtn", "v2ExportMenu"); });
    document.getElementById("v2FilterMenuBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2FilterMenuBtn", "v2FilterDropdown"); });
    document.getElementById("v2SortMenuBtn")?.addEventListener("click", evt => { evt.stopPropagation(); toggleMenuPopover("v2SortMenuBtn", "v2SortDropdown"); });

    document.addEventListener("click", evt => {
        if (!evt.target.closest(".v2-popover-anchor")) closeAllPopovers();
        if (!evt.target.closest("#v2ContextMenu")) closeContextMenu();
    });

    document.querySelectorAll("[data-layout-preset]").forEach(btn => {
        btn.addEventListener("click", () => {
            closeAllPopovers();
            if (state.destination !== "workspace") navigateTo("workspace");
            setLayoutPreset(btn.dataset.layoutPreset);
        });
    });
    document.getElementById("v2ToggleReaderCheck")?.addEventListener("change", evt => { state.layout.showReader = evt.target.checked; applyWorkspaceLayout(); });
    document.getElementById("v2ToggleNotesCheck")?.addEventListener("change", evt => { state.layout.showNotes = evt.target.checked; applyWorkspaceLayout(); });
    document.getElementById("v2ToggleTutorDockCheck")?.addEventListener("change", evt => {
        state.layout.showTutorDock = evt.target.checked;
        if (state.destination !== "workspace" && evt.target.checked) navigateTo("workspace");
        applyWorkspaceLayout();
        mountActiveTutorView();
    });
    document.getElementById("v2SwapPanelsBtn")?.addEventListener("click", () => { state.layout.swapped = !state.layout.swapped; applyWorkspaceLayout(); scheduleAutoSave(); });
    document.querySelectorAll("[data-export-format]").forEach(btn => {
        btn.addEventListener("click", () => { closeAllPopovers(); handleExportFormat(btn.dataset.exportFormat); });
    });

    document.getElementById("v2ToolbarSaveBtn")?.addEventListener("click", () => persistStateNow(true));
    document.getElementById("v2ToolbarUndoBtn")?.addEventListener("click", performNoteUndo);
    document.getElementById("v2ToolbarRedoBtn")?.addEventListener("click", performNoteRedo);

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

    // Explorer empty-space click & right-click (New Folder / Import Document)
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
    document.getElementById("v2ToolbarSearchBtn")?.addEventListener("click", openSearchModal);
    document.getElementById("v2CloseSearchModalBtn")?.addEventListener("click", () => { document.getElementById("v2SearchModalBackdrop").hidden = true; });
    document.getElementById("v2SearchModalBackdrop")?.addEventListener("click", evt => { if (evt.target.id === "v2SearchModalBackdrop") evt.target.hidden = true; });
    document.getElementById("v2GlobalSearchInput")?.addEventListener("input", evt => renderGlobalSearchResults(evt.target.value));

    document.getElementById("v2CloseUploadModalBtn")?.addEventListener("click", () => { document.getElementById("v2UploadModalBackdrop").hidden = true; });
    document.getElementById("v2UploadModalBackdrop")?.addEventListener("click", evt => { if (evt.target.id === "v2UploadModalBackdrop") evt.target.hidden = true; });
    document.getElementById("v2PickLocalFileBtn")?.addEventListener("click", () => document.getElementById("v2PrototypeFileInput").click());
    document.getElementById("v2PrototypeDropzone")?.addEventListener("click", () => document.getElementById("v2PrototypeFileInput").click());
    document.getElementById("v2PrototypeFileInput")?.addEventListener("change", evt => {
        const file = evt.target.files?.[0];
        if (!file) return;
        if (file.name.endsWith(".txt") || file.name.endsWith(".md")) {
            const reader = new FileReader();
            reader.onload = () => addLocalPrototypeDocument(file.name, "Local text document imported into prototype.", String(reader.result || ""));
            reader.readAsText(file);
        } else {
            addLocalPrototypeDocument(file.name, `Local PDF (${Math.max(1, Math.round(file.size / 1024))} KB) staged in browser prototype.`);
        }
        evt.target.value = "";
    });
    document.getElementById("v2AddSampleDocBtn")?.addEventListener("click", () => {
        addLocalPrototypeDocument("Transformer Attention Architecture.pdf", "Self-attention and multi-head projections.", "Attention mechanisms allow sequence models to relate distant tokens in O(1) path length.");
    });

    document.getElementById("v2DialogCancelBtn")?.addEventListener("click", closeDialogModal);
    document.getElementById("v2DialogCancelFooterBtn")?.addEventListener("click", closeDialogModal);
    document.getElementById("v2DialogConfirmBtn")?.addEventListener("click", () => activeDialogConfirm?.());
    document.getElementById("v2DialogModalBackdrop")?.addEventListener("click", evt => { if (evt.target.id === "v2DialogModalBackdrop") closeDialogModal(); });

    document.addEventListener("keydown", evt => {
        if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === "k") {
            evt.preventDefault();
            openSearchModal();
        } else if (evt.key === "Escape") {
            document.getElementById("v2SearchModalBackdrop").hidden = true;
            document.getElementById("v2UploadModalBackdrop").hidden = true;
            closeDialogModal();
            closeAllPopovers();
            closeContextMenu();
            hideSelectionPopover();
        }
    });

    // Reader & Notes Controls (Study Workspace)
    document.getElementById("v2ToggleThumbsBtn")?.addEventListener("click", () => { state.reader.showThumbs = !state.reader.showThumbs; renderReader(); });
    document.getElementById("v2PrevPageBtn")?.addEventListener("click", () => { state.reader.page = Math.max(1, state.reader.page - 1); renderReader(); });
    document.getElementById("v2NextPageBtn")?.addEventListener("click", () => { state.reader.page = Math.min((getActiveDocument().pages || []).length, state.reader.page + 1); renderReader(); });
    document.getElementById("v2ZoomOutBtn")?.addEventListener("click", () => { state.reader.zoom = Math.max(80, state.reader.zoom - 10); renderReader(); });
    document.getElementById("v2ZoomInBtn")?.addEventListener("click", () => { state.reader.zoom = Math.min(140, state.reader.zoom + 10); renderReader(); });
    document.getElementById("v2BookmarkPageBtn")?.addEventListener("click", () => {
        const ann = getAnnotationsForDoc(state.activeDocId);
        const page = state.reader.page;
        ann.bookmarks = ann.bookmarks.includes(page) ? ann.bookmarks.filter(p => p !== page) : [...ann.bookmarks, page];
        renderReader(); scheduleAutoSave();
    });
    document.getElementById("v2HighlightSelectionBtn")?.addEventListener("click", () => {
        const doc = getActiveDocument();
        const selText = window.getSelection()?.toString().trim();
        const pageObj = (doc.pages || [])[state.reader.page - 1];
        const targetText = selText && selText.length >= 4 ? selText : (pageObj?.paragraphs?.[0] || "").slice(0, 80);
        if (!targetText) return;
        const ann = getAnnotationsForDoc(doc.id);
        if (!ann.highlights.some(h => h.page === state.reader.page && h.text === targetText)) {
            ann.highlights.push({ page: state.reader.page, text: targetText });
        }
        renderReader(); scheduleAutoSave();
    });
    document.getElementById("v2SimulateSelectReaderBtn")?.addEventListener("click", () => {
        const firstPara = document.getElementById("v2PdfPageCanvas")?.querySelector("p");
        if (!firstPara) return;
        const range = document.createRange();
        range.selectNodeContents(firstPara);
        const sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(range);
        inspectSelectionForAskAi();
    });
    document.getElementById("v2CollapseReaderBtn")?.addEventListener("click", () => { state.layout.showReader = false; applyWorkspaceLayout(); });
    document.getElementById("v2CollapseNotesBtn")?.addEventListener("click", () => { state.layout.showNotes = false; applyWorkspaceLayout(); });
    document.getElementById("v2OpenAiForDocBtn")?.addEventListener("click", () => { state.layout.showTutorDock = true; state.layout.mobilePane = "tutor"; applyWorkspaceLayout(); mountActiveTutorView(); });
    document.getElementById("v2CloseTutorDockBtn")?.addEventListener("click", () => { state.layout.showTutorDock = false; applyWorkspaceLayout(); });
    document.getElementById("v2ExpandTutorFullBtn")?.addEventListener("click", () => navigateTo("ai", "tutor"));

    document.querySelectorAll("[data-mobile-pane]").forEach(btn => {
        btn.addEventListener("click", () => {
            state.layout.mobilePane = btn.dataset.mobilePane;
            if (btn.dataset.mobilePane === "tutor") state.layout.showTutorDock = true;
            applyWorkspaceLayout();
            mountActiveTutorView();
        });
    });

    document.querySelectorAll("[data-editor-cmd]").forEach(btn => btn.addEventListener("click", () => applyEditorCommand(btn.dataset.editorCmd)));
    document.getElementById("v2NoteUndoBtn")?.addEventListener("click", performNoteUndo);
    document.getElementById("v2NoteRedoBtn")?.addEventListener("click", performNoteRedo);
    document.getElementById("v2NotesEditor")?.addEventListener("input", syncNoteFromDom);
    document.getElementById("v2NoteTitleInput")?.addEventListener("input", evt => {
        const note = getActiveNoteFile();
        const raw = evt.target.value.trim() || "Untitled";
        note.name = raw.endsWith(".note") ? raw : `${raw}.note`;
        note.modifiedAt = Math.floor(Date.now() / 1000);
        scheduleAutoSave();
    });

    ["v2PdfPageCanvas", "v2NotesEditor"].forEach(id => {
        const el = document.getElementById(id);
        el?.addEventListener("mouseup", () => window.setTimeout(inspectSelectionForAskAi, 10));
        el?.addEventListener("keyup", () => window.setTimeout(inspectSelectionForAskAi, 10));
    });
    document.querySelectorAll("#v2SelectionPopover button").forEach(btn => {
        btn.addEventListener("click", () => triggerContextualAskAi(pendingSelectionText, btn.dataset.selAction));
    });

    bindResizer("v2MainSplitter", evt => {
        const grid = document.getElementById("v2WorkspaceGrid");
        if (!grid) return;
        const rect = grid.getBoundingClientRect();
        const tutorOffset = state.layout.showTutorDock ? state.layout.tutorPx : 0;
        const available = Math.max(400, rect.width - tutorOffset);
        let pct = ((evt.clientX - rect.left) / available) * 100;
        if (state.layout.swapped) pct = 100 - pct;
        state.layout.readerPct = Math.round(Math.max(25, Math.min(75, pct)));
        appRoot.style.setProperty("--v2-reader-width", `${state.layout.readerPct}%`);
    });
    bindResizer("v2TutorSplitter", evt => {
        const grid = document.getElementById("v2WorkspaceGrid");
        if (!grid) return;
        const rect = grid.getBoundingClientRect();
        const width = Math.round(Math.max(260, Math.min(480, rect.right - evt.clientX)));
        state.layout.tutorPx = width;
        appRoot.style.setProperty("--v2-tutor-width", `${width}px`);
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
        const doc = getActiveDocument();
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
        const note = getActiveNoteFile();
        const temp = document.createElement("div");
        renderMarkdownPreviewSafe(temp, state.materialStudio.previewMarkdown);
        note.noteHtml = `${note.noteHtml}<hr>${temp.innerHTML}`;
        pushNoteSnapshot(note.noteHtml);
        state.layout.showNotes = true;
        state.layout.mobilePane = "notes";
        navigateTo("workspace");
        showToast("Inserted generated study material into Personal Notes.");
    });

    document.querySelectorAll("[data-practice-mode]").forEach(btn => {
        btn.addEventListener("click", () => { state.practiceMode = btn.dataset.practiceMode; renderPracticeView(); });
    });
    document.getElementById("v2PracticeTopicSelect")?.addEventListener("change", evt => { state.practiceTopic = evt.target.value; state.practiceProgress.flashcardIndex = 0; renderPracticeView(); });
    document.getElementById("v2PracticeDifficultySelect")?.addEventListener("change", evt => { state.practiceDifficulty = evt.target.value; state.practiceProgress.flashcardIndex = 0; renderPracticeView(); });

    // Initial Boot
    syncNavigationUI();
    renderLibraryExplorer();
    renderReader();
    renderNotesEditor();
    ensureMaterialPreview();
    renderPracticeView();
    loadReadOnlyV1Sessions();
})();
