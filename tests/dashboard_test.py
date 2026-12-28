#!/usr/bin/env python3
"""Opens the real dashboard in a terminal, visits every view and pane, and quits.

    blood build -o systole && tests/dashboard_test.py
"""
import fcntl
import os
import pty
import select
import struct
import sys
import tempfile
import termios
import time


def visit(columns, rows):
    pid, fd = pty.fork()
    if pid == 0:
        os.environ.update(TERM="xterm-256color", HOME=home)
        time.sleep(0.3)  # Until the window has its size.
        os.execv("./systole", ["./systole"])
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, columns, 0, 0))
    seen = b""

    def read_for(seconds):
        nonlocal seen
        until = time.monotonic() + seconds
        while (left := until - time.monotonic()) > 0:
            if select.select([fd], [], [], left)[0]:
                try:
                    seen += os.read(fd, 65536)
                except OSError:  # Linux says this once the program is gone.
                    return

    read_for(3)
    # The five vitals, back to the table, then services, network, processes, the explanation and the menu.
    for key in ["1", "2", "3", "4", "5", "5", "v", "v", "v", "w", "w", "\x1b", "\x1b"]:
        try:
            os.write(fd, key.encode())
        except OSError:
            break
        read_for(0.5)
    try:
        os.write(fd, b"\x03")
    except OSError:
        pass
    read_for(1)
    status = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
    good = status == 0 and b"systole" in seen
    print("ok  " if good else "FAIL", f"{columns} x {rows}, exit {status}")
    if not good:
        print(seen[-2000:].decode(errors="replace"))
    return good


with tempfile.TemporaryDirectory() as home:
    results = [visit(150, 45), visit(80, 24)]
sys.exit(0 if all(results) else 1)
