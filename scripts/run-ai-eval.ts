declare function require(name: string): any;
declare const __dirname: string;
declare const module: any;

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
import { sha256Hex } from '../src/utils/keyFingerprint';
import {
  validateAiChatResponse,
  validateDialogueTurnResponse,
} from '../src/services/validators';
import {
  validateTaiwanOutput,
  containsSimplifiedChinese,
  normalizeSafeTraditionalCjk,
  checkPinyinAlignmentHeuristic,
} from '../src/services/guardrails';
import {
  isContextDependentUtterance,
  selectEligibleContextTurns,
} from '../src/services/conversationContext';
import { getAvailableModelsForKey } from '../src/services/modelCapabilities';

export interface EvalCliOptions {
  live: boolean;
  writeReport: boolean;
  fixturePath: string;
  outDir: string;
  modelOverride?: string;
}

export interface EvalCaseOutcome {
  id: string;
  group: 'context' | 'flash' | 'reasoning' | 'roleplay' | 'guardrail';
  mode: string;
  model: string;
  passed: boolean;
  schemaValid: boolean;
  guardrailWarnings: string[];
  latencyMs: number;
  promptTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  error?: string;
}

export interface EvalRunSummary {
  runnerVersion: string;
  mode: 'live' | 'dry-run';
  timestamp: string;
  commitSha: string | null;
  fixturePath: string;
  fixtureSha256: string;
  resolvedModels: Record<string, string>;
  tokenMetadataSource: 'provider_usageMetadata' | 'unavailable_dry_run';
  attempted: number;
  passed: number;
  failed: number;
  schemaValidCount: number;
  schemaValidRate: number;
  guardrailWarningCount: number;
  latencyByModeMs: Record<string, { mean: number; median: number }>;
  cases: EvalCaseOutcome[];
  limitations: string[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function getCommitSha(): string | null {
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8').trim();
  } catch {
    return null;
  }
}

export async function runAiEvaluation(
  options: EvalCliOptions,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<EvalRunSummary> {
  const rawFixture = fs.readFileSync(options.fixturePath, 'utf8');
  const fixtureSha256 = sha256Hex(rawFixture);
  const fixture = JSON.parse(rawFixture);

  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (options.live && !apiKey) {
    throw new Error('LIVE EVALUATION BLOCKED: GEMINI_API_KEY environment variable is required with --live.');
  }

  let resolvedFlashModel = options.modelOverride || 'gemini-3.5-flash-lite';
  let resolvedReasoningModel = options.modelOverride || 'gemini-3.5-flash';
  if (options.live) {
    const cap = await getAvailableModelsForKey(
      apiKey,
      ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'],
      { fetchImpl }
    );
    if (cap.models.length > 0) {
      resolvedFlashModel = cap.models[0];
      resolvedReasoningModel = cap.models[cap.models.length - 1];
    }
  }

  const cases: EvalCaseOutcome[] = [];
  const nowMs = Date.now();

  // 1. Deterministic Context Cases (always evaluated locally)
  for (const c of fixture.cases || []) {
    const t0 = performance.now();
    const turns = (c.context_turns || []).map((t: any) => ({
      ...t,
      session_id: c.session_id,
      created_at: nowMs + t.offset_ms,
    }));
    const dep = isContextDependentUtterance(c.utterance, c.sender);
    const eligible = dep ? selectEligibleContextTurns(turns, c.session_id, c.utterance, nowMs) : [];
    const passed = dep === c.expected_context_dependent && eligible.length === c.expected_eligible_turns;
    cases.push({
      id: c.id,
      group: 'context',
      mode: 'deterministic_context',
      model: 'local_heuristic',
      passed,
      schemaValid: passed,
      guardrailWarnings: [],
      latencyMs: Math.round((performance.now() - t0) * 100) / 100,
      promptTokens: null,
      outputTokens: null,
      totalTokens: null,
    });
  }

  // 2. Deterministic Guardrail Cases
  for (const g of fixture.guardrail_cases || []) {
    const t0 = performance.now();
    const simpDetected = containsSimplifiedChinese(g.tw);
    const normTw = normalizeSafeTraditionalCjk(g.tw);
    const guard = validateTaiwanOutput({ tw: normTw, pinyin: g.pinyin });
    const warnings = [...guard.warnings];
    const hasMainland = warnings.some((w) => w.startsWith('mainland_lexical_'));
    const passed = simpDetected === Boolean(g.expect_simplified_detected) && hasMainland === Boolean(g.expect_mainland_warning);
    cases.push({
      id: g.id,
      group: 'guardrail',
      mode: 'deterministic_guardrail',
      model: 'local_guardrail',
      passed,
      schemaValid: guard.valid,
      guardrailWarnings: warnings,
      latencyMs: Math.round((performance.now() - t0) * 100) / 100,
      promptTokens: null,
      outputTokens: null,
      totalTokens: null,
    });
  }

  // Helper for live Gemini HTTP call (never prints key, uses x-goog-api-key header)
  async function callLiveModel(model: string, prompt: string): Promise<{
    parsed: any;
    latencyMs: number;
    promptTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  }> {
    const t0 = performance.now();
    const res = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );
    const latencyMs = Math.round(performance.now() - t0);
    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    const json: any = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const usage = json?.usageMetadata;
    return {
      parsed: JSON.parse(text),
      latencyMs,
      promptTokens: typeof usage?.promptTokenCount === 'number' ? usage.promptTokenCount : null,
      outputTokens: typeof usage?.candidatesTokenCount === 'number' ? usage.candidatesTokenCount : null,
      totalTokens: typeof usage?.totalTokenCount === 'number' ? usage.totalTokenCount : null,
    };
  }

  // 3. Flash, Reasoning & Roleplay cases (schema + fixture metadata assertions when offline; live calls when --live)
  const checkExpectedMode = (item: any, actualMode: 'flash' | 'reasoning'): boolean => {
    if (typeof item?.expected_mode !== 'string' || !item.expected_mode.trim()) {
      return true;
    }
    return item.expected_mode.trim() === actualMode;
  };

  const checkMustPreserveTokens = (item: any, payload: Record<string, unknown>): boolean => {
    if (!Array.isArray(item?.must_preserve_tokens) || item.must_preserve_tokens.length === 0) {
      return true;
    }
    const haystack = [
      typeof payload.tw === 'string' ? payload.tw : '',
      typeof payload.content === 'string' ? payload.content : '',
      typeof payload.pinyin === 'string' ? payload.pinyin : '',
    ].join(' ');
    return item.must_preserve_tokens.every(
      (tok: unknown) => typeof tok === 'string' && tok.length > 0 && haystack.includes(tok)
    );
  };

  for (const f of fixture.flash_cases || []) {
    if (!options.live) {
      const sample = {
        content: `Dry-run fixture check: ${f.query}`,
        tw: f.allow_empty_tw ? '' : '請問可以用 LINE Pay 嗎？',
        pinyin: f.allow_empty_tw ? '' : 'qǐngwèn kěyǐ yòng LINE Pay ma?',
      };
      const chk = validateAiChatResponse(sample);
      const modeOk = checkExpectedMode(f, 'flash');
      const tokensOk = checkMustPreserveTokens(f, sample);
      const passedCase = chk.valid && modeOk && tokensOk;
      cases.push({
        id: f.id,
        group: 'flash',
        mode: 'dry_run_schema',
        model: resolvedFlashModel,
        passed: passedCase,
        schemaValid: chk.valid,
        guardrailWarnings: [
          ...(!modeOk ? [`expected_mode_mismatch:${f.expected_mode}`] : []),
          ...(!tokensOk ? ['missing_preserved_tokens'] : []),
        ],
        latencyMs: 0,
        promptTokens: null,
        outputTokens: null,
        totalTokens: null,
      });
    } else {
      try {
        const res = await callLiveModel(
          resolvedFlashModel,
          `Trả lời ngắn bằng JSON {"content": string, "tw": string, "pinyin": string} bằng tiếng Trung Phồn thể Đài Loan: ${f.query}`
        );
        const chk = validateAiChatResponse(res.parsed);
        const guard = res.parsed?.tw ? validateTaiwanOutput({ tw: res.parsed.tw, pinyin: res.parsed.pinyin || '' }) : { valid: true, warnings: [] };
        const modeOk = checkExpectedMode(f, 'flash');
        const tokensOk = checkMustPreserveTokens(f, res.parsed || {});
        cases.push({
          id: f.id,
          group: 'flash',
          mode: 'flash_live',
          model: resolvedFlashModel,
          passed: chk.valid && modeOk && tokensOk,
          schemaValid: chk.valid,
          guardrailWarnings: [
            ...guard.warnings,
            ...(!modeOk ? [`expected_mode_mismatch:${f.expected_mode}`] : []),
            ...(!tokensOk ? ['missing_preserved_tokens'] : []),
          ],
          latencyMs: res.latencyMs,
          promptTokens: res.promptTokens,
          outputTokens: res.outputTokens,
          totalTokens: res.totalTokens,
        });
      } catch (err: any) {
        cases.push({
          id: f.id,
          group: 'flash',
          mode: 'flash_live',
          model: resolvedFlashModel,
          passed: false,
          schemaValid: false,
          guardrailWarnings: [],
          latencyMs: 0,
          promptTokens: null,
          outputTokens: null,
          totalTokens: null,
          error: String(err?.message || err),
        });
      }
    }
  }

  for (const r of fixture.reasoning_cases || []) {
    if (!options.live) {
      const sample = {
        content: `Dry-run fixture check: ${r.query}`,
        tw: '等一下同步一下 API 進度',
        pinyin: 'děng yíxià tóngbù yíxià API jìndù',
      };
      const chk = validateAiChatResponse(sample);
      const modeOk = checkExpectedMode(r, 'reasoning');
      const tokensOk = checkMustPreserveTokens(r, sample);
      cases.push({
        id: r.id,
        group: 'reasoning',
        mode: 'dry_run_schema',
        model: resolvedReasoningModel,
        passed: chk.valid && modeOk && tokensOk,
        schemaValid: chk.valid,
        guardrailWarnings: [
          ...(!modeOk ? [`expected_mode_mismatch:${r.expected_mode}`] : []),
          ...(!tokensOk ? ['missing_preserved_tokens'] : []),
        ],
        latencyMs: 0,
        promptTokens: null,
        outputTokens: null,
        totalTokens: null,
      });
    } else {
      try {
        const res = await callLiveModel(
          resolvedReasoningModel,
          `Phân tích câu tiếng Trung Đài Loan và trả về JSON {"content": string, "tw": string, "pinyin": string}: ${r.query}`
        );
        const chk = validateAiChatResponse(res.parsed);
        const guard = res.parsed?.tw ? validateTaiwanOutput({ tw: res.parsed.tw, pinyin: res.parsed.pinyin || '' }) : { valid: true, warnings: [] };
        const modeOk = checkExpectedMode(r, 'reasoning');
        const tokensOk = checkMustPreserveTokens(r, res.parsed || {});
        cases.push({
          id: r.id,
          group: 'reasoning',
          mode: 'reasoning_live',
          model: resolvedReasoningModel,
          passed: chk.valid && modeOk && tokensOk,
          schemaValid: chk.valid,
          guardrailWarnings: [
            ...guard.warnings,
            ...(!modeOk ? [`expected_mode_mismatch:${r.expected_mode}`] : []),
            ...(!tokensOk ? ['missing_preserved_tokens'] : []),
          ],
          latencyMs: res.latencyMs,
          promptTokens: res.promptTokens,
          outputTokens: res.outputTokens,
          totalTokens: res.totalTokens,
        });
      } catch (err: any) {
        cases.push({
          id: r.id,
          group: 'reasoning',
          mode: 'reasoning_live',
          model: resolvedReasoningModel,
          passed: false,
          schemaValid: false,
          guardrailWarnings: [],
          latencyMs: 0,
          promptTokens: null,
          outputTokens: null,
          totalTokens: null,
          error: String(err?.message || err),
        });
      }
    }
  }

  for (const rp of fixture.roleplay_cases || []) {
    if (!options.live) {
      const sample = {
        character_tw: '請問要刷載具嗎？',
        character_pinyin: 'qǐngwèn yào shuā zǎijù ma?',
        options: [{ tw: '要，謝謝。', pinyin: 'yào, xièxiè.', vi: 'Có, cảm ơn.', en: 'Yes, thanks.', explanation: 'Tự nhiên' }],
      };
      const chk = validateDialogueTurnResponse(sample);
      cases.push({
        id: rp.id,
        group: 'roleplay',
        mode: 'dry_run_schema',
        model: resolvedFlashModel,
        passed: chk.valid,
        schemaValid: chk.valid,
        guardrailWarnings: [],
        latencyMs: 0,
        promptTokens: null,
        outputTokens: null,
        totalTokens: null,
      });
    } else {
      try {
        const res = await callLiveModel(
          resolvedFlashModel,
          `Tạo 1 lượt hội thoại nhập vai JSON {"character_tw": string, "character_pinyin": string, "options": [{"tw": string, "pinyin": string, "vi": string, "en": string, "explanation": string}]} cho tình huống: ${rp.scenario_prompt}`
        );
        const chk = validateDialogueTurnResponse(res.parsed);
        cases.push({
          id: rp.id,
          group: 'roleplay',
          mode: 'roleplay_live',
          model: resolvedFlashModel,
          passed: chk.valid,
          schemaValid: chk.valid,
          guardrailWarnings: [],
          latencyMs: res.latencyMs,
          promptTokens: res.promptTokens,
          outputTokens: res.outputTokens,
          totalTokens: res.totalTokens,
        });
      } catch (err: any) {
        cases.push({
          id: rp.id,
          group: 'roleplay',
          mode: 'roleplay_live',
          model: resolvedFlashModel,
          passed: false,
          schemaValid: false,
          guardrailWarnings: [],
          latencyMs: 0,
          promptTokens: null,
          outputTokens: null,
          totalTokens: null,
          error: String(err?.message || err),
        });
      }
    }
  }

  const passed = cases.filter((c) => c.passed).length;
  const schemaValidCount = cases.filter((c) => c.schemaValid).length;
  const guardrailWarningCount = cases.reduce((acc, c) => acc + c.guardrailWarnings.length, 0);

  const latencyByModeMs: Record<string, { mean: number; median: number }> = {};
  for (const m of new Set(cases.map((c) => c.mode))) {
    const vals = cases.filter((c) => c.mode === m).map((c) => c.latencyMs);
    const mean = vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0;
    latencyByModeMs[m] = { mean, median: median(vals) };
  }

  const summary: EvalRunSummary = {
    runnerVersion: '1.0.0',
    mode: options.live ? 'live' : 'dry-run',
    timestamp: new Date(nowMs).toISOString(),
    commitSha: getCommitSha(),
    fixturePath: options.fixturePath,
    fixtureSha256,
    resolvedModels: {
      flash: resolvedFlashModel,
      reasoning: resolvedReasoningModel,
    },
    tokenMetadataSource: options.live ? 'provider_usageMetadata' : 'unavailable_dry_run',
    attempted: cases.length,
    passed,
    failed: cases.length - passed,
    schemaValidCount,
    schemaValidRate: cases.length > 0 ? Math.round((schemaValidCount / cases.length) * 1000) / 1000 : 0,
    guardrailWarningCount,
    latencyByModeMs,
    cases,
    limitations: [
      'Dry-run mode validates offline structural schema, deterministic context/guardrail heuristics, and fixture metadata contracts only — it does NOT exercise production prompts or measure live Gemini model quality.',
      'Even in --live mode, mechanical schema and guardrail checks do not prove human-rated Taiwanese naturalness or full two-pass conversation parity.',
      'Physical-device latency measurements require real iOS/Android hardware (deferred post-Package 5).',
      options.live
        ? 'Live model availability and quota depend on the supplied GEMINI_API_KEY project.'
        : 'Dry-run mode executes completely offline without calling live Gemini APIs.',
    ],
  };

  if (options.writeReport) {
    fs.mkdirSync(options.outDir, { recursive: true });
    const jsonPath = path.join(options.outDir, `ai-eval-${summary.mode}.json`);
    const mdPath = path.join(options.outDir, `ai-eval-${summary.mode}.md`);
    fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2), 'utf8');
    const mdLines = [
      `# DaiDai 2.0 AI Evaluation Scorecard (${summary.mode})`,
      `- **Timestamp:** ${summary.timestamp}`,
      `- **Commit SHA:** ${summary.commitSha || 'unknown'}`,
      `- **Fixture SHA-256:** \`${summary.fixtureSha256}\``,
      `- **Resolved Models:** Flash=\`${summary.resolvedModels.flash}\`, Reasoning=\`${summary.resolvedModels.reasoning}\``,
      `- **Attempted / Passed / Failed:** ${summary.attempted} / ${summary.passed} / ${summary.failed}`,
      `- **Schema Valid Rate:** ${(summary.schemaValidRate * 100).toFixed(1)}% (${summary.schemaValidCount}/${summary.attempted})`,
      `- **Guardrail Warnings:** ${summary.guardrailWarningCount}`,
      `- **Token Metadata Source:** ${summary.tokenMetadataSource}`,
    ];
    fs.writeFileSync(mdPath, mdLines.join('\n') + '\n', 'utf8');
  }

  return summary;
}

if (typeof require !== 'undefined' && (require as any).main === module) {
  const args: string[] = process.argv.slice(2);
  const live = args.includes('--live');
  const writeReport = !args.includes('--no-write');
  const modelArg = args.find((a: string) => a.startsWith('--model='));
  runAiEvaluation({
    live,
    writeReport,
    fixturePath: path.resolve(__dirname, '..', 'eval', 'taiwan_cases.json'),
    outDir: path.resolve(__dirname, '..', 'reports'),
    modelOverride: modelArg ? modelArg.split('=')[1] : undefined,
  })
    .then((summary) => {
      console.log(JSON.stringify({ mode: summary.mode, attempted: summary.attempted, passed: summary.passed, failed: summary.failed }));
    })
    .catch((err) => {
      console.error((err as any)?.code || 'AI_EVAL_FAILED');
      process.exit(1);
    });
}
