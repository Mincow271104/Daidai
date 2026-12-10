import asyncio
import os
import sys
import time
from types import SimpleNamespace

import httpx

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "server"))
import gpu_server


class FakeSlowWhisperModel:
    def __init__(self, delay_s: float = 0.35):
        self.delay_s = delay_s
        self.active_calls = 0
        self.max_concurrent_calls = 0
        self.last_kwargs = None

    def transcribe(self, path, **kwargs):
        self.active_calls += 1
        self.max_concurrent_calls = max(self.max_concurrent_calls, self.active_calls)
        self.last_kwargs = kwargs
        try:
            time.sleep(self.delay_s)
            seg = SimpleNamespace(
                text="請用 LINE Pay 確認",
                no_speech_prob=0.05,
                avg_logprob=-0.2,
                compression_ratio=1.1,
            )
            info = SimpleNamespace(language="zh", duration=1.2)
            return [seg], info
        finally:
            self.active_calls -= 1


class FailingWhisperModel:
    def transcribe(self, path, **kwargs):
        raise ValueError("Simulated decode failure")


async def run_async_tests():
    passed = 0

    # 1. Field prompt safety: non-zh domain speech gets hint without forcing language; explicit language preserved
    p_auto = gpu_server.build_transcribe_initial_prompt("", "it", False)
    assert "deploy" in p_auto and "Tiếng Việt" in p_auto
    p_vi = gpu_server.build_transcribe_initial_prompt("vi", "it", False)
    assert "Tiếng Việt" in p_vi and "deploy" in p_vi
    p_zh = gpu_server.build_transcribe_initial_prompt("zh", "it", True)
    assert "繁體中文" in p_zh
    passed += 1
    print("TEST 1 PASS: Field prompt hints applied safely without forcing language")

    # 2. /health remains responsive (< 100ms) while mocked slow /transcribe is running
    orig_model = gpu_server.whisper_model
    slow_model = FakeSlowWhisperModel(delay_s=0.35)
    gpu_server.whisper_model = slow_model

    transport = httpx.ASGITransport(app=gpu_server.app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost:8000") as client:
            transcribe_task = asyncio.create_task(
                client.post(
                    "/transcribe",
                    files={"audio": ("sample.m4a", b"FAKE_M4A_BYTES", "audio/m4a")},
                    data={"field": "it", "duration_ms": "1200"},
                )
            )
            await asyncio.sleep(0.05)

            t_start = time.perf_counter()
            health_res = await client.get("/health")
            health_ms = (time.perf_counter() - t_start) * 1000.0
            assert health_res.status_code == 200
            assert health_ms < 100.0, f"/health took {health_ms:.1f}ms (>= 100ms)"

            tr_res = await transcribe_task
            assert tr_res.status_code == 200
            body = tr_res.json()
            assert "請用 LINE Pay 確認" in body.get("text", "")
            assert slow_model.last_kwargs is not None
            assert "language" not in slow_model.last_kwargs
        passed += 1
        print(f"TEST 2 PASS: /health responded in {health_ms:.2f}ms (<100ms) during slow /transcribe")

        # 3. Concurrent /transcribe requests serialize safely via _transcribe_lock
        slow_model.max_concurrent_calls = 0
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost:8000") as client:
            r1, r2 = await asyncio.gather(
                client.post("/transcribe", files={"audio": ("a.m4a", b"A", "audio/m4a")}),
                client.post("/transcribe", files={"audio": ("b.m4a", b"B", "audio/m4a")}),
            )
            assert r1.status_code == 200 and r2.status_code == 200
            assert slow_model.max_concurrent_calls == 1
        passed += 1
        print("TEST 3 PASS: Concurrent /transcribe serialized via asyncio.Lock (max_concurrent=1)")

        # 4. Temporary upload file is cleaned up in finally even when inference raises
        created_tmp_paths = []
        orig_ntf = gpu_server.tempfile.NamedTemporaryFile

        def tracking_ntf(*args, **kwargs):
            f = orig_ntf(*args, **kwargs)
            created_tmp_paths.append(f.name)
            return f

        gpu_server.whisper_model = FailingWhisperModel()
        gpu_server.tempfile.NamedTemporaryFile = tracking_ntf
        try:
            async with httpx.AsyncClient(transport=transport, base_url="http://localhost:8000") as client:
                err_res = await client.post("/transcribe", files={"audio": ("bad.m4a", b"BAD", "audio/m4a")})
                assert err_res.status_code == 200
                assert "Simulated decode failure" in err_res.json().get("error", "")
            assert len(created_tmp_paths) == 1
            assert not os.path.exists(created_tmp_paths[0]), "Temp audio file leaked after error"
        finally:
            gpu_server.tempfile.NamedTemporaryFile = orig_ntf
        passed += 1
        print("TEST 4 PASS: Temporary upload file cleaned up in finally on inference error")
    finally:
        gpu_server.whisper_model = orig_model

    print(f"ALL_PASSED={passed}/4")


if __name__ == "__main__":
    asyncio.run(run_async_tests())
