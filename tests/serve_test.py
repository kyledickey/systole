#!/usr/bin/env python3
"""Runs a real `systole serve` and checks who may see and do what. Linux only.

    blood build -o systole && tests/serve_test.py
"""
import http.client
import json
import os
import socket
import subprocess
import sys
import tempfile
import time

PORT = int(os.environ.get("PORT", "12391"))
LOCAL = "127.0.0.1"
failures = []


def check(name, passed):
    print("ok  " if passed else "FAIL", name)
    if not passed:
        failures.append(name)


def request(path, method="GET", to=LOCAL, host=None, body=None, cookie=None, **headers):
    connection = http.client.HTTPConnection(to, PORT, timeout=5)
    sent = {"Host": host or f"{to}:{PORT}"}
    if cookie:
        sent["Cookie"] = cookie
    sent.update({name.replace("_", "-"): value for name, value in headers.items()})
    connection.request(method, path, body, sent)
    answer = connection.getresponse()
    return answer.status, dict(answer.getheaders()), answer.read()


def raw(data, wait=0.5):
    """Sends bytes as they are, in one or more pieces, and returns everything that comes back."""
    pieces = data if isinstance(data, list) else [data]
    with socket.create_connection((LOCAL, PORT)) as s:
        for piece in pieces:
            s.sendall(piece)
            time.sleep(0.1)
        got = b""
        until = time.monotonic() + wait
        try:
            # A live stream never pauses for long, so the whole read has a limit, not each piece.
            while (left := until - time.monotonic()) > 0:
                s.settimeout(left)
                part = s.recv(65536)
                if not part:
                    break
                got += part
        except (TimeoutError, ConnectionError):
            pass
        return got


def scene(query="", **options):
    return json.loads(request("/scene?" + query, **options)[2])


def cookie_of(headers):
    return headers.get("Set-Cookie", "").split(";")[0]


def run(info):
    key = info["url"].split("key=")[1]
    network = info["shared"].split("//")[1].split(":")[0]
    code = info["code"]
    time.sleep(2.5)

    # Signing in as the owner.
    check("nothing without signing in", request("/scene")[0] == 401)
    check("a hostile name for this machine is refused", request("/", host=f"evil.com:{PORT}")[0] == 421)
    check("a wrong key does not sign in", "Set-Cookie" not in request("/?key=AAAA")[1])
    status, headers, _ = request("/?key=" + key)
    owner = cookie_of(headers)
    check("the key signs in", status == 303 and owner)
    check("the key is refused from the network", "Set-Cookie" not in request("/?key=" + key, to=network)[1])
    check("the owner's cookie is refused from the network", request("/scene", to=network, cookie=owner)[0] == 401)

    # Readings.
    lines = scene("limit=3", cookie=owner)["lines"]
    check("processes are listed", len(lines) == 3)
    now = int(time.time() * 1000)
    status, _, rows = request(f"/history?from={now - 3000}&to={now}&points=600", cookie=owner)
    check("history arrives as rows of eleven numbers", status == 200 and rows and len(rows) % 44 == 0)
    status, _, report = request(f"/range?from={now - 2000}&to={now}", cookie=owner)
    check("a stretch names apps", status == 200 and "apps" in json.loads(report))
    head = f"Host: localhost:{PORT}\r\nCookie: {owner}\r\n\r\n".encode()
    beats = raw(b"GET /live HTTP/1.1\r\n" + head, wait=1.2).count(b"event: beat")
    check("samples stream live", beats >= 1)

    # Acting on a process, and everyone who may not.
    target = subprocess.Popen(["sleep", "1000"])
    try:
        time.sleep(0.8)
        found = scene(f"q={target.pid}", cookie=owner)["lines"]
        name = next(l["id"] for l in found if l["id"].startswith(f"pid:{target.pid}:"))
        order = json.dumps({"what": "end", "id": name})
        act = dict(method="POST", body=order)
        check("an order needs its header", request("/act", cookie=owner, **act)[0] == 404)
        evil = request("/act", cookie=owner, X_Systole="1", Origin="http://evil.com", **act)
        check("an order from another site is refused", evil[0] == 403)

        status, headers, _ = request("/pair", "POST", to=network, body="code=" + code.lower())
        guest = cookie_of(headers)
        check("a pairing code pairs a device", status == 303 and guest)
        check("a code works once", request("/pair", "POST", to=network, body="code=" + code)[0] == 403)
        check("a paired device can look", request("/scene", to=network, cookie=guest)[0] == 200)
        check("a paired device cannot act", request("/act", to=network, cookie=guest, X_Systole="1", **act)[0] == 403)
        buttons = scene("open=" + name, to=network, cookie=guest)["open"]["buttons"]
        check("a paired device is offered no controls", buttons == [])

        check("the process survived all of that", target.poll() is None)
        status = request("/act", cookie=owner, X_Systole="1", **act)[0]
        check("the owner can end a process", status == 200 and target.wait(2) == -15)
    finally:
        target.kill()
    for _ in range(5):
        page = request("/pair", "POST", to=network, body="code=ZZZZ-ZZZZ")[2]
    page = request("/pair", "POST", to=network, body="code=ZZZZ-ZZZZ")[2]
    check("guessing codes locks pairing", b"Too many wrong codes" in page)

    # Requests that are broken, or pretend to be.
    for name, data in {
        "noise": b"GARBAGE\r\n\r\n",
        "two hosts": b"GET / HTTP/1.1\r\nHost: a\r\nHost: b\r\n\r\n",
        "chunked bodies": b"POST /act HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n",
        "huge bodies": b"POST /act HTTP/1.1\r\nContent-Length: 99999\r\n\r\n",
        "endless headers": b"A" * 20000,
        "bytes that are not text": b"GET / HTTP/1.1\r\nHost: \xff\xfe\r\n\r\n",
    }.items():
        check(f"refuses {name}", raw(data).startswith(b"HTTP/1.1 4"))
    whole = b"GET /scene HTTP/1.1\r\n" + head
    check("reads split and joined requests", raw([whole[:20], whole[20:] + whole]).count(b"HTTP/1.1 200") == 2)


with tempfile.TemporaryDirectory() as home:
    server = subprocess.Popen(
        ["./systole", "serve", "--port", str(PORT), "--json", "--share", "lan"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env={**os.environ, "HOME": home},
    )
    try:
        first = server.stdout.readline()
        if not first:
            sys.exit(f"systole did not start: {server.stderr.read()}")
        run(json.loads(first))
        check("still running at the end", server.poll() is None)
    finally:
        server.terminate()
        server.wait(5)
sys.exit(f"{len(failures)} failed" if failures else 0)
