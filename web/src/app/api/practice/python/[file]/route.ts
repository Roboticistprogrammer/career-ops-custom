import fs from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The Python runtime for the coding problems (Pyodide), from node_modules, so
// practising needs no network. Only these files: nothing else in the package,
// and no path from the request.
const FILES: Record<string, string> = {
  "pyodide.mjs": "text/javascript",
  "pyodide.asm.mjs": "text/javascript",
  "pyodide.asm.wasm": "application/wasm",
  "python_stdlib.zip": "application/zip",
  "pyodide-lock.json": "application/json",
};

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!Object.hasOwn(FILES, file)) return new Response("not found", { status: 404 });
  try {
    const bytes = await fs.readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules", "pyodide", file));
    return new Response(new Uint8Array(bytes), { headers: { "content-type": FILES[file], "cache-control": "no-store" } });
  } catch {
    return new Response("not found", { status: 404 });
  }
}
