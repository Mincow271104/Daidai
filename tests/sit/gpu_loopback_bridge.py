"""
Local loopback HTTP/1.1 bridge wrapping the real FastAPI app in server/gpu_server.py
for SIT-05 TypeScript client <-> FastAPI integration tests.
Uses only Python stdlib + packages pinned in tests/requirements-gpu-auth.txt.
"""
import asyncio
import json
import os
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace

import httpx

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(REPO_ROOT, "server"))


def main() -> None:
    os.environ["DAIDAI_GPU_TOKEN"] = os.environ.get("DAIDAI_GPU_TOKEN", "SYNTHETIC_GPU_TEST_TOKEN")
    os.environ["DAIDAI_REQUIRE_AUTH"] = "1"

    import gpu_server

    class StubWhisper:
        def transcribe(self, audio_path, **kwargs):
            if os.environ.get("SIT_FORCE_FAIL") == "1":
                raise RuntimeError("Simulated inference crash")
            seg = SimpleNamespace(
                text="請用 LINE Pay 確認",
                no_speech_prob=0.04,
                avg_logprob=-0.15,
                compression_ratio=1.1,
            )
            info = SimpleNamespace(language="zh", duration=1.1)
            return [seg], info

    gpu_server.whisper_model = StubWhisper()
    gpu_server.opencc_converter = None

    class AsgiBridgeHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):
            return

        def _forward(self):
            length = int(self.headers.get("Content-Length", "0") or "0")
            body = self.rfile.read(length) if length > 0 else b""
            req_headers = [(k, v) for k, v in self.headers.items() if k.lower() != "host"]

            # Allow test toggle of simulated crash via custom header
            if self.headers.get("X-Sit-Simulate-Crash") == "1":
                os.environ["SIT_FORCE_FAIL"] = "1"
            else:
                os.environ.pop("SIT_FORCE_FAIL", None)

            async def call_asgi():
                transport = httpx.ASGITransport(app=gpu_server.app)
                async with httpx.AsyncClient(transport=transport, base_url="http://127.0.0.1:8000") as client:
                    return await client.request(
                        self.command,
                        self.path,
                        headers=req_headers,
                        content=body,
                    )

            resp = asyncio.run(call_asgi())
            payload = resp.content
            self.send_response(resp.status_code)
            self.send_header("Content-Type", resp.headers.get("content-type", "application/json"))
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            self._forward()

        def do_POST(self):
            self._forward()

    server = ThreadingHTTPServer(("127.0.0.1", 0), AsgiBridgeHandler)
    port = server.server_port
    print(json.dumps({"port": port}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
