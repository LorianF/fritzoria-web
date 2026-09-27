import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";

test("production HTML includes Fritzoria metadata without a development marker", async () => {
  const base = "http://127.0.0.1:5178";
  const server = spawn(process.execPath, [
    "node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "5178",
  ], { stdio: "ignore", windowsHide: true });
  try {
    let response;
    for (let attempt = 0; attempt < 60; attempt++) {
      try { response = await fetch(base); break; } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(response, "Production server did not start");
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<title>Fritzoria/);
    assert.doesNotMatch(html, /name="codex-preview"/);
  } finally {
    server.kill();
  }
});
