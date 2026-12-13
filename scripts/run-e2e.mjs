import { spawn } from "node:child_process";
import { createServer } from "node:net";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

const baseURL = process.env.BASE_URL;
const isLocal = !baseURL || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(baseURL);

if (isLocal) {
  if (!baseURL) {
    const port = await getFreePort();
    process.env.BASE_URL = `http://127.0.0.1:${port}`;
  }
  process.env.PORT = new URL(process.env.BASE_URL).port || "4173";
}

const child = spawn("npx", ["playwright", "test"], {
  stdio: "inherit",
  env: process.env,
  shell: process.platform === "win32",
});

child.on("error", (error) => {
  console.error("Unable to start Playwright:", error);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) process.exit(1);
  process.exit(code ?? 1);
});