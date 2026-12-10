# DaiDai 2.0 — Package 4 Screenshots & Runtime Evidence Checklist

All physical-device captures are **NOT CAPTURED** until the consolidated post-Package 5 device testing round.

- [ ] **NOT CAPTURED:** `ApiKeySettingsModal` showing Local GPU URL + connection state (`reachable` / `unavailable` / `unauthorized`) with Bearer token masked/hidden.
- [ ] **NOT CAPTURED:** `ConversationScreen` showing the `Lịch sự` / `Thân mật` register toggle and a context-aware follow-up example (`那大杯的呢？`) using the 2-turn / 5-minute window.
- [ ] **NOT CAPTURED:** Polite vs. Casual output comparison on the same synthetic Vietnamese input.
- [ ] **NOT CAPTURED:** `DialogueModal` showing clear learner/partner role labels (`Vai của bạn` / `Đối tác`) and Taiwanese naturalness explanation cards for both correct and incorrect selections.
- [ ] **NOT CAPTURED:** `DialogueModal` post-dialogue learning summary card with factual turn/selection counts and duplicate-safe phrase saving.
- [ ] **CI EVIDENCE VERIFIED (GITHUB ACTIONS):** Ubuntu CI Run [`48481291856`](https://github.com/Mincow271104/Daidai/actions/runs/48481291856) (`completed`, `success`, 44s — includes Node `npm test`, Python `test_gpu_auth.py`, and Python `test_gpu_server_concurrency.py`).
