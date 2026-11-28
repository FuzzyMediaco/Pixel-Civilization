// Run against a production build with a fresh browser profile.
import assert from "node:assert/strict";
import { chromium } from "./ui-lib.mjs";

const origin = process.argv[2] ?? "http://127.0.0.1:5376";
const assets = ["opening/title.webp", "opening/island.webp", "opening/island.json", "opening/house.json"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  // Installing from another page proves that the first opening can work offline.
  await page.goto(new URL("/account-deletion.html", origin).href);
  await page.evaluate(() => navigator.serviceWorker.register("/sw.js"));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 60000 });
  const manifest = await (await context.request.get(new URL("/offline-index.json", origin).href)).json();
  await context.setOffline(true);
  const served = new Set();
  page.on("response", response => {
    if (response.fromServiceWorker()) served.add(new URL(response.url()).pathname);
  });
  for (const file of assets) {
    const digest = await page.evaluate(async path => {
      const response = await fetch("/" + path);
      if (!response.ok) throw Error("Offline asset request failed: " + path);
      const sha = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
      return [...new Uint8Array(sha)].map(b => b.toString(16).padStart(2, "0")).join("");
    }, file);
    assert.equal(digest, manifest.files.find(entry => entry.path === file)?.sha256, file);
    assert.ok(served.has("/" + file), "The service worker must serve " + file);
  }
  console.log("Opening title, island, and animation data match the installed offline edition.");
} finally {
  await browser.close();
}
