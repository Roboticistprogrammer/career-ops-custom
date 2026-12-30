// Runs each coding problem in Pyodide, the runtime the page uses: a correct
// solution must pass every test, or the problem can't be solved as written.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPyodide } from "pyodide";
import { PROBLEMS } from "../../../src/lib/practice/content.mjs";
import { HARNESS } from "../../../src/lib/practice/python-harness.mjs";

const SOLUTIONS = `
from collections import deque

def iou(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    shared = max(0, w) * max(0, h)
    area = lambda r: (r[2] - r[0]) * (r[3] - r[1])
    return shared / (area(a) + area(b) - shared)

def nms(boxes, scores, threshold):
    keep = []
    for i in sorted(range(len(boxes)), key=lambda i: -scores[i]):
        if all(iou(boxes[i], boxes[j]) <= threshold for j in keep):
            keep.append(i)
    return keep

def count_blobs(mask):
    left = {(r, c) for r, row in enumerate(mask) for c, v in enumerate(row) if v}
    blobs = 0
    while left:
        blobs += 1
        todo = [left.pop()]
        while todo:
            r, c = todo.pop()
            for n in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if n in left:
                    left.remove(n)
                    todo.append(n)
    return blobs

def conv2d(image, kernel):
    k, l = len(kernel), len(kernel[0])
    return [[sum(image[r + i][c + j] * kernel[i][j] for i in range(k) for j in range(l)) for c in range(len(image[0]) - l + 1)] for r in range(len(image) - k + 1)]

def kalman_step(x, p, z, q, r):
    p += q
    k = p / (p + r)
    return x + k * (z - x), (1 - k) * p

def shortest_path(grid, start, goal):
    todo, seen = deque([(tuple(start), 0)]), {tuple(start)}
    while todo:
        (r, c), d = todo.popleft()
        if [r, c] == list(goal):
            return d
        for n in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= n[0] < len(grid) and 0 <= n[1] < len(grid[0]) and not grid[n[0]][n[1]] and n not in seen:
                seen.add(n)
                todo.append((n, d + 1))
    return -1
`;

const py = await loadPyodide();
py.runPython(HARNESS);
const run = (problem, src) => JSON.parse(py.globals.get("_run_job")(JSON.stringify({ src, fn: problem.fn, tests: problem.tests })));
const iou = PROBLEMS.find((p) => p.id === "p-iou");

for (const problem of PROBLEMS) {
  test(`${problem.title}: a correct solution passes, the starting code does not`, () => {
    assert.deepEqual(run(problem, SOLUTIONS).filter((r) => !r.ok), []);
    assert.ok(run(problem, problem.starter).every((r) => !r.ok));
  });
}

test("a wrong answer shows what came back and what was printed", () => {
  const [first] = run(iou, "def iou(a, b):\n    print('hi')\n    return 0");
  assert.deepEqual(first, { ok: false, got: "0", error: "", printed: "hi\n" });
});

test("errors name the line, and a missing function is said plainly", () => {
  assert.match(run(iou, "def iou(a, b):\n    return a[9]")[0].error, /^line 2, in iou: IndexError/);
  assert.match(run(iou, "def iou(a, b)\n    pass")[0].error, /line 1: SyntaxError/);
  assert.equal(run(iou, "x = 1")[0].error, "Define a function called iou.");
  assert.match(run(iou, "import sys\nsys.exit()")[0].error, /SystemExit/);
});

test("a solution that changes its input doesn't spoil the next run", () => {
  const src = "def iou(a, b):\n    a.clear()\n    return 0";
  assert.deepEqual(run(iou, src), run(iou, src));
});
