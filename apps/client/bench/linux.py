"""Run a frozen WebView benchmark through the extracted Linux play.sh host."""
import json
import os
import signal
import subprocess
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


def run(host, fixture):
    finished = threading.Event()
    result = {}

    class Test(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=fixture, **kwargs)

        def do_GET(self):
            if self.path != '/ready':
                return super().do_GET()
            self.send_response(200)
            self.end_headers()

        def do_POST(self):
            if self.path != '/result':
                return self.send_error(404)
            result.update(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
            self.send_response(200)
            self.end_headers()
            finished.set()

    with ThreadingHTTPServer(('127.0.0.1', 0), Test) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        process = subprocess.Popen(['./play.sh'], cwd=host, start_new_session=True,
                                   env={**os.environ, 'SOULS_PORT':str(server.server_port)},
                                   stdout=sys.stderr)
        try:
            if not finished.wait(80):
                raise RuntimeError('CEF did not return a benchmark report')
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
                process.wait(timeout=5)
            server.shutdown()
    if 'error' in result:
        raise RuntimeError(result['error'])
    return result


if __name__ == '__main__':
    print(json.dumps(run(Path(sys.argv[1]), Path(sys.argv[2]))))
