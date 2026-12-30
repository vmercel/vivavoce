import type { ServerQuestion } from '@vivavo/shared';

export const GENAI_EXTENDED_QUESTIONS: ServerQuestion[] = [
  {
    id: 'genai-l1-rrf-fusion-formula',
    domainSlug: 'genai',
    topicSlug: 'rag-retrieval',
    topicName: 'RAG & Hybrid Retrieval',
    level: 1,
    title: 'Merging BM25 & Dense Vector Rankings Safely via Reciprocal Rank Fusion',
    prompt:
      'Adding raw BM25 scores (range 0–42) directly to cosine similarity (range 0.2–0.9) caused BM25 to completely drown out semantic matches in your hybrid RAG pipeline. Speak the exact expression for the blank line to implement Reciprocal Rank Fusion (RRF) and explain why it beats raw score addition.',
    constraints: [
      'Must remain scale-invariant across unbounded BM25 and bounded cosine scores',
      'Rank indexing starts at 1 (`enumerate(ranking, start=1)`)',
    ],
    timeLimitSec: 45,
    hint: 'Recall the classic Cormack et al. Reciprocal Rank Fusion term combining constant `k = 60` and 1-based `rank`.',
    diagram: {
      kind: 'code-cloze',
      title: 'retrieval/hybrid_rrf.py — Scale-Invariant Rank Fusion',
      language: 'python',
      lines: [
        { lineNo: 1, code: '# BUGGY: combined[doc] = bm25_score + cosine_score  # BM25 (0..42) drowns cosine!', highlight: 'bug' },
        { lineNo: 2, code: 'def rrf_merge(bm25_ids: list[str], dense_ids: list[str], k: int = 60) -> list[str]:', highlight: 'focus' },
        { lineNo: 3, code: '    scores: dict[str, float] = {}', highlight: 'normal' },
        { lineNo: 4, code: '    for ranking in (bm25_ids, dense_ids):', highlight: 'normal' },
        { lineNo: 5, code: '        for rank, doc_id in enumerate(ranking, start=1):', highlight: 'normal' },
        { lineNo: 6, code: '            scores[doc_id] = scores.get(doc_id, 0.0) + ___1___', highlight: 'blank' },
      ],
      blanks: [
        { id: 'blank-1', placeholder: '___1___', label: 'Reciprocal Rank Fusion contribution' },
      ],
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'genai-ext-l1-c1',
          label: 'Specify the exact RRF formula `1.0 / (k + rank)`',
          weight: 45,
          requiredSpecificity: 'Fill blank 1 with `1.0 / (k + rank)` (with default smoothing constant `k = 60` and 1-based `rank`).',
          expectedConcepts: ['1 / (k + rank)', '1.0 / (k + rank)', 'k = 60', 'reciprocal rank'],
        },
        {
          id: 'genai-ext-l1-c2',
          label: 'Explain why rank-based fusion solves incompatible score scales and rewards consensus across retrievers',
          weight: 40,
          requiredSpecificity: 'Explain that BM25 scores are unbounded and query-dependent while cosine similarity is bounded in `[-1, 1]`; RRF ignores raw score magnitudes, dampens outliers via `+ k`, and boosts documents appearing near the top of BOTH lexical and semantic lists.',
          expectedConcepts: ['scale-invariant', 'unbounded BM25', 'rank-based', 'consensus', 'dampens outliers', 'cosine'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-ext-l1-b1',
          label: 'Discuss weighted RRF (`w_i / (k + rank)`), cross-encoder reranking after RRF, or RRF losing score-margin confidence',
          weight: 15,
          requiredSpecificity: 'Note that RRF discards score-gap margins (e.g., an exact SKU match far ahead of #2), which is why production RAG often follows RRF with a cross-encoder reranker on top-20–50 or tunes retriever weights `w_bm25` / `w_dense`.',
          expectedConcepts: ['cross-encoder reranker', 'score margin', 'weighted RRF', 'top-20', 'SKU'],
        },
      ],
      redFlags: [
        {
          id: 'genai-ext-l1-rf1',
          label: 'Writes `rank / k` (inverted!) or claims min-max normalizing raw scores across 1 query is identical to RRF',
          triggerPatterns: [
            'use rank divided by k',
            'multiply bm25_score by cosine_score directly',
            'just add 60 to the cosine similarity',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['just use a bigger embedding model', 'drop BM25 completely', 'let the LLM read all documents'],
    },
    modelAnswer: {
      summary:
        'Fill the blank with `1.0 / (k + rank)`; RRF eliminates incompatible BM25 vs cosine score scales and boosts documents ranked highly by both lexical and dense retrievers.',
      fullAnswer:
        'Fill blank 1 with `1.0 / (k + rank)`. Raw addition fails because BM25 scores are unbounded and vary wildly by query length while cosine similarity sits in `[-1, 1]`. Reciprocal Rank Fusion is completely scale-invariant: converting each retriever\'s output into reciprocal ranks with smoothing constant `k = 60` prevents any single noisy #1 outlier from dominating and strongly rewards consensus documents appearing high in both BM25 and dense lists. Because pure RRF discards raw score margins (such as a clear exact-SKU winner), production pipelines commonly support weighted RRF (`w / (k + rank)`) and feed the fused top-20 to a cross-encoder reranker.',
      keyElements: [
        {
          id: 'genai-ext-l1-k1',
          phrase: '`1.0 / (k + rank)`',
          category: 'mechanism',
          explanation: 'Exact scale-invariant Reciprocal Rank Fusion contribution term.',
        },
        {
          id: 'genai-ext-l1-k2',
          phrase: 'completely scale-invariant',
          category: 'concept',
          explanation: 'Explains why RRF avoids brittle per-query min-max normalization bugs.',
        },
        {
          id: 'genai-ext-l1-k3',
          phrase: 'rewards consensus documents',
          category: 'mechanism',
          explanation: 'Captures how RRF surfaces documents relevant both lexically and semantically.',
        },
        {
          id: 'genai-ext-l1-k4',
          phrase: 'feed the fused top-20 to a cross-encoder reranker',
          category: 'tradeoff',
          explanation: 'Recovers fine-grained relevance margins lost by rank-only fusion.',
        },
      ],
    },
  },
  {
    id: 'genai-l2-vllm-kv-preemption-log',
    domainSlug: 'genai',
    topicSlug: 'llm-inference',
    topicName: 'LLM Inference & KV-Cache Systems',
    level: 2,
    title: 'Diagnosing vLLM KV-Cache Thrashing & `RECOMPUTE` Preemption Storms',
    prompt:
      'Your vLLM Llama-70B cluster serving a coding copilot suddenly stalls with P99 TPOT jumping from 32ms to 210ms and GPU throughput collapsing under moderate traffic. Inspect this live vLLM engine log, diagnose why KV-cache preemption is thrashing the GPUs, and prescribe the exact serving configuration fixes.',
    constraints: [
      '4x H100 80GB TP=4; 90% of requests share a 6,000-token repo system prompt and finish under 12k tokens',
      'Must eliminate `RECOMPUTE` preemptions without dropping request throughput',
    ],
    timeLimitSec: 60,
    hint: 'Check `GPU KV cache usage: 99.8%`, `Prefix cache hit rate: 0.0% (disabled)`, `max_model_len=131072`, `max_num_seqs=256`, and `kv_cache_dtype=fp16`.',
    diagram: {
      kind: 'terminal-log',
      title: 'vLLM 0.6 — Production Engine Preemption & KV-Cache Telemetry',
      command: 'kubectl logs vllm-llama70b-0 --tail=6',
      environment: 'prod-gpu-us-east-1 (4x H100 TP=4)',
      lines: [
        { ts: '14:02:11', level: 'metric', text: 'Running: 68 reqs | Waiting: 142 reqs | Prompt: 890 tok/s | Gen: 240 tok/s (down 65%)' },
        { ts: '14:02:11', level: 'error', text: 'GPU KV cache usage: 99.8% | Prefix cache hit rate: 0.0% (enable_prefix_caching=False)' },
        { ts: '14:02:12', level: 'error', text: 'WARNING scheduler: Sequence group req_8821 preempted by PreemptionMode.RECOMPUTE (24x in 10s)' },
        { ts: '14:02:12', level: 'warn', text: 'WARNING scheduler: Re-prefilling 9,400 tokens for evicted sequence req_8821' },
        { ts: '14:02:13', level: 'highlight', text: 'Args: --max-model-len 131072 --max-num-seqs 256 --gpu-memory-utilization 0.85 --kv-cache-dtype fp16' },
      ],
      callout: 'Unshared 6k-tok prefixes + over-admitted `Running: 68` pinned KV-cache at 99.8%, triggering 24 RECOMPUTE evictions every 10s.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'genai-ext-l2-c1',
          label: 'Diagnose KV-cache saturation (99.8%) causing continuous `RECOMPUTE` eviction-and-reprefill thrash',
          weight: 35,
          requiredSpecificity: 'Explain that admitting too many concurrent sequences without prefix sharing saturates PagedAttention KV blocks at 99.8%, forcing vLLM to evict in-flight sequences and re-prefill their entire 9k+ token history (`PreemptionMode.RECOMPUTE`), burning compute and stalling decode TPOT for everyone.',
          expectedConcepts: ['99.8%', 'RECOMPUTE', 'evict', 're-prefill', 'KV-cache', 'thrashing', 'TPOT'],
        },
        {
          id: 'genai-ext-l2-c2',
          label: 'Enable Automatic Prefix Caching (`--enable-prefix-caching`) for the shared 6k-token repo prompt',
          weight: 30,
          requiredSpecificity: 'Enable `--enable-prefix-caching` so the 6,000-token system/repo prompt shared across 90% of requests is stored once in shared KV blocks instead of duplicated 68× in VRAM (immediately freeing huge KV capacity and slashing prefill compute).',
          expectedConcepts: ['enable-prefix-caching', 'prefix caching', 'shared KV blocks', '6,000-token', 'duplicated'],
        },
        {
          id: 'genai-ext-l2-c3',
          label: 'Right-size `max_num_seqs` / `max_model_len`, raise `gpu_memory_utilization`, and enable FP8 KV-cache / chunked prefill',
          weight: 20,
          requiredSpecificity: 'Cap `--max-model-len` closer to the actual workload (e.g., 16k–32k instead of 131k), lower `--max-num-seqs` to match safe KV headroom, increase `--gpu-memory-utilization` (e.g., 0.90–0.92), and use `--kv-cache-dtype fp8` (on H100) to double KV-cache block capacity + `--enable-chunked-prefill`.',
          expectedConcepts: ['max-model-len', 'max-num-seqs', 'gpu-memory-utilization', 'fp8', 'chunked prefill', 'double KV capacity'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-ext-l2-b1',
          label: 'Note prefix-aware load balancing (sticky/consistent hashing on repo prefix) across replicas',
          weight: 15,
          requiredSpecificity: 'Point out that in a multi-replica cluster, random round-robin load balancing destroys prefix cache hit rates—route requests with prefix-aware / consistent-hash routing by `repo_id` so the same replica reuses hot KV blocks.',
          expectedConcepts: ['prefix-aware routing', 'consistent hashing', 'repo_id', 'round-robin', 'cache hit rate'],
        },
      ],
      redFlags: [
        {
          id: 'genai-ext-l2-rf1',
          label: 'Increases `--max-num-seqs` to 512 to drain the waiting queue or disables PagedAttention',
          triggerPatterns: [
            'increase max_num_seqs to 512 so fewer requests wait',
            'increase max_model_len to 256k to get more KV cache',
            'just set temperature to 0 to save KV memory',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['switch to RAG', 'fine-tune a LoRA to fix KV cache', 'add Redis caching for tokens'],
    },
    modelAnswer: {
      summary:
        'KV-cache hit 99.8% because 68 concurrent sequences duplicated a 6k-token prefix without prefix caching, causing `RECOMPUTE` eviction thrash; enable `--enable-prefix-caching`, FP8 KV-cache on H100, tighter `max_model_len`/`max_num_seqs`, and prefix-aware routing.',
      fullAnswer:
        'At 99.8% KV-cache utilization, vLLM cannot allocate new decode blocks for the 68 running sequences, so it continuously evicts in-flight requests under `PreemptionMode.RECOMPUTE` and re-prefills 9,400+ tokens—burning H100 compute and collapsing TPOT to 210ms. First, turn on `--enable-prefix-caching` so the 6,000-token shared repository prompt is stored once in shared PagedAttention blocks rather than duplicated across all 68 sequences, paired with prefix-aware consistent-hash routing by `repo_id` across replicas. Second, switch `--kv-cache-dtype fp8` on H100 to double KV-cache capacity with minimal accuracy impact and raise `--gpu-memory-utilization` from 0.85 to ~0.92. Third, tighten `--max-model-len` from 131k to ~16k–32k, cap `--max-num-seqs` to maintain KV headroom (zero preemptions), and enable `--enable-chunked-prefill` so incoming prefills never stall active decode batches.',
      keyElements: [
        {
          id: 'genai-ext-l2-k1',
          phrase: '`PreemptionMode.RECOMPUTE` and re-prefills 9,400+ tokens',
          category: 'mechanism',
          explanation: 'Pinpoints the exact thrashing loop destroying both throughput and TPOT.',
        },
        {
          id: 'genai-ext-l2-k2',
          phrase: '`--enable-prefix-caching`',
          category: 'mechanism',
          explanation: 'Eliminates 68× duplication of the shared 6k-token repo prompt in VRAM.',
        },
        {
          id: 'genai-ext-l2-k3',
          phrase: '`--kv-cache-dtype fp8` on H100 to double KV-cache capacity',
          category: 'metric',
          explanation: 'Directly leverages H100 FP8 hardware support to relieve memory-bandwidth and capacity pressure.',
        },
        {
          id: 'genai-ext-l2-k4',
          phrase: 'prefix-aware consistent-hash routing by `repo_id`',
          category: 'tradeoff',
          explanation: 'Prevents multi-replica round-robin routing from thrashing prefix cache hit rates.',
        },
      ],
    },
  },
  {
    id: 'genai-l3-rag-waterfall-latency-budget',
    domainSlug: 'genai',
    topicSlug: 'rag-retrieval',
    topicName: 'RAG & Hybrid Retrieval',
    level: 3,
    title: 'Cutting Production RAG TTFT from 2,505ms to Under 850ms Without Losing Recall',
    prompt:
      'Your interactive customer-support RAG copilot violates its 900ms Time-to-First-Token (TTFT) SLA, hitting 2,505ms P95. Inspect the distributed trace waterfall across query rewrite, hybrid search, reranking, and LLM prefill, and redesign the pipeline to hit <850ms P95 TTFT while preserving Recall@5.',
    constraints: [
      'Interactive chat SLA: P95 TTFT < 850ms',
      'Corpus has 400k docs; must keep hybrid BM25 + dense retrieval and cross-encoder reranking',
      'Cannot drop Recall@5 by more than 1%',
    ],
    timeLimitSec: 90,
    hint: 'Add up the three biggest spans: serial GPT-4o query rewrite (420ms), reranking 100 full 1k-token chunks (780ms), and uncached 14,200-token LLM prefill (1,130ms).',
    diagram: {
      kind: 'trace-capture',
      title: 'Datadog RAG Waterfall — 2,505ms TTFT Breakdown',
      serviceName: 'support-rag-api',
      totalDurationMs: 2505,
      traceId: 'tr_4b8e11a9',
      spans: [
        {
          id: 'root',
          label: 'POST /chat/rag (TTFT = 2,505ms)',
          service: 'rag-gateway',
          startMs: 0,
          durationMs: 2505,
          depth: 0,
          status: 'error',
          detail: '2.8x over 900ms interactive TTFT SLA',
        },
        {
          id: 'rewrite',
          label: 'llm.query_rewrite (Frontier 70B)',
          service: 'query-rewriter',
          startMs: 10,
          durationMs: 420,
          depth: 1,
          status: 'warning',
          detail: 'Runs serially even on standalone single-turn queries',
        },
        {
          id: 'embed-search',
          label: 'embed_query (65ms) -> BM25 + Qdrant (90ms)',
          service: 'hybrid-search',
          startMs: 432,
          durationMs: 155,
          depth: 1,
          status: 'ok',
          detail: 'Returns top-100 fused chunks',
        },
        {
          id: 'rerank',
          label: 'cross_encoder.rerank(top_k=100, 1k-tok chunks)',
          service: 'reranker-l4',
          startMs: 590,
          durationMs: 780,
          depth: 1,
          status: 'error',
          detail: 'Scores 100 oversized chunks before picking top 12',
        },
        {
          id: 'prefill',
          label: 'vllm.prefill (14,200 prompt tokens, uncached)',
          service: 'vllm-70b',
          startMs: 1375,
          durationMs: 1125,
          depth: 1,
          status: 'blocked',
          detail: 'Stuffing 12×1k chunks + 2k system prompt every turn',
        },
      ],
      callout: 'Query rewrite (420ms) + top-100 rerank (780ms) + 14.2k-tok prefill (1,125ms) consume 93% of TTFT.',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 75,
      mustHaveClaims: [
        {
          id: 'genai-ext-l3-c1',
          label: 'Cut reranker latency ~5x by tightening candidate pool (top 20–30 vs 100) and chunk size (~300–512 tok) + FP16 batching',
          weight: 30,
          requiredSpecificity: 'Shrink cross-encoder input from 100 × 1k-token chunks to top 20–30 compact chunks (~300–512 tokens) batched in FP16/ONNX/TensorRT (dropping rerank from 780ms to ~90–140ms while preserving Recall@5).',
          expectedConcepts: ['top 20', 'top 30', '300-512 tokens', 'FP16', 'cross-encoder', '100ms', 'rerank'],
        },
        {
          id: 'genai-ext-l3-c2',
          label: 'Slash LLM prefill TTFT from 1,125ms to <250ms by passing only top 5–6 compact chunks (~3k tokens) + prefix caching',
          weight: 30,
          requiredSpecificity: 'Stop stuffing 14,200 tokens (12 × 1k chunks) into the generator; pass only the top 5–6 reranked chunks (~2.5–3.5k tokens) and enable KV prefix caching on the static 2k-token system prompt + conversation history.',
          expectedConcepts: ['top 5', '3k tokens', 'prefix caching', '14,200', 'prefill', 'chunk size'],
        },
        {
          id: 'genai-ext-l3-c3',
          label: 'Eliminate or parallelize the 420ms serial query-rewrite bottleneck (skip on turn-1, small classifier/8B model, speculative search)',
          weight: 25,
          requiredSpecificity: 'Bypass query rewrite on standalone single-turn queries (or replace the 70B rewriter with a <60ms distilled 3B–8B model), run BM25 + dense embedding concurrently, and add semantic/exact query caching for repeated FAQ queries.',
          expectedConcepts: ['skip turn-1', 'small model', 'parallel', 'BM25 + dense concurrently', 'semantic cache', 'query rewrite'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-ext-l3-b1',
          label: 'Propose Late-Interaction (ColBERT) / Matryoshka embeddings or speculative prefill + disaggregated prefill/decode',
          weight: 15,
          requiredSpecificity: 'Mention running embedding + raw-query retrieval speculatively in parallel with conditional rewrite, using ColBERT/BGE-M3 lightweight rerankers, or verifying the latency-Recall@5 trade-off on a golden RAG evaluation set before cutting top-K.',
          expectedConcepts: ['speculative', 'ColBERT', 'golden eval set', 'Recall@5', 'disaggregated prefill'],
        },
      ],
      redFlags: [
        {
          id: 'genai-ext-l3-rf1',
          label: 'Deletes BM25 and the cross-encoder reranker completely or blames network HTTP overhead without addressing the 14.2k-token prefill',
          triggerPatterns: [
            'delete the cross-encoder reranker and BM25 to save time',
            'keep stuffing all 14200 tokens and just switch to streaming',
            'cache every LLM answer verbatim regardless of tenant ACL',
          ],
          penalty: -30,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['switch vector databases blindly', 'use GraphRAG for lower latency', 'just fine-tune the LLM'],
    },
    modelAnswer: {
      summary:
        'Bypass or distill the 420ms query rewriter, tighten cross-encoder reranking from 100×1k chunks to 25×400-token FP16 batched chunks (~110ms), and cut LLM prefill from 14.2k to ~3k tokens with KV prefix caching to hit ~650ms TTFT.',
      fullAnswer:
        'Three spans eat 93% of the 2,505ms TTFT: query rewrite (420ms), top-100 reranking (780ms), and 14.2k-token prefill (1,125ms). First, skip query rewriting completely on standalone turn-1 queries and replace the 70B rewriter with a distilled 3B–8B model (<80ms) on multi-turn queries, running BM25 and dense vector search concurrently (and adding tenant-scoped FAQ caching). Second, tighten chunking to ~400 tokens and pass only the top 20–25 RRF candidates into an FP16 TensorRT-batched cross-encoder—cutting rerank latency from 780ms to ~110ms while verifying Recall@5 stays within 1% on a golden eval set. Third, stop stuffing 12 oversized chunks (14.2k tokens) into the generator: pass only the top 5–6 reranked chunks (~3k tokens total) with vLLM prefix caching on the static 2k system prompt. Combined, total P95 TTFT drops from 2,505ms to ~550–700ms cleanly under the 850ms budget.',
      keyElements: [
        {
          id: 'genai-ext-l3-k1',
          phrase: 'skip query rewriting completely on standalone turn-1 queries',
          category: 'tradeoff',
          explanation: 'Removes 420ms of serial LLM latency whenever no coreference resolution is needed.',
        },
        {
          id: 'genai-ext-l3-k2',
          phrase: 'top 20–25 RRF candidates into an FP16 TensorRT-batched cross-encoder',
          category: 'mechanism',
          explanation: 'Cuts rerank compute ~7x without sacrificing hybrid precision.',
        },
        {
          id: 'genai-ext-l3-k3',
          phrase: 'pass only the top 5–6 reranked chunks (~3k tokens total) with vLLM prefix caching',
          category: 'metric',
          explanation: 'Slashes compute-bound prefill latency from 1,125ms to ~220ms.',
        },
        {
          id: 'genai-ext-l3-k4',
          phrase: 'verifying Recall@5 stays within 1% on a golden eval set',
          category: 'concept',
          explanation: 'Ensures latency optimization never silently breaks answer grounding.',
        },
      ],
    },
  },
  {
    id: 'genai-l4-attention-lost-in-middle-heatmap',
    domainSlug: 'genai',
    topicSlug: 'evals-hallucination',
    topicName: 'LLM Evals & Groundedness',
    level: 4,
    title: 'Critiquing Long-Context "Lost-in-the-Middle" Recall Collapse in Legal RAG',
    prompt:
      'Your team abandoned chunking and started stuffing 80–120k tokens of raw contract PDFs into a 128k-context LLM, expecting higher recall. Production QA accuracy dropped sharply on clauses buried mid-bundle. Inspect this Multi-Position × Context-Length Recall Heatmap, explain the transformer attention mechanism behind the U-shaped collapse, and redesign context assembly.',
    constraints: [
      'Contract bundles average 90k tokens across 15–20 appendices',
      'Missed indemnification clauses carry high legal liability; target recall >= 92%',
      'Cost per review must drop by >= 50% vs stuffing 128k tokens every call',
    ],
    timeLimitSec: 120,
    hint: 'Read the U-shaped drop across document positions 4–7 as context expands from 8k to 128k (92% -> 41%), and connect it to RoPE positional decay, attention sinks, and distractor dilution.',
    diagram: {
      kind: 'matrix-heatmap',
      title: 'Needle Recall Accuracy (%) — Document Position × Prompt Context Length',
      xAxisLabel: 'Evidence Position in Context (1=Start, 10=End)',
      yAxisLabel: 'Total Prompt Length',
      colLabels: ['Pos 1', 'Pos 3', 'Pos 5 (Mid)', 'Pos 7', 'Pos 10 (End)'],
      rowLabels: ['8k toks', '32k toks', '64k toks', '128k toks'],
      values: [
        [96, 93, 91, 93, 95],
        [95, 84, 72, 81, 93],
        [93, 71, 54, 68, 91],
        [91, 58, 41, 53, 88],
      ],
      unit: '% acc',
      highlightCell: {
        row: 3,
        col: 2,
        note: 'At 128k context, middle-position (Pos 5) recall collapses to 41% while start/end stay ~88-91%!',
      },
      callout: 'Nominal 128k context != effective 128k reasoning: middle-context recall fell from 91% (8k) to 41% (128k).',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'genai-ext-l4-c1',
          label: 'Explain the U-shaped Lost-in-the-Middle phenomenon (attention sinks, RoPE decay, softmax distractor dilution)',
          weight: 30,
          requiredSpecificity: 'Point out the U-shaped recall curve (91%/88% at Pos 1 & 10 vs 41% at Pos 5 at 128k), explaining that causal attention sinks anchor mass on initial tokens, recency bias/RoPE long-distance decay favors trailing tokens, and softmax over 128k distractor tokens dilutes attention weights on buried clauses.',
          expectedConcepts: ['Lost in the Middle', 'U-shaped', 'attention sink', 'RoPE', 'recency bias', 'softmax dilution', 'distractor'],
        },
        {
          id: 'genai-ext-l4-c2',
          label: 'Redesign with hybrid RAG + reranking + structure-aware clause extraction to stay in the high-recall 8k–16k sweet spot',
          weight: 35,
          requiredSpecificity: 'Stop stuffing 128k raw tokens; combine structure-aware clause chunking (preserving section headers/cross-references) with hybrid BM25 + dense retrieval and cross-encoder reranking to assemble a compact 8k–16k focused context (cutting cost >75% and restoring >92% recall), or use map-reduce parallel per-appendix extraction when exhaustive full-bundle audit is legally required.',
          expectedConcepts: ['8k-16k', 'hybrid retrieval', 'reranker', 'structure-aware chunking', 'map-reduce', 'per-appendix', 'cost'],
        },
        {
          id: 'genai-ext-l4-c3',
          label: 'Apply position-aware prompt ordering (LongContextReorder) and multi-needle CI evals across depth × length',
          weight: 20,
          requiredSpecificity: 'Order reranked chunks with highest-relevance evidence at the very start and very end (edges/primacy+recency ordering) rather than burying key passages mid-prompt, require verbatim quote + clause-ID citations, and gate model upgrades on multi-needle positional recall matrices (RULER/NIAH) rather than single-position tests.',
          expectedConcepts: ['start and end', 'LongContextReorder', 'primacy', 'recency', 'multi-needle', 'RULER', 'citations'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-ext-l4-b1',
          label: 'Distinguish single-needle retrieval vs multi-hop cross-clause synthesis (e.g., amendment overriding appendix)',
          weight: 15,
          requiredSpecificity: 'Note that legal contracts often have amendments in Appendix Z overriding Clause 4 (multi-hop dependency), so pure top-K chunking needs cross-reference graph expansion / parent-document retrieval or structured map-reduce + conflict-resolution pass.',
          expectedConcepts: ['amendment', 'cross-reference', 'parent-document', 'multi-hop', 'conflict resolution'],
        },
      ],
      redFlags: [
        {
          id: 'genai-ext-l4-rf1',
          label: 'Suggests upgrading to a 1M-token context window to stuff even more text or blames temperature settings',
          triggerPatterns: [
            'upgrade to a 1M context model so stuffing 128k works better',
            'just tell the LLM in the system prompt to pay attention to the middle',
            'lower temperature to 0 to eliminate lost-in-the-middle',
          ],
          penalty: -35,
          hardScoreCap: 45,
        },
      ],
      buzzwordTraps: ['fine-tune on all legal PDFs', 'use chain-of-thought prompting alone', 'switch embeddings blindly'],
    },
    modelAnswer: {
      summary:
        'Nominal 128k context suffers severe U-shaped Lost-in-the-Middle collapse (41% recall at Pos 5) from attention sinks, RoPE decay, and softmax distractor dilution; return to a focused 8k–16k RAG/reranked or map-reduce pipeline with edge-first ordering and multi-needle CI evals.',
      fullAnswer:
        'The heatmap demonstrates that advertised 128k context length is not effective reasoning length: recall drops from 91% at 8k to just 41% at Position 5 in 128k contexts. Mechanistically, causal attention sinks concentrate mass on initial tokens (Pos 1: 91%), recency bias and RoPE long-distance decay favor trailing tokens (Pos 10: 88%), and softmax normalization across 128k distractor tokens dilutes attention on buried middle clauses. Redesign by pulling the working prompt back into the high-recall 8k–16k sweet spot: use structure-aware legal chunking (preserving section headers and amendment cross-references), hybrid BM25 + dense retrieval, and cross-encoder reranking—cutting token cost by >75%. For exhaustive clause audits where zero misses are allowed (including amendments overriding earlier clauses), run parallel map-reduce extraction per appendix followed by a conflict-resolution synthesis pass. Place highest-scored chunks at the start and end of context (primacy/recency ordering), require verbatim clause citations, and add multi-needle depth × length evals (RULER-style) to CI.',
      keyElements: [
        {
          id: 'genai-ext-l4-k1',
          phrase: 'attention sinks concentrate mass on initial tokens',
          category: 'mechanism',
          explanation: 'Explains the transformer softmax mechanism behind strong Pos 1 primacy recall.',
        },
        {
          id: 'genai-ext-l4-k2',
          phrase: 'RoPE long-distance decay',
          category: 'concept',
          explanation: 'Accounts for positional degradation as contexts stretch toward 128k.',
        },
        {
          id: 'genai-ext-l4-k3',
          phrase: 'parallel map-reduce extraction per appendix',
          category: 'tradeoff',
          explanation: 'Guarantees exhaustive coverage on legal bundles where top-K RAG might miss an override amendment.',
        },
        {
          id: 'genai-ext-l4-k4',
          phrase: 'start and end of context (primacy/recency ordering)',
          category: 'mechanism',
          explanation: 'Exploits the U-shaped recall curve intentionally during prompt assembly.',
        },
      ],
    },
    followUpPrompt:
      'If you use parallel map-reduce across 20 appendices to guarantee >=92% clause recall, how do you keep P95 latency and cost under control when 18 of the 20 appendices contain no relevant indemnification language?',
  },
  {
    id: 'genai-l5-rag-eval-regression-warroom',
    domainSlug: 'genai',
    topicSlug: 'evals-hallucination',
    topicName: 'LLM Evals & Groundedness',
    level: 5,
    title: 'War-Room: Quantized 70B Passed MMLU (+3%) Yet Broke Production Citations & JSON Tool Calls',
    prompt:
      'To cut inference cost 40%, your team promoted an INT4-quantized 70B model that scored +3% higher on MMLU and MT-Bench. Four hours after rollout, enterprise financial-analyst tickets spike: citation faithfulness dropped from 93% to 68% and structured JSON tool-call failures jumped to 11.4%. Inspect the war-room release telemetry log, stabilize production immediately, diagnose the blind spots, and rebuild the LLM release gate.',
    constraints: [
      'Financial analysts rely on verified numeric citations from SEC 10-K filings (hallucinated numbers are compliance violations)',
      'Must cut serving cost without regressing faithfulness (<92%) or JSON schema validity (<99.9%)',
      'Enterprise traffic is 180 RPS across single-hop lookups and multi-hop table reasoning',
    ],
    timeLimitSec: 150,
    hint: 'Examine why public academic benchmarks (MMLU/MT-Bench) missed INT4 quantization degradation on numeric faithfulness, multi-hop tables, and strict JSON syntax.',
    diagram: {
      kind: 'terminal-log',
      title: 'War-Room Release Audit — INT4 Quantized 70B Rollout vs Baseline BF16',
      command: 'llm-eval-audit --compare prod-int4-awq vs prod-bf16-v3 --window 4h',
      environment: 'fin-copilot-prod',
      lines: [
        { ts: '13:15:01', level: 'info', text: 'Pre-Deploy CI Gate: MMLU 82.4% (+3.1% PASS) | MT-Bench 8.9 (+0.2 PASS) | Cost: -41%' },
        { ts: '13:15:02', level: 'error', text: 'LIVE FAITHFULNESS: 68.2% (Baseline: 93.4%) | Numeric Citation Mismatch on 10-K tables: 24.8%' },
        { ts: '13:15:02', level: 'error', text: 'LIVE JSON TOOL CALLS: 11.4% SchemaParseError (Baseline: 0.3%) | Unconstrained greedy decoding' },
        { ts: '13:15:03', level: 'warn', text: 'SLICE BREAKDOWN: Single-hop Q&A 91.0% OK | Multi-hop 10-K Table Math: 44.1% (COLLAPSED!)' },
        { ts: '13:15:03', level: 'highlight', text: 'Quant Config: W4A16 naive RTN (no calibration set from 10-K financial tables); no constrained decoding' },
      ],
      callout: 'MMLU passed while naive RTN INT4 broke multi-hop 10-K table grounding (44.1%) and unconstrained JSON syntax (11.4% errors).',
    },
    rubric: {
      rubricVersion: '1.0.0',
      passingThreshold: 78,
      mustHaveClaims: [
        {
          id: 'genai-ext-l5-c1',
          label: 'Immediate war-room containment: roll back / route multi-hop traffic back to BF16 and enforce constrained decoding for JSON',
          weight: 25,
          requiredSpecificity: 'Immediately roll back the INT4 deployment to BF16 (or route high-stakes multi-hop financial queries back to BF16 while keeping only verified single-hop traffic on cheaper models) to stop SEC compliance exposure, and enable FSM/CFG constrained decoding (`Outlines`/`xgrammar`/`Guided Decoding`) to drive JSON syntax errors back to 0%.',
          expectedConcepts: ['rollback', 'BF16', 'constrained decoding', 'xgrammar', 'Outlines', 'CFG', 'FSM', '0% syntax error'],
        },
        {
          id: 'genai-ext-l5-c2',
          label: 'Diagnose BOTH root causes: public benchmark mismatch (MMLU != domain grounding) and naive RTN INT4 quantization degrading numeric/attention precision',
          weight: 30,
          requiredSpecificity: 'Explain that MMLU/MT-Bench measure general trivia/chat style, NOT domain-specific RAG faithfulness or JSON adherence, and naive Round-to-Nearest (RTN) INT4 without domain calibration data disproportionately corrupts outlier activation weights needed for exact numeric table extraction and multi-hop reasoning.',
          expectedConcepts: ['MMLU mismatch', 'RTN', 'calibration set', 'outlier weights', 'quantization degradation', 'multi-hop', 'numeric extraction'],
        },
        {
          id: 'genai-ext-l5-c3',
          label: 'Rebuild CI/CD eval gate with tiered deterministic checks + slice-stratified golden RAG faithfulness evals + safer cost optimization (FP8 / AWQ calibrated / model routing)',
          weight: 30,
          requiredSpecificity: 'Replace MMLU gates with a domain-specific golden dataset stratified by slice (single-hop vs multi-hop 10-K tables), combining Tier-1 deterministic checks (JSON schema, regex/programmatic numeric & citation span verification) and Tier-2 calibrated LLM-judge groundedness (RAGAS/NLI); achieve the 40% cost cut safely via FP8 (H100 native) or domain-calibrated AWQ/GPTQ + confidence/complexity routing (small model for single-hop, BF16/FP8 for multi-hop) + prefix caching.',
          expectedConcepts: ['slice-stratified', 'golden dataset', 'deterministic checks', 'citation verification', 'FP8', 'AWQ calibration', 'complexity routing'],
        },
      ],
      depthBonuses: [
        {
          id: 'genai-ext-l5-b1',
          label: 'Address constrained-decoding semantic caveat (valid JSON != faithful numbers) or programmatic calculator/Python tool offload for 10-K math',
          weight: 15,
          requiredSpecificity: 'Note that constrained decoding guarantees structural JSON validity (0% parse error) but can slightly degrade reasoning if forced without chain-of-thought fields—and offload 10-K financial arithmetic to a deterministic Python/SQL calculator tool so the LLM never does multi-hop math in weights.',
          expectedConcepts: ['valid JSON != faithful', 'reasoning field', 'calculator tool', 'deterministic arithmetic', 'shadow canary'],
        },
      ],
      redFlags: [
        {
          id: 'genai-ext-l5-rf1',
          label: 'Leaves INT4 in production while adding retry loops for JSON or trusts MMLU/MT-Bench as the primary financial release gate',
          triggerPatterns: [
            'keep INT4 live and just retry JSON parsing 5 times',
            'MMLU went up 3% so the quantized model is better overall',
            'just add "do not hallucinate numbers" to the system prompt',
          ],
          penalty: -35,
          hardScoreCap: 40,
        },
      ],
      buzzwordTraps: ['use RAGAS blindly without deterministic checks', 'switch to GPT-4o without cost plan', 'add a vector database'],
    },
    modelAnswer: {
      summary:
        'Roll back INT4 to BF16 immediately to stop compliance violations, enable FSM/CFG constrained decoding for 0% JSON syntax errors, replace MMLU gates with slice-stratified deterministic + citation-grounded golden evals, and hit the 40% cost goal via FP8/domain-calibrated AWQ + complexity routing.',
      fullAnswer:
        'Immediately roll back production traffic from the INT4 model to BF16 to halt financial citation violations. This outage exposes two blind spots: first, general benchmarks like MMLU and MT-Bench measure trivia and style, completely missing grounded numeric synthesis and tool schemas; second, naive Round-to-Nearest (RTN) W4A16 quantization without a 10-K domain calibration set corrupts outlier weights critical for multi-hop table math (collapsing to 44.1%) and strict syntax (11.4% JSON failures). Permanently fix all three layers: (1) enforce FSM/CFG constrained decoding (`xgrammar`/`Outlines`) in vLLM to guarantee 0% JSON schema errors—while keeping a reasoning field and offloading 10-K arithmetic to a deterministic calculator tool because valid JSON does not guarantee truthful numbers; (2) replace MMLU CI gates with a slice-stratified golden dataset (single-hop vs multi-hop tables) combining deterministic citation/number-span verification with groundedness judges and shadow canary runs; (3) achieve the 40% cost reduction safely using native FP8 (or domain-calibrated AWQ/GPTQ), KV prefix caching, and complexity routing that sends easy single-hop queries to a compact model while reserving FP8/BF16 for multi-hop table analysis.',
      keyElements: [
        {
          id: 'genai-ext-l5-k1',
          phrase: 'Immediately roll back production traffic from the INT4 model to BF16',
          category: 'tradeoff',
          explanation: 'Prioritizes stopping live SEC/financial compliance failures before debugging.',
        },
        {
          id: 'genai-ext-l5-k2',
          phrase: 'naive Round-to-Nearest (RTN) W4A16 quantization without a 10-K domain calibration set',
          category: 'mechanism',
          explanation: 'Explains why multi-hop table math collapsed to 44.1% despite +3% MMLU.',
        },
        {
          id: 'genai-ext-l5-k3',
          phrase: 'FSM/CFG constrained decoding (`xgrammar`/`Outlines`)',
          category: 'mechanism',
          explanation: 'Eliminates the 11.4% JSON parse error rate deterministically at token sampling time.',
        },
        {
          id: 'genai-ext-l5-k4',
          phrase: 'slice-stratified golden dataset (single-hop vs multi-hop tables)',
          category: 'concept',
          explanation: 'Prevents aggregate benchmark averages from hiding catastrophic domain regressions.',
        },
      ],
    },
    followUpPrompt:
      'When you build a deterministic number-span verifier to check every cited dollar figure against retrieved 10-K chunks, how do you handle legitimate derived metrics (like YoY % growth or sum of two quarters) without flooding analysts with false-positive ungrounded flags?',
  },
];
