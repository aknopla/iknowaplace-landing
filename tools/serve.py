#!/usr/bin/env python3
"""Local preview that answers addresses the way GitHub Pages does.

The pages link to each other without ".html" (`privacy`, not `privacy.html`).
GitHub Pages serves `privacy.html` for `/privacy`; Python's plain http.server
does not, so this adds that rule. An address with no page gets `404.html` with
status 404, as it does on GitHub Pages. Standard library only.

    python3 tools/serve.py [port] [prefix]     # default 8000, no prefix

With a prefix the site is served under it and nowhere else, as the preview
address serves it under /iknowaplace-landing/. The browser tests use one, so a
link that only works at the root of a domain fails them:

    python3 tools/serve.py 8000 /iknowaplace-landing/
"""
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Server(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # A browser that drops a connection mid-answer is not an error here.
        if isinstance(sys.exc_info()[1], (ConnectionResetError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)


class Handler(SimpleHTTPRequestHandler):
    prefix = "/"

    def translate_path(self, path):
        # Outside the prefix there is no site: name a file that cannot exist.
        if not path.startswith(self.prefix):
            return os.path.join(ROOT, "\0outside-the-prefix")
        found = super().translate_path("/" + path[len(self.prefix):])
        if not os.path.exists(found) and os.path.isfile(found + ".html"):
            return found + ".html"
        return found

    def send_head(self):
        # The prefix without its slash leads to the prefix, as on Pages.
        if self.prefix != "/" and self.path.split("?")[0] == self.prefix.rstrip("/"):
            self.send_response(301)
            self.send_header("Location", self.prefix)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        try:
            return super().send_head()
        except ValueError:  # the name that cannot exist
            self.send_error(404)
            return None

    def list_directory(self, path):
        # A folder with no index.html has no page: Pages answers 404, not a listing.
        self.send_error(404)
        return None

    def send_error(self, code, message=None, explain=None):
        page = os.path.join(ROOT, "404.html")
        if code != 404 or not os.path.isfile(page):
            return super().send_error(code, message, explain)
        with open(page, "rb") as f:
            body = f.read()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def log_message(self, format, *args):
        if os.environ.get("SERVE_QUIET") != "1":
            super().log_message(format, *args)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    prefix = sys.argv[2] if len(sys.argv) > 2 else "/"
    if not (prefix.startswith("/") and prefix.endswith("/")):
        sys.exit("the prefix starts and ends with a slash, such as /iknowaplace-landing/")
    Handler.prefix = prefix
    server = Server(("127.0.0.1", port), partial(Handler, directory=ROOT))
    print(f"http://localhost:{port}{prefix}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
