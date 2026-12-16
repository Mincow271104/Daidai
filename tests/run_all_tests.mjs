import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

console.log('=== Running Package 2 Security Suite ===');
execFileSync(process.execPath, ['tests/package2_security_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Package 3 Database, FSRS, Offline Quiz & AI Validation Suite ===');
execFileSync(process.execPath, ['--test', 'tests/package3_learning_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Package 4 Speech Reliability & Context-Aware Conversation Suite ===');
execFileSync(process.execPath, ['--test', 'tests/package4_speech_conversation_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Package 5 Analytics, Backup, Pronunciation History & AI Eval Suite ===');
execFileSync(process.execPath, ['--test', 'tests/package5_analytics_backup_eval_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Stage E System Integration & Full Regression Suite ===');
execFileSync(process.execPath, ['tests/run_sit_all.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running UX-P1 Foundation, Contrast, Safe Area & Settings Readback Suite ===');
execFileSync(process.execPath, ['--test', 'tests/ux_p1_foundation_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Gemini Free-Tier Model Fallback & Error Policy Suite ===');
execFileSync(process.execPath, ['--test', 'tests/gemini_model_fallback_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Bilingual B1 Foundation Suite ===');
execFileSync(process.execPath, ['--test', 'tests/bilingual_b1_foundation_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Bilingual B2 UI Localization Suite ===');
execFileSync(process.execPath, ['--test', 'tests/bilingual_b2_ui_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Bilingual B2 Final Hardening Suite ===');
execFileSync(process.execPath, ['--test', 'tests/bilingual_b2_final_hardening_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Bilingual B3 AI Localization Suite ===');
execFileSync(process.execPath, ['--test', 'tests/bilingual_b3_ai_localization_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Bilingual B3 Final Hardening Suite (H1 & H2) ===');
execFileSync(process.execPath, ['--test', 'tests/bilingual_b3_final_hardening_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Consolidated Bilingual & Core Functionality Audit Suite (REC-01..18, LOC-01..10, AI-LOC-01..08) ===');
execFileSync(process.execPath, ['--test', 'tests/bilingual_core_functionality_audit_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running Cloud-Only Audio Pipeline & One-Call Optimization Suite ===');
execFileSync(process.execPath, ['--test', 'tests/cloud_only_audio_optimization_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running AI Latency & Field Reliability Remediation Suite (T-REL-01..10) ===');
execFileSync(process.execPath, ['--test', 'tests/ai_latency_field_reliability_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

console.log('=== Running AI Chat Reasoning Regression Suite (R-01..R-16) ===');
execFileSync(process.execPath, ['--test', 'tests/ai_chat_reasoning_regression_test.mjs'], {
  cwd: root,
  stdio: 'inherit',
});
