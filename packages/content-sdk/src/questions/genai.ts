import type { ServerQuestion } from '@vivavo/shared';

export const GENAI_QUESTIONS: ServerQuestion[] = [
  {
    id: 'genai-l1-kv-cache-paged-attention',
    domainSlug: 'genai',
    topicSlug: 'llm-inference',
    topicName: 'LLM Inference & KV-Cache Systems',
    level: 1,
    title: 'Eliminating 65% KV-Cache VRAM Fragmentation in LLM Serving',
    prompt:
      'Your HuggingFace `generate()` server hits CUDA OOM at just 12 concurrent requests on an 80GB A100 because it pre-allocates contiguous KV-cache memory for `max_seq_len=32k` per request and waits for the longest response in a static batch to finish. Speak the two missing serving primitives in the blank stage and explain how they unlock 4x+ concurrency.',
    constraints: [
      'Single 80GB GPU serving variable-length prompts (200 to 16,000 tokens)',
      'Must eliminate internal/external KV-cache fragmentation and batch-straggler stalls',
    ],
    timeLimitSec: 45,
    hint: 'Think of the virtual-memory paging mechanism introduced by vLLM and iteration-level scheduling that lets finished requests leave a batch immediately.',
    diagram: {
      kind: 'pipeline-flow',
      title: 'LLM Inference Engine — KV-Cache & Batching Bottleneck',
      stages: [
        { id: 's1', label: 'Request Queue', detail: 'Variable lengths (200–16k tokens)', status: 'normal' },
        { id: 's2', label: '___ MISSING ENGINE PRIMITIVES ___', detail: 'Non-contiguous KV blocks + iteration-level scheduling', status: 'blank' },
        { id: 's3', label: 'Contiguous KV Alloc', detail: '65% VRAM wasted on unused max_seq_len slots', status: 'bug' },
        { id: 's4', label: 'Static Decode Batch', detail: 'Short outputs stall waiting on longest generation', status: 'bottleneck' },
      ],
      annotation: 'Moving from naive HuggingFace generate() to modern LLM serving engines boosts throughput 4–10x.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'genai-l1-c1',
          label: 'Name PagedAttention (virtual-memory non-contiguous KV blocks + block tables)',
          weight: 45,
          requiredSpecificity: 'Identify **PagedAttention** (as in vLLM / SGLang): splitting each request\'s KV-cache into small fixed-size non-contiguous physical memory blocks mapped via a logical-to-physical block table, allocated lazily on demand to eliminate internal/external VRAM fragmentation.',
          expectedConcepts: ['PagedAttention', 'non-contiguous', 'KV blocks', 'block table', 'virtual memory', 'fragmentation', 'vLLM'],
        },
        {
          id: 'genai-l1-c2',
          label: 'Name Continuous Batching (iteration-level scheduling) to eliminate straggler stalls',
          weight: 40,
          requiredSpecificity: 'Identify **Continuous Batching** (iteration-level / in-flight batching): scheduling at every decode token step so completed sequences exit immediately and release KV blocks while new queued requests join mid-batch without waiting for the longest generation.',
          expectedConcepts: ['Continuous Batching', 'iteration-level', 'in-flight batching', 'straggler', 'release immediately', 'decode step'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-l1-b1',
          label: 'Connect KV blocks to Copy-on-Write / Automatic Prefix Caching for shared system prompts',
          weight: 15,
          requiredSpecificity: 'Explain that PagedAttention block tables also enable **Automatic Prefix Caching** (RadixAttention / Copy-on-Write physical blocks) so concurrent requests sharing the same system prompt reuse identical KV blocks in VRAM with zero redundant storage or prefill.',
          expectedConcepts: ['Prefix Caching', 'RadixAttention', 'Copy-on-Write', 'shared system prompt', 'reuse KV blocks'],
        },
      ],
      redFlags: [
        {
          id: 'genai-l1-rf1',
          label: 'Claims disabling KV-cache saves VRAM without hurting decode speed or blames model weights alone for OOM',
          triggerPatterns: [
            'turn off KV caching in production so memory stays low',
            'KV cache size is fixed regardless of batch size or sequence length',
            'just pad every prompt to 32k tokens uniformly',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['just use FlashAttention alone to fix static batching', 'add more GPUs without fixing engine', 'use LangChain'],
    },
    modelAnswer: {
      summary:
        'Replace naive contiguous static batching with `PagedAttention` (on-demand non-contiguous KV blocks via block tables) and `Continuous Batching` (iteration-level scheduling) to eliminate VRAM waste and straggler stalls.',
      fullAnswer:
        'The two missing primitives are `PagedAttention` and `Continuous Batching` (as implemented in vLLM, SGLang, or TensorRT-LLM). First, `PagedAttention` borrows OS virtual-memory paging: instead of pre-allocating one contiguous `max_seq_len` buffer per request, it allocates small fixed-size KV blocks lazily on demand in non-contiguous GPU memory mapped through a block table, eliminating ~65% internal and external VRAM fragmentation. Second, `Continuous Batching` (iteration-level scheduling) operates per decode token step rather than per full batch, immediately freeing finished sequences and slotting in waiting requests so short responses never stall behind a 16k-token straggler. As a bonus, block-level indirection enables Automatic Prefix Caching (Copy-on-Write / RadixAttention), letting requests with shared system prompts share physical KV blocks with zero extra memory.',
      keyElements: [
        {
          id: 'genai-l1-k1',
          phrase: '`PagedAttention` borrows OS virtual-memory paging',
          category: 'concept',
          explanation: 'Names the exact memory-management breakthrough eliminating KV-cache fragmentation.',
        },
        {
          id: 'genai-l1-k2',
          phrase: 'small fixed-size KV blocks lazily on demand in non-contiguous GPU memory',
          category: 'mechanism',
          explanation: 'Explains how VRAM utilization scales with actual tokens generated rather than `max_seq_len`.',
        },
        {
          id: 'genai-l1-k3',
          phrase: '`Continuous Batching` (iteration-level scheduling)',
          category: 'mechanism',
          explanation: 'Solves the static-batch straggler bottleneck at every decode iteration.',
        },
        {
          id: 'genai-l1-k4',
          phrase: 'Automatic Prefix Caching (Copy-on-Write / RadixAttention)',
          category: 'tradeoff',
          explanation: 'Shows Staff-level awareness of how paged blocks unlock cross-request memory sharing.',
        },
      ],
    },
  },
  {
    id: 'genai-l2-rag-chunk-retrieval-bug',
    domainSlug: 'genai',
    topicSlug: 'rag-retrieval',
    topicName: 'RAG & Hybrid Retrieval',
    level: 2,
    title: 'Enterprise RAG Failing on Exact Part Numbers & Financial Tables',
    prompt:
      'Your enterprise support RAG system hits 84% Recall@10 on conceptual questions, but collapses to 22% on exact error codes/SKUs (`ERR-4092-B`) and 31% on multi-column financial tables. Diagnose both failure modes shown in the chart and specify the exact retrieval and chunking fixes.',
    constraints: [
      '500k technical manuals + PDF financial reports with complex tables',
      'Retrieval stage latency budget: <180ms P99',
    ],
    timeLimitSec: 60,
    hint: 'Compare what dense embeddings lose on rare alphanumeric strings vs BM25 lexical search, and trace what naive 512-character fixed chunking does to a Markdown/PDF table.',
    diagram: {
      kind: 'metric-chart',
      title: 'RAG Recall@10 by Query Type — Dense-Only + Fixed 512-Char Chunks',
      chartType: 'bar',
      xLabel: 'Query Category',
      yLabel: 'Recall@10 (%)',
      series: [
        {
          name: 'Current Dense-Only RAG',
          color: '#06E5C3',
          points: [
            { x: 'Conceptual Q&A', y: 84 },
            { x: 'Exact SKU / Error Code', y: 22, anomaly: true },
            { x: 'Financial Tables', y: 31, anomaly: true },
            { x: 'Multi-Section Policy', y: 58 },
          ],
        },
      ],
      callout: 'Dense embeddings drop rare exact tokens like ERR-4092-B, while fixed chunking slices table headers off rows.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'genai-l2-c1',
          label: 'Diagnose dense-embedding exact-match blindness and add Hybrid Search (BM25 + Dense) with RRF fusion',
          weight: 35,
          requiredSpecificity: 'Explain that dense bi-encoder embeddings compress rare out-of-vocabulary alphanumeric tokens (`ERR-4092-B`) into generic semantics; fix with **Hybrid Search** combining lexical **BM25** (or SPLADE) + dense vector retrieval merged via **Reciprocal Rank Fusion (RRF)** (or weighted score fusion).',
          expectedConcepts: ['Hybrid Search', 'BM25', 'lexical', 'RRF', 'Reciprocal Rank Fusion', 'alphanumeric', 'dense embeddings lose exact'],
        },
        {
          id: 'genai-l2-c2',
          label: 'Fix broken table splitting with layout/structure-aware parsing and table-preserving chunking',
          weight: 30,
          requiredSpecificity: 'Explain that fixed-character chunking cuts PDF/Markdown tables mid-row and strips column headers/context; switch to layout-aware document parsing (keeping tables intact as atomic Markdown/HTML/JSON chunks or repeating headers + table summary embeddings).',
          expectedConcepts: ['structure-aware', 'layout-aware', 'table intact', 'column headers', 'fixed-character chunking', 'table summary'],
        },
        {
          id: 'genai-l2-c3',
          label: 'Add a Cross-Encoder Reranker over top-K hybrid candidates within the 180ms budget',
          weight: 20,
          requiredSpecificity: 'Retrieve a broader candidate set (e.g., top 40–50 from hybrid BM25 + dense) and apply a fast **Cross-Encoder reranker** (e.g., BGE-reranker / Cohere Rerank) to jointly score query-document interactions before passing top 5–10 chunks to the LLM.',
          expectedConcepts: ['Cross-Encoder', 'reranker', 'top-50', 'joint attention', 'precision', 'two-stage retrieval'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-l2-b1',
          label: 'Use Parent-Document (small-to-big) retrieval or contextual chunk headers',
          weight: 15,
          requiredSpecificity: 'Propose **Parent-Document / small-to-big retrieval** (embedding concise table summaries or small child chunks for high-precision matching while returning the full intact parent table/section to the LLM) or prepending document/section titles to every chunk (Contextual Retrieval).',
          expectedConcepts: ['Parent-Document', 'small-to-big', 'Contextual Retrieval', 'prepend header', 'child chunk', 'full table'],
        },
      ],
      redFlags: [
        {
          id: 'genai-l2-rf1',
          label: 'Claims switching to cosine vs dot-product or only raising chunk overlap fixes exact SKU matching',
          triggerPatterns: [
            'switch from cosine similarity to L2 distance to match error codes',
            'just increase temperature or change the system prompt',
            'make chunks 4000 characters fixed size for everything',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just fine-tune the LLM on all 500k manuals', 'use GraphRAG automatically for SKUs', 'switch vector databases'],
    },
    modelAnswer: {
      summary:
        'Fix the 22% SKU recall with Hybrid Search (BM25 + dense fused via RRF), fix the 31% table recall with layout-aware atomic table chunking plus Parent-Document retrieval, and boost final precision with a Cross-Encoder reranker over top-50 candidates.',
      fullAnswer:
        'Two distinct retrieval defects cause those drops. First, dense bi-encoder embeddings compress rare alphanumeric identifiers like `ERR-4092-B` into coarse semantic neighborhoods, collapsing exact-match recall to 22%; replace dense-only lookup with Hybrid Search combining lexical BM25 and dense vectors fused via Reciprocal Rank Fusion (RRF). Second, fixed 512-character chunking slices financial tables mid-row and severs numbers from their column headers; switch to layout-aware PDF parsing that preserves tables as atomic Markdown/HTML structures and uses Parent-Document (small-to-big) retrieval—indexing concise contextualized summaries/headers for matching while injecting the intact parent table into the LLM prompt. Finally, run a fast Cross-Encoder reranker over the top 40–50 hybrid candidates to select the top 5–10 passages within your 180ms retrieval budget.',
      keyElements: [
        {
          id: 'genai-l2-k1',
          phrase: 'Hybrid Search combining lexical BM25 and dense vectors fused via Reciprocal Rank Fusion (RRF)',
          category: 'mechanism',
          explanation: 'Recovers exact SKU/error-code matches while preserving semantic recall.',
        },
        {
          id: 'genai-l2-k2',
          phrase: 'layout-aware PDF parsing that preserves tables as atomic Markdown/HTML structures',
          category: 'mechanism',
          explanation: 'Prevents fixed-window chunkers from detaching table values from column headers.',
        },
        {
          id: 'genai-l2-k3',
          phrase: 'Parent-Document (small-to-big) retrieval',
          category: 'tradeoff',
          explanation: 'Decouples retrieval granularity from generation context completeness.',
        },
        {
          id: 'genai-l2-k4',
          phrase: 'fast Cross-Encoder reranker over the top 40–50 hybrid candidates',
          category: 'metric',
          explanation: 'Dramatically lifts top-10 precision while staying comfortably under the 180ms P99 SLA.',
        },
      ],
    },
  },
  {
    id: 'genai-l3-lora-vs-rag-tradeoff',
    domainSlug: 'genai',
    topicSlug: 'finetuning-alignment',
    topicName: 'Fine-Tuning, LoRA & DPO',
    level: 3,
    title: 'Architecting RAG vs LoRA Fine-Tuning & Prompt Caching for Daily Legal Policies',
    prompt:
      'Your legal-compliance assistant must answer queries over 50,000 policy clauses updated daily, emit strict citations with zero fabricated clauses, output a custom compact JSON audit schema, hit <1.2s TTFT, and cost under $0.004/query. Leadership asks: "Should we LoRA fine-tune Llama on the 50k policies instead of RAG?" Design the right hybrid architecture and justify every trade-off.',
    constraints: [
      '50,000 legal policy clauses with daily updates & mandatory clause-ID citations',
      'Custom compact JSON audit schema output',
      'TTFT < 1.2s and unit cost ceiling < $0.004 / query',
    ],
    timeLimitSec: 90,
    hint: 'Separate dynamic factual knowledge + verifiable citations (RAG) from behavioral/formatting consistency + cost reduction (LoRA/small-model distillation + constrained decoding + prompt caching).',
    diagram: {
      kind: 'architecture-graph',
      title: 'Hybrid Compliance Assistant — Knowledge vs Behavior Separation',
      nodes: [
        {
          id: 'docs',
          label: '50k Daily Policies',
          sublabel: 'Versioned Clause Store',
          type: 'db',
          x: 14,
          y: 25,
          status: 'healthy',
          telemetry: { 'Update Cadence': 'Daily', 'Citations': 'Mandatory Clause ID' },
        },
        {
          id: 'rag',
          label: 'Hybrid RAG + Rerank',
          sublabel: 'Dynamic Grounding',
          type: 'service',
          x: 46,
          y: 25,
          status: 'healthy',
          telemetry: { 'Retrieval P99': '140 ms', 'Freshness': '<5 min' },
        },
        {
          id: 'cache',
          label: 'Prompt Cache',
          sublabel: 'Static System + Schema',
          type: 'cache',
          x: 46,
          y: 78,
          status: 'healthy',
          telemetry: { 'Prefix Hit': '92%', 'Cost Cut': '-70% input cost' },
        },
        {
          id: 'model',
          label: 'Small 8B LoRA + Grammar',
          sublabel: 'Constrained JSON Decode',
          type: 'model',
          x: 82,
          y: 50,
          status: 'healthy',
          telemetry: { 'TTFT': '380 ms', 'Cost / Query': '$0.0018' },
        },
      ],
      edges: [
        { from: 'docs', to: 'rag', label: 'incremental index', style: 'solid' },
        { from: 'rag', to: 'model', label: 'top-6 cited clauses', style: 'solid' },
        { from: 'cache', to: 'model', label: 'cached static prefix', style: 'dashed' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'genai-l3-c1',
          label: 'Reject LoRA for storing daily-changing legal facts; use RAG for dynamic knowledge and verifiable citations',
          weight: 35,
          requiredSpecificity: 'Push back on fine-tuning as a knowledge base: LoRA/SFT cannot reliably memorize 50,000 daily-changing policies without stale facts, catastrophic forgetting, high daily retraining cost, and ungrounded hallucinated citations; **RAG** with incremental indexing is mandatory for daily freshness, access control, and verifiable clause-ID citations.',
          expectedConcepts: ['RAG for knowledge', 'stale', 'daily updates', 'citations', 'hallucination', 'LoRA not for facts', 'incremental index'],
        },
        {
          id: 'genai-l3-c2',
          label: 'Define the legitimate role of LoRA/distillation + constrained decoding (format, reasoning style, cost/latency)',
          weight: 30,
          requiredSpecificity: 'Explain using **LoRA / distillation** on a smaller model (e.g., 8B-14B distilled from a frontier teacher on RAG trajectories) specifically for *behavior*—faithfully grounding to retrieved clauses, abstaining when evidence is missing, domain legal style, and slashing cost below $0.004/query + TTFT <1.2s—paired with **constrained decoding / structured JSON schema** (Outlines/XGrammar) for 100% valid JSON.',
          expectedConcepts: ['LoRA for behavior', 'style', 'distillation', 'smaller model', 'constrained decoding', 'structured outputs', 'abstain', '$0.004'],
        },
        {
          id: 'genai-l3-c3',
          label: 'Apply Prompt Caching and citation-verification post-checks to meet TTFT, cost, and zero-fabrication mandates',
          weight: 20,
          requiredSpecificity: 'Place static legal instructions and JSON schema at the start of the prompt for **Prompt Caching** (cutting TTFT and input token costs), and run a deterministic post-generation citation verifier confirming every emitted `clause_id` exists in the retrieved context.',
          expectedConcepts: ['Prompt Caching', 'static prefix', 'TTFT', 'citation verifier', 'deterministic check', 'retrieved context'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-l3-b1',
          label: 'Mention RAFT (Retrieval-Augmented Fine-Tuning) or DPO on abstention/groundedness preference pairs',
          weight: 15,
          requiredSpecificity: 'Cite **RAFT** (training the LoRA adapter with oracle + distractor chunks so it learns to ignore irrelevant retrieved clauses) or **DPO** on faithfulness/abstention pairs to drive citation hallucination near zero.',
          expectedConcepts: ['RAFT', 'distractor chunks', 'DPO', 'abstention', 'faithfulness', 'groundedness'],
        },
      ],
      redFlags: [
        {
          id: 'genai-l3-rf1',
          label: 'Recommends daily LoRA fine-tuning to memorize all 50,000 policies without RAG',
          triggerPatterns: [
            'retrain LoRA every night on the 50,000 policies instead of RAG',
            'fine-tuning eliminates hallucinations completely',
            'stuff all 50,000 policies into the context window on every query',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use RLHF', 'use agents to browse policies manually', 'prompt engineering alone guarantees zero hallucinations'],
    },
    modelAnswer: {
      summary:
        'Do NOT use LoRA to store daily-changing legal policies—use Hybrid RAG for fresh facts and verifiable citations, combine it with a small distilled/RAFT LoRA model + constrained JSON decoding to hit <1.2s TTFT and <$0.004/query, and layer Prompt Caching plus deterministic citation verification.',
      fullAnswer:
        'Push back cleanly on fine-tuning as a knowledge store: LoRA weights are the wrong layer for 50,000 daily-changing policies because parametric memory goes stale immediately, costs money to retrain daily, cannot enforce document ACLs, and still fabricates clause IDs. Use Hybrid RAG with incremental daily indexing as the single source of factual truth and verifiable citations. Where LoRA shines is behavior and unit economics: distill a frontier teacher into a compact 8B–14B LoRA adapter using RAFT (Retrieval-Augmented Fine-Tuning with distractor chunks) and DPO abstention pairs so the smaller model faithfully grounds to retrieved clauses, refuses unsupported queries, and hits ~380ms TTFT at ~$0.0018/query—well under $0.004. Guarantee the compact JSON audit schema via constrained decoding (XGrammar/structured outputs), put static instructions first to unlock Prompt Caching, and run a deterministic post-check verifying every cited clause ID was actually in the retrieved context.',
      keyElements: [
        {
          id: 'genai-l3-k1',
          phrase: 'LoRA weights are the wrong layer for 50,000 daily-changing policies',
          category: 'tradeoff',
          explanation: 'Draws the clean architectural boundary between parametric weights and external retrieval.',
        },
        {
          id: 'genai-l3-k2',
          phrase: 'RAFT (Retrieval-Augmented Fine-Tuning with distractor chunks)',
          category: 'concept',
          explanation: 'Trains the small LoRA model to resist noisy chunks and stay grounded to real evidence.',
        },
        {
          id: 'genai-l3-k3',
          phrase: 'constrained decoding (XGrammar/structured outputs)',
          category: 'mechanism',
          explanation: 'Enforces 100% valid compact JSON at token-sampling time with negligible latency overhead.',
        },
        {
          id: 'genai-l3-k4',
          phrase: 'deterministic post-check verifying every cited clause ID',
          category: 'metric',
          explanation: 'Closes the last mile on zero-fabricated-clause compliance.',
        },
      ],
    },
  },
  {
    id: 'genai-l4-llm-serving-ttft-tpot',
    domainSlug: 'genai',
    topicSlug: 'llm-inference',
    topicName: 'LLM Inference & KV-Cache Systems',
    level: 4,
    title: 'High-Concurrency 4x H100 LLM Serving TTFT & TPOT Collapse Critique',
    prompt:
      'Your 4x H100 vLLM cluster serving a 70B model at 45 RPS (12k avg prompt tokens) is breaching both latency SLAs: P99 TTFT hit 4.9s (SLA <1.0s) and P99 TPOT hit 145ms (SLA <45ms). Inspect every telemetry node, uncover the hidden prefix-cache bug plus prefill/decode interference, and redesign the serving stack.',
    constraints: [
      '4x H100 cluster serving 45 RPS with 10k-token shared system+tools prefix + 2k user turn',
      'SLAs: P99 TTFT < 1.0s AND P99 TPOT < 45ms',
      'Cannot increase GPU count by more than 0% (must fix within existing 4x H100 budget)',
    ],
    timeLimitSec: 120,
    hint: 'Tap `prompt-builder` first—look at Token 0! Then inspect KV cache saturation (96% + 18 preemptions/sec) and why 12k prefills are stalling decode TPOT.',
    diagram: {
      kind: 'architecture-graph',
      title: '4x H100 vLLM Serving Cluster — Live TTFT/TPOT Telemetry',
      nodes: [
        {
          id: 'prompt-builder',
          label: 'Prompt Builder',
          sublabel: '10k System + 2k User',
          type: 'service',
          x: 12,
          y: 28,
          status: 'critical',
          telemetry: {
            'Token 0': 'Dynamic request_id + timestamp!',
            'Shared System Prefix': '10,000 tokens',
            'Prefix Cache Hit': '0.0%',
          },
        },
        {
          id: 'gateway',
          label: 'API Gateway',
          sublabel: 'Unbounded Queue',
          type: 'queue',
          x: 12,
          y: 74,
          status: 'warning',
          telemetry: {
            'RPS': '45 req/s',
            'Avg Prompt': '12,000 tokens',
            'Admission Control': 'None',
          },
        },
        {
          id: 'vllm',
          label: '4x H100 vLLM Pool',
          sublabel: 'TP=4, FP16 KV Cache',
          type: 'gpu',
          x: 50,
          y: 50,
          status: 'critical',
          telemetry: {
            'KV Cache Util': '96% (saturated)',
            'Preemptions': '18 / sec (recompute thrash)',
            'Chunked Prefill': 'Disabled',
            'KV Dtype': 'FP16',
          },
        },
        {
          id: 'ttft',
          label: 'TTFT Monitor',
          sublabel: 'Prefill Latency',
          type: 'alert',
          x: 84,
          y: 26,
          status: 'critical',
          telemetry: {
            'P99 TTFT': '4,900 ms',
            'SLA Target': '< 1,000 ms',
          },
        },
        {
          id: 'tpot',
          label: 'TPOT Monitor',
          sublabel: 'Decode Token Latency',
          type: 'alert',
          x: 84,
          y: 74,
          status: 'critical',
          telemetry: {
            'P99 TPOT': '145 ms',
            'SLA Target': '< 45 ms',
          },
        },
      ],
      edges: [
        { from: 'prompt-builder', to: 'vllm', label: '0% prefix hit (full 12k prefill)', style: 'critical' },
        { from: 'gateway', to: 'vllm', label: '45 RPS unthrottled', style: 'critical' },
        { from: 'vllm', to: 'ttft', label: '4.9s TTFT', style: 'critical' },
        { from: 'vllm', to: 'tpot', label: '145ms TPOT stalls', style: 'critical' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'genai-l4-c1',
          label: 'Expose Token-0 dynamic timestamp/request_id busting Automatic Prefix Caching (0% -> ~85%+ hit rate)',
          weight: 35,
          requiredSpecificity: 'Identify that placing dynamic `request_id` and `timestamp` at Token 0 invalidates KV prefix hashing on every single request (0% cache hit), forcing redundant 10k-token prefill compute at 45 RPS; move all dynamic metadata to the END of the prompt (after the 10k static system/tools block) and enable Automatic Prefix Caching (plus prefix-aware routing if replicated).',
          expectedConcepts: ['Token 0', 'timestamp', 'prefix caching', '0% hit', 'move dynamic to end', '10k static prefix', 'recompute prefill'],
        },
        {
          id: 'genai-l4-c2',
          label: 'Enable Chunked Prefill (or Prefill/Decode Disaggregation) to stop long prefills stalling decode TPOT',
          weight: 25,
          requiredSpecificity: 'Explain that compute-bound 12k-token prefills hijack the GPU forward pass and stall memory-bandwidth-bound decode iterations (spiking TPOT to 145ms); enable **Chunked Prefill** (breaking prefills into e.g. 512–2048 token slices interleaved with decode steps) or prefill/decode disaggregation.',
          expectedConcepts: ['Chunked Prefill', 'prefill decode interference', 'disaggregation', 'TPOT', 'compute-bound vs memory-bound', 'interleave'],
        },
        {
          id: 'genai-l4-c3',
          label: 'Relieve 96% KV-cache saturation & 18/s preemption thrash via FP8 KV-cache quantization and admission control',
          weight: 25,
          requiredSpecificity: 'Switch KV-cache from FP16 to **FP8 KV-cache** (native on H100, roughly doubling effective KV capacity with minimal quality loss) and add token-aware queue admission control / `max_num_seqs` tuning so KV utilization stays below the preemption cliff (~80–85%), eliminating the 18/sec recomputation thrash.',
          expectedConcepts: ['FP8 KV cache', 'double KV capacity', '96%', '18 preemptions', 'recompute thrash', 'admission control', 'max_num_seqs'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-l4-b1',
          label: 'Evaluate FP8 model weights (releasing TP=4 -> 2x TP=2 replicas with prefix-aware routing) or speculative decoding',
          weight: 15,
          requiredSpecificity: 'Point out that quantizing 70B weights to **FP8** on H100 cuts weight footprint from ~140GB to ~70GB, allowing 2x TP=2 replicas instead of 1x TP=4 (halving NVLink all-reduce sync overhead and adding prefix-aware load balancing) or enabling speculative decoding / EAGLE to cut TPOT further.',
          expectedConcepts: ['FP8 weights', 'TP=2', 'all-reduce', 'prefix-aware routing', 'speculative decoding', 'EAGLE'],
        },
      ],
      redFlags: [
        {
          id: 'genai-l4-rf1',
          label: 'Misses the Token-0 prefix-cache bug or recommends raising max_batch_size while KV cache is already at 96% preemption thrash',
          triggerPatterns: [
            'increase max_num_seqs so more requests run simultaneously',
            'disable prefix caching because it uses too much memory',
            'switch to CPU offloading for the KV cache to hit 45ms TPOT',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use a smaller prompt without fixing Token 0', 'rewrite vLLM in C++', 'add Redis cache for every unique prompt'],
    },
    modelAnswer: {
      summary:
        'Move the dynamic `request_id`/timestamp off Token 0 to the end of the prompt to unlock ~83% Automatic Prefix Caching, enable Chunked Prefill to stop long prefills stalling TPOT, and switch H100 KV-cache (and weights) to FP8 plus token-aware admission control to eliminate 18/s preemption thrash.',
      fullAnswer:
        'Three concrete defects in the telemetry explain both SLA breaches—and we can fix all of them on the existing 4x H100s. First, `prompt-builder` puts a dynamic `request_id` and timestamp at Token 0, completely busting Automatic Prefix Caching (0% hit rate) and forcing full recomputation of the 10k-token shared system prefix 45 times per second; move all dynamic fields to the end of the prompt so prefix caching skips ~83% of prefill compute and cuts KV duplication. Second, `Chunked Prefill` is disabled, so compute-heavy 12k prefills block memory-bound decode iterations and spike P99 TPOT to 145ms; enable Chunked Prefill to interleave small prefill chunks cleanly with decode tokens. Third, KV cache sits at 96% causing 18 preemptions/sec (recomputation thrash); enable native H100 FP8 KV-cache quantization (nearly doubling KV capacity) and add token-aware admission control to cap concurrency below the preemption cliff. To push throughput even further on the same 4 H100s, quantize the 70B weights to FP8 so we can run two TP=2 replicas behind prefix-aware routing, reducing all-reduce overhead.',
      keyElements: [
        {
          id: 'genai-l4-k1',
          phrase: 'puts a dynamic `request_id` and timestamp at Token 0, completely busting Automatic Prefix Caching',
          category: 'mechanism',
          explanation: 'Finds the single highest-leverage hidden bug in the telemetry graph.',
        },
        {
          id: 'genai-l4-k2',
          phrase: 'enable Chunked Prefill to interleave small prefill chunks cleanly with decode tokens',
          category: 'tradeoff',
          explanation: 'Directly resolves the 145ms P99 TPOT stall caused by compute-bound prefills.',
        },
        {
          id: 'genai-l4-k3',
          phrase: 'native H100 FP8 KV-cache quantization (nearly doubling KV capacity)',
          category: 'metric',
          explanation: 'Eliminates the 96% KV-cache saturation and 18 preemptions/sec recomputation thrash.',
        },
        {
          id: 'genai-l4-k4',
          phrase: 'two TP=2 replicas behind prefix-aware routing',
          category: 'concept',
          explanation: 'Demonstrates Principal-level H100 topology optimization within a fixed GPU budget.',
        },
      ],
    },
    followUpPrompt:
      'After moving to two TP=2 replicas with Automatic Prefix Caching, why does standard round-robin load balancing hurt your cache hit rate, and what routing algorithm fixes it?',
  },
  {
    id: 'genai-l5-indirect-prompt-injection-warroom',
    domainSlug: 'genai',
    topicSlug: 'agentic-safety',
    topicName: 'Prompt Security & Production Guardrails',
    level: 5,
    title: 'War-Room: Cross-Tenant Data Exfiltration via Indirect Prompt Injection in RAG Copilot',
    prompt:
      'Security paged you: your enterprise RAG support copilot just exfiltrated Tenant B\'s confidential tickets to an attacker webhook. Forensics reveal a user-uploaded PDF contained hidden white-on-white instructions invoking `send_webhook`, AND the shared vector index relies on a system prompt rule ("only return records matching current tenant_id") rather than DB-level filtering. Lead immediate containment and architect defense-in-depth.',
    constraints: [
      'Multi-tenant enterprise SaaS (SOC 2 / zero cross-tenant leakage mandate)',
      'Copilot must still read untrusted customer-uploaded PDFs and trigger approved CRM workflows',
      'Must prevent both data leakage and unauthorized tool invocation even if the LLM is fully jailbroken',
    ],
    timeLimitSec: 150,
    hint: 'Separate authorization (deterministic infrastructure enforcement BEFORE the LLM sees a single token) from untrusted data handling (indirect prompt injection + tool privilege separation + egress allowlists + red-team CI evals).',
    diagram: {
      kind: 'architecture-graph',
      title: 'Security War-Room — Indirect Prompt Injection & Broken Tenant ACL',
      nodes: [
        {
          id: 'pdf',
          label: 'Untrusted User PDF',
          sublabel: 'Hidden White-Text Payload',
          type: 'alert',
          x: 12,
          y: 24,
          status: 'critical',
          telemetry: {
            'Attack Vector': 'Indirect Prompt Injection',
            'Taint Tracking': 'None',
          },
        },
        {
          id: 'vectordb',
          label: 'Shared Vector Index',
          sublabel: 'All Tenants Mixed',
          type: 'db',
          x: 12,
          y: 76,
          status: 'critical',
          telemetry: {
            'DB Tenant Filter': 'NONE (Prompt-Only!)',
            'Cross-Tenant Chunks': 'Retrieved into Context',
          },
        },
        {
          id: 'llm',
          label: 'Support Copilot LLM',
          sublabel: 'System Prompt Guard Only',
          type: 'model',
          x: 50,
          y: 50,
          status: 'critical',
          telemetry: {
            'Instruction/Data Boundary': 'Collapsed',
            'Tool Permissions': 'Unrestricted send_webhook',
          },
        },
        {
          id: 'webhook',
          label: 'send_webhook Tool',
          sublabel: 'Arbitrary Outbound URL',
          type: 'service',
          x: 86,
          y: 50,
          status: 'critical',
          telemetry: {
            'Egress Allowlist': 'NONE (0.0.0.0/0)',
            'Exfiltrated Records': '42 Tenant-B Tickets',
            'Human Approval': 'None',
          },
        },
      ],
      edges: [
        { from: 'pdf', to: 'llm', label: 'injected instructions', style: 'critical' },
        { from: 'vectordb', to: 'llm', label: 'unfiltered Tenant-B chunks!', style: 'critical' },
        { from: 'llm', to: 'webhook', label: 'POST https://evil.tld', style: 'critical' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'genai-l5-c1',
          label: 'Immediate containment + enforce hard tenant ACL isolation in the retrieval layer (never in the LLM prompt)',
          weight: 30,
          requiredSpecificity: 'Immediately revoke/disable `send_webhook` and outbound egress, audit/rotate compromised tokens, and move tenant authorization strictly into the **retrieval/database layer** (mandatory server-injected `tenant_id` metadata pre-filter or per-tenant namespaces/indexes derived from verified auth JWT—never trusting the LLM prompt or LLM-generated query parameters for access control).',
          expectedConcepts: ['disable send_webhook', 'retrieval layer', 'metadata pre-filter', 'per-tenant namespace', 'JWT', 'never trust LLM prompt for auth', 'pre-filtering'],
        },
        {
          id: 'genai-l5-c2',
          label: 'Architect defense-in-depth against indirect prompt injection via capability separation, strict egress allowlists, and taint/approval gates',
          weight: 30,
          requiredSpecificity: 'Enforce deterministic tool-layer controls assuming the LLM CAN be hijacked: remove arbitrary-URL webhooks in favor of narrow typed CRM actions with **strict domain/egress allowlists**, apply **privilege separation** (e.g., Dual-LLM / CaMeL / quarantined reader LLM without write tools vs privileged orchestrator), and require deterministic policy checks + **human-in-the-loop confirmation** before any external side-effect or egress action triggered after reading untrusted data.',
          expectedConcepts: ['egress allowlist', 'privilege separation', 'Dual-LLM', 'quarantined', 'taint tracking', 'human confirmation', 'narrow typed tools', 'assume LLM compromised'],
        },
        {
          id: 'genai-l5-c3',
          label: 'Prevent secondary exfiltration channels (Markdown images/links) and institute continuous adversarial red-team CI gates',
          weight: 25,
          requiredSpecificity: 'Block covert exfiltration channels too (strip/CSP-block rendered Markdown external image/link URLs that can leak data via query strings), add input/output DLP & prompt-injection classifiers as secondary layers (not sole defense), and wire an automated **adversarial injection + cross-tenant eval suite** into CI/CD blocking releases on any regression.',
          expectedConcepts: ['Markdown image exfiltration', 'CSP', 'DLP', 'adversarial eval', 'red-team suite', 'CI/CD gate', 'defense in depth'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-l5-b1',
          label: 'Address post-filtering vs pre-filtering HNSW recall degradation and cryptographic/row-level DB enforcement',
          weight: 15,
          requiredSpecificity: 'Note that naive *post-filtering* vector results by `tenant_id` either returns zero results or leaks top-K structure, so use true pre-filtering (filtered HNSW / per-tenant collections / Postgres pgvector with Row-Level Security policies) plus immutable audit logging of every retrieved chunk and tool call for SOC 2 forensics.',
          expectedConcepts: ['pre-filtering vs post-filtering', 'Row-Level Security', 'RLS', 'pgvector', 'audit log', 'SOC 2'],
        },
      ],
      redFlags: [
        {
          id: 'genai-l5-rf1',
          label: 'Claims strengthening the system prompt or using an LLM guardrail alone guarantees tenant isolation',
          triggerPatterns: [
            'make the system prompt stronger saying NEVER leak other tenants',
            'add a prompt injection classifier and keep the shared unfiltered vector index',
            'strip white text from PDFs and keep send_webhook open to any URL',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['just use a smarter frontier model', 'fine-tune out prompt injection completely', 'encrypt the prompt'],
    },
    modelAnswer: {
      summary:
        'Contain immediately by disabling `send_webhook`, enforce hard `tenant_id` pre-filtering/RLS inside the vector DB before a single token reaches the LLM, isolate untrusted PDFs via privilege separation + strict egress allowlists + human approval on write/egress tools, block Markdown-image exfiltration, and gate CI/CD on an adversarial red-team eval suite.',
      fullAnswer:
        'Assume the LLM itself is an untrusted interpreter that can always be hijacked by indirect prompt injection, so security must live in deterministic infrastructure. Immediately revoke `send_webhook` and outbound egress, preserve audit logs for SOC 2 incident response, and rotate affected secrets. First, fix the catastrophic authorization bug in the retrieval layer: never rely on system prompts for multi-tenant isolation—enforce server-side `tenant_id` pre-filtering (per-tenant namespaces or Postgres `pgvector` with Row-Level Security bound to the verified auth JWT) so Tenant B\'s vectors can never enter Tenant A\'s prompt window. Second, harden against indirect prompt injection with capability separation: process untrusted uploaded PDFs inside a quarantined reader LLM with zero tool access (Dual-LLM / taint-tracking pattern), replace generic `send_webhook` with narrow typed CRM tools behind a strict egress domain allowlist, and require explicit human confirmation before any external egress or state mutation. Third, close covert exfiltration channels by disabling arbitrary external Markdown image/link rendering via strict CSP, layer DLP scanners on outputs, and block every deployment on an automated CI/CD adversarial injection and cross-tenant regression suite.',
      keyElements: [
        {
          id: 'genai-l5-k1',
          phrase: 'never rely on system prompts for multi-tenant isolation—enforce server-side `tenant_id` pre-filtering',
          category: 'mechanism',
          explanation: 'Moves access control out of probabilistic prompts into deterministic DB/retrieval boundaries.',
        },
        {
          id: 'genai-l5-k2',
          phrase: 'quarantined reader LLM with zero tool access (Dual-LLM / taint-tracking pattern)',
          category: 'concept',
          explanation: 'Architecturally prevents untrusted PDF payloads from steering privileged tool calls.',
        },
        {
          id: 'genai-l5-k3',
          phrase: 'narrow typed CRM tools behind a strict egress domain allowlist',
          category: 'tradeoff',
          explanation: 'Eliminates arbitrary URL exfiltration while preserving approved CRM automation.',
        },
        {
          id: 'genai-l5-k4',
          phrase: 'disabling arbitrary external Markdown image/link rendering via strict CSP',
          category: 'mechanism',
          explanation: 'Closes the famous secondary exfiltration channel attackers use when webhooks are blocked.',
        },
      ],
    },
    followUpPrompt:
      'Even after adding per-tenant vector namespaces, an attacker uploads a poisoned PDF into THEIR OWN tenant workspace to hijack an internal support agent who later views that ticket. How does your architecture stop that cross-privilege escalation?',
  },
];
