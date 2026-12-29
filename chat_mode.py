"""Run python chat_mode.py gemini or python chat_mode.py rag from the project folder."""
import argparse
import getpass
import os
from pathlib import Path
import re
import subprocess
import sys

from dotenv import dotenv_values

server = Path(__file__).resolve().parent / "server"
config = server / ".env"


def switch(mode):
    original = config.read_bytes()
    current = dotenv_values(config)
    updates = {"CHAT_MODE": mode}
    if mode == "gemini":
        key = current.get("GEMINI_API_KEY") or getpass.getpass("New Gemini API key (hidden): ").strip()
        if not re.fullmatch(r"[A-Za-z0-9._-]{20,256}", key):
            sys.exit("Invalid key format. Nothing changed.")
        print("Checking English and Kannada with two small requests...", flush=True)
        result = subprocess.run(["node", "check-gemini.js"], cwd=server,
                                env={**os.environ, "GEMINI_API_KEY": key})
        if result.returncode:
            sys.exit("Check failed. The current mode and key have not changed.")
        updates["GEMINI_API_KEY"] = key
    data = original.decode("utf-8")
    newline = "\r\n" if "\r\n" in data else "\n"
    for field, value in updates.items():
        line = field + "=" + value
        pattern = rf"(?m)^[ \t]*(?:export[ \t]+)?{field}[ \t]*=[^\r\n]*"
        if re.search(pattern, data):
            data = re.sub(pattern, line, data)
        else:
            data += ("" if data.endswith("\n") else newline) + line + newline
    if config.read_bytes() != original:
        sys.exit("The configuration changed during testing. Retry.")
    temp = config.with_name(".chat-mode.env")
    with temp.open("xb") as f:
        f.write(data.encode("utf-8"))
    temp.replace(config)
    print("Selected", mode, "Restart Express and FastAPI to use this mode.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["rag", "gemini"])
    switch(parser.parse_args().mode)
