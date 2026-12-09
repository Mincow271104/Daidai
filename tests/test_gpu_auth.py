import os
import sys
import tempfile

from fastapi import HTTPException
from starlette.requests import Request

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "server"))
import gpu_server


def make_req(client_host="127.0.0.1", headers=None):
    hdrs = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/transcribe",
        "headers": hdrs,
        "client": (client_host, 12345),
    }
    return Request(scope)


def run():
    passed = 0

    # 1. Direct localhost dev mode -> allowed
    gpu_server.verify_bearer_auth(make_req("127.0.0.1", {"host": "localhost:8000"}))
    passed += 1
    print("TEST 1 PASS: Direct localhost no-auth dev mode allowed")

    # 2. Remote LAN without token -> 401
    try:
        gpu_server.verify_bearer_auth(make_req("192.168.1.50", {"host": "192.168.1.10:8000"}))
        raise AssertionError("Expected 401 for LAN without token")
    except HTTPException as e:
        assert e.status_code == 401
    passed += 1
    print("TEST 2 PASS: Remote LAN without token rejected with 401")

    # 3. Proxied Cloudflare Tunnel without token -> 401
    try:
        gpu_server.verify_bearer_auth(
            make_req(
                "127.0.0.1",
                {"host": "abc.trycloudflare.com", "cf-connecting-ip": "203.0.113.5", "x-forwarded-for": "203.0.113.5"},
            )
        )
        raise AssertionError("Expected 401 for Cloudflare Tunnel without token")
    except HTTPException as e:
        assert e.status_code == 401
    passed += 1
    print("TEST 3 PASS: Cloudflare Tunnel without token rejected with 401")

    # 4. Malformed Authorization header -> 401
    for bad_hdr in ["Basic abcdef", "Bearer", "Token xyz"]:
        try:
            gpu_server.verify_bearer_auth(make_req("192.168.1.50", {"authorization": bad_hdr}))
            raise AssertionError(f"Expected 401 for malformed header: {bad_hdr}")
        except HTTPException as e:
            assert e.status_code == 401
    passed += 1
    print("TEST 4 PASS: Malformed Authorization headers rejected with 401")

    # 5. Invalid Bearer token -> 401
    try:
        gpu_server.verify_bearer_auth(make_req("192.168.1.50", {"authorization": "Bearer wrong-token-123"}))
        raise AssertionError("Expected 401 for invalid Bearer token")
    except HTTPException as e:
        assert e.status_code == 401
    passed += 1
    print("TEST 5 PASS: Invalid Bearer token rejected with 401")

    # 6. Valid Bearer token -> allowed
    gpu_server.verify_bearer_auth(
        make_req("192.168.1.50", {"authorization": f"Bearer {gpu_server.SERVER_BEARER_TOKEN}"})
    )
    gpu_server.verify_bearer_auth(
        make_req(
            "127.0.0.1",
            {
                "host": "abc.trycloudflare.com",
                "cf-connecting-ip": "203.0.113.5",
                "authorization": f"Bearer {gpu_server.SERVER_BEARER_TOKEN}",
            },
        )
    )
    passed += 1
    print("TEST 6 PASS: Valid Bearer token accepted for both LAN and Tunnel")

    # 7. Token persistence failure raises clear non-secret RuntimeError
    old_env = os.environ.pop("DAIDAI_GPU_TOKEN", None)
    try:
        with tempfile.TemporaryDirectory() as tmpdir:
            bad_path = os.path.join(tmpdir, "nonexistent_dir", "gpu_auth_config.json")
            try:
                gpu_server.load_or_create_bearer_token(bad_path)
                raise AssertionError("Expected RuntimeError when token persistence fails")
            except RuntimeError as err:
                msg = str(err)
                assert "Failed to persist generated GPU Bearer token" in msg
    finally:
        if old_env is not None:
            os.environ["DAIDAI_GPU_TOKEN"] = old_env
    passed += 1
    print("TEST 7 PASS: Token persistence failure stops startup with non-secret RuntimeError")

    print(f"ALL_PASSED={passed}/7")


if __name__ == "__main__":
    run()
