import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const output = resolve(root, "dist");
await mkdir(output, { recursive: true });
for (const file of ["index.html", "styles.css"]) {
  await copyFile(resolve(root, file), resolve(output, file));
}
const app = await readFile(resolve(root, "app.js"), "utf8");
const desktopConfig = 'window.MMVR_API_BASE_URL = "https://mmvr-eight.vercel.app";\\n';
await writeFile(resolve(output, "app.js"), desktopConfig + app, "utf8");
console.log("Prepared MMVR desktop frontend with hosted API connection in dist/");
