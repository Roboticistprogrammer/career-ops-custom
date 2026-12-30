// The Python side of the coding problems. Runs inside Pyodide in a browser
// worker, never on the server: the user's code can't reach their files.

export const HARNESS = `
import contextlib, copy, io, json, math, traceback

def _same(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return len(a) == len(b) and all(_same(x, y) for x, y in zip(a, b))
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-6)
    return a == b

def _error():
    lines = traceback.format_exc().strip().splitlines()
    where = [l.strip() for l in lines if '"your code"' in l]
    return (where[-1].split(", ", 1)[1] + ": " if where else "") + lines[-1]

def _run(src, fn, tests):
    def all_failed(error):
        return [dict(ok=False, got="", error=error, printed="") for _ in tests]
    space = {"__name__": "__main__"}
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(src, "your code", "exec"), space)
    except BaseException:
        return all_failed(_error())
    target = space.get(fn)
    if not callable(target):
        return all_failed(f"Define a function called {fn}.")
    out = []
    for t in tests:
        buf = io.StringIO()
        try:
            with contextlib.redirect_stdout(buf):
                got = target(*copy.deepcopy(t["args"]))
            out.append(dict(ok=bool(_same(got, t["want"])), got=repr(got)[:2000], error="", printed=buf.getvalue()[:2000]))
        except BaseException:
            out.append(dict(ok=False, got="", error=_error(), printed=buf.getvalue()[:2000]))
    return out

def _run_job(job):
    j = json.loads(job)
    return json.dumps(_run(j["src"], j["fn"], j["tests"]))
`;

/** The worker's source. `base` is the absolute URL the Pyodide files are served from. */
export const workerSource = (base) => `
import { loadPyodide } from ${JSON.stringify(`${base}pyodide.mjs`)};
try {
  const py = await loadPyodide({ indexURL: ${JSON.stringify(base)} });
  py.runPython(${JSON.stringify(HARNESS)});
  const runJob = py.globals.get("_run_job");
  self.onmessage = ({ data }) => postMessage({ results: JSON.parse(runJob(JSON.stringify(data))) });
  postMessage({ ready: true });
} catch (e) {
  postMessage({ error: String(e) });
}`;
