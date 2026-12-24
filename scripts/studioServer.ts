/**
 * Starts the built server (dist/server.cjs) with a database in memory, for the checks that go through it.
 * It can't reach the live database, Square or any mailbox: see memoryServer.cjs. Run `npm run build` first.
 */
import assert from "assert";
import { fork } from "child_process";
import { createHmac } from "crypto";
import fs from "fs";
import { createRequire } from "module";
import os from "os";
import path from "path";

const PIN = "24681357";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * `settings` are extra environment settings, such as a made-up Square token to switch card payments on. `files` are
 * there when the server starts, by their place in its folder, such as "dist/assets/page.js".
 */
export async function startStudioServer(port: number, settings: Record<string, string> = {}, files: Record<string, string> = {}) {
  const root = process.cwd();
  const base = `http://127.0.0.1:${port}`;
  // An empty folder of its own: no settings for the live database in it, and the server's own copy goes here.
  const room = fs.mkdtempSync(path.join(os.tmpdir(), "studio-server-"));
  for (const [at, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(room, at)), { recursive: true });
    fs.writeFileSync(path.join(room, at), content);
  }
  const server = fork(path.join(root, "dist/server.cjs"), [], {
    cwd: room,
    execArgv: ["--require", createRequire(import.meta.url).resolve("tsx/cjs"), "--require", path.join(root, "scripts/memoryServer.cjs")],
    env: { PATH: process.env.PATH, NODE_ENV: "production", PORT: String(port), ADMIN_PIN: PIN, GOOGLE_CLOUD_PROJECT: "checks", METADATA_SERVER_DETECTION: "none", ...settings },
    silent: true
  });
  let log = "";
  server.stdout?.on("data", (chunk) => { log += chunk; });
  server.stderr?.on("data", (chunk) => { log += chunk; });
  // Once the server is gone nothing answers any more, and a check would end quietly, as if all was well.
  let ending = false;
  server.on("exit", (code, signal) => {
    if (ending) return;
    console.error(`The test server stopped by itself (${signal || code}).\n${log.slice(-1500)}`);
    process.exit(1);
  });

  /** Fills, breaks or looks into the server's database: see scripts/memoryServer.cjs. */
  let asked = 0;
  const waiting = new Map<number, (answer: any) => void>();
  server.on("message", ({ id, answer }: any) => {
    waiting.get(id)?.(answer);
    waiting.delete(id);
  });
  const tell = (message: Record<string, unknown>) =>
    new Promise<any>((resolve) => {
      const id = ++asked;
      waiting.set(id, resolve);
      server.send({ id, ...message });
    });

  const send = async (method: string, at: string, body: unknown, headers: Record<string, string>) => {
    const reply = await fetch(`${base}${at}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000)
    }).catch((error) => {
      throw new Error(`${method} ${at} was not answered: ${error.message}`);
    });
    return { status: reply.status, body: (await reply.json().catch(() => ({}))) as any };
  };
  let token = "";
  /** Asks as the studio. */
  const ask = (method: string, at: string, body?: unknown) => send(method, at, body, token ? { Authorization: `Bearer ${token}` } : {});
  /** Asks as a customer: not signed in, and each time from another address, so the site's limits don't get in the way. */
  let customers = 0;
  const askAsCustomer = (method: string, at: string, body?: unknown) => send(method, at, body, { "X-Forwarded-For": `10.0.${++customers >> 8}.${customers & 255}` });

  const signIn = async () => {
    token = (await ask("POST", "/api/admin/login", { pin: PIN })).body.token;
    assert.ok(token, "signed in to the test server");
  };

  const stop = () => {
    ending = true;
    server.kill();
    fs.rmSync(room, { recursive: true, force: true });
  };

  try {
    for (let tries = 0; !(await fetch(`${base}/api/health`).then((reply) => reply.ok, () => false)); tries++) {
      assert.ok(tries < 120, "the server did not start");
      await wait(250);
    }
    await signIn();
  } catch (error) {
    stop();
    throw new Error(`${error}\n${log.slice(-1500)}`);
  }

  return {
    base,
    ask,
    askAsCustomer,
    /** Signs in to the studio again. It is needed once the clock is moved by more than the 12 hours a sign-in lasts. */
    signIn,
    tell,
    /** What is saved under a path such as "materials/navy". */
    saved: (at: string) => tell({ saved: at }),
    /** Sends word of a payment the way Square does: signed. Square sends it again until the answer is 200. */
    notice: async (payment: any, type = "payment.updated"): Promise<number> => {
      const at = "/api/square/webhook";
      const body = { type, data: { object: { payment } } };
      const signature = createHmac("sha256", settings.SQUARE_WEBHOOK_SIGNATURE_KEY).update(base + at).update(JSON.stringify(body)).digest("base64");
      return (await send("POST", at, body, { "x-square-hmacsha256-signature": signature })).status;
    },
    /** Waits until the customer's email is out and noted on their order, which can come after the answer. */
    emailed: async (orderId: string): Promise<boolean> => {
      for (let tries = 0; tries < 200; tries++, await wait(10)) if ((await tell({ saved: `orders/${orderId}` }))?.messages?.length) return true;
      return false;
    },
    /** Every path of a collection that holds something. */
    paths: async (collection: string): Promise<string[]> => (await tell({ paths: true })).filter((at: string) => at.startsWith(`${collection}/`)),
    /** The copy of the records that the server keeps for itself, as it was last written down. */
    ownCopy: () => fs.readFileSync(path.join(room, "data/database.json"), "utf8"),
    /** The first line with these words that the server wrote down, or an empty one. */
    logged: async (words: string): Promise<string> => {
      const find = () => log.split("\n").find((line) => line.includes(words)) || "";
      for (let tries = 0; tries < 40 && !find(); tries++) await wait(25);
      return find();
    },
    /** The end of what the server wrote down, to show when a check fails. */
    log: () => log.slice(-1500),
    stop
  };
}
