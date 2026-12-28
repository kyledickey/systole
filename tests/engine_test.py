#!/usr/bin/env python3
"""Puts a made-up container engine behind DOCKER_HOST and checks what systole makes of it.

    blood build -o systole && tests/engine_test.py
"""
import json
import os
import socketserver
import subprocess
import sys
import tempfile
import threading
import time

COUNT = 6
STUCK = "c0"
asked = []


class Engine(socketserver.StreamRequestHandler):
    def handle(self):
        line = self.rfile.readline().decode()
        asked.append(line)
        if not line:  # Only a look at whether anyone is here.
            return
        path = line.split()[1]
        if path.startswith("/containers/json"):
            body = [{"Id": f"c{i}", "Names": [f"/fake{i}"], "Image": "img", "State": "running", "Status": "Up"}
                    for i in range(COUNT)]
        elif path.startswith(f"/containers/{STUCK}/") and sum(STUCK in line for line in asked) > 1:
            time.sleep(3)
            return
        else:
            used = int(time.monotonic() * 5e8)  # Half a core.
            body = {"cpu_stats": {"cpu_usage": {"total_usage": used}}, "memory_stats": {"usage": 4096},
                    "pids_stats": {"current": 2}}
        self.wfile.write(b"HTTP/1.0 200 OK\r\n\r\n" + json.dumps(body).encode())


class Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True


def containers(host):
    out = subprocess.check_output(["./systole", "services", "--json", "--limit", "10000"],
                                  env={**os.environ, "DOCKER_HOST": f"unix://{host}"}, timeout=30)
    return {u["name"]: u for u in json.loads(out) if u["kind"] == "container" and u["name"].startswith("fake")}


with tempfile.TemporaryDirectory(dir="/tmp") as folder:
    path = f"{folder}/engine.sock"
    server = Server(path, Engine)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    found = containers(path)
    assert len(found) == COUNT, found
    if sys.platform == "darwin":
        # One container that stops answering must not hide the others, and keeps its own last reading.
        assert found["fake0"]["memory_bytes"] == 4096 and found["fake0"]["cpu_percent"] == 0, found["fake0"]
        for i in range(1, COUNT):
            u = found[f"fake{i}"]
            assert u["memory_bytes"] == 4096 and u["processes"] == 2 and 30 < u["cpu_percent"] < 70, u
    # A chosen engine that is not there must not be replaced by another.
    asked.clear()
    os.environ["HOME"] = folder
    os.makedirs(f"{folder}/.docker/run")
    os.symlink(path, f"{folder}/.docker/run/docker.sock")
    assert not containers(f"{folder}/missing.sock") and not asked, asked
print("containers read as they should")
