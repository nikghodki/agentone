import { _electron } from "playwright-core";
import * as path from "path";
import * as fs from "fs";

const APP_DIR = "/Users/nikhil/workspace/flashlearn";
const SHOT_DIR = "/tmp/agentone-shots";
fs.mkdirSync(SHOT_DIR, { recursive: true });

// Strip ELECTRON_RUN_AS_NODE so the child runs as Electron, not plain Node.
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const app = await _electron.launch({
  executablePath: path.join(
    APP_DIR,
    "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
  ),
  args: [APP_DIR, "--window-size=1440,900"],
  env,
  timeout: 45000,
});

const page = await app.firstWindow();
await page.setViewportSize({ width: 1440, height: 900 });

const base = "file:///Users/nikhil/workspace/flashlearn/dist/renderer/index.html";

async function shot(name, query) {
  const url = query ? `${base}?${query}` : base;
  await page.goto(url);
  await page.waitForTimeout(1500); // React mount + data effects settle
  const file = path.join(SHOT_DIR, `${name}.png`);
  await page.screenshot({ path: file });
  const text = await page.evaluate(() => document.body.innerText.slice(0, 140));
  console.log(`${name} -> ${file}\n   text: ${JSON.stringify(text)}`);
}

// Onboarding wizard steps
await shot("01-wizard-framework", "v=wizard&step=framework");
await shot("02-wizard-model-location", "v=wizard&step=model-location");
await shot("03-wizard-model-local", "v=wizard&step=model-local");
await shot("04-wizard-model-cloud", "v=wizard&step=model-cloud");

// Main surfaces
await shot("05-task", "v=task");
await shot("06-use-cases", "v=use-cases");
await shot("07-channels", "v=channels");
await shot("08-capabilities", "v=capabilities");
await shot("09-settings", "v=settings");

// Use-case builder interaction: pick "Research a topic", fill a field, show prompt preview
{
  await page.goto(`${base}?v=use-cases`);
  await page.waitForTimeout(1200);
  const clicked = await page.evaluate(() => {
    const els = [...document.querySelectorAll("button, [role='button'], .cursor-pointer")];
    const el = els.find((e) => e.textContent?.includes("Research a topic"));
    if (!el) return "NOT_FOUND";
    el.click();
    return "OK";
  });
  console.log("pick use case:", clicked);
  await page.waitForTimeout(600);
  const filled = await page.evaluate(() => {
    const ta = document.querySelector("textarea") || document.querySelector("input");
    if (!ta) return "NO_FIELD";
    const proto =
      ta.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(ta, "Agent-based software engineering");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    return "OK";
  });
  console.log("fill field:", filled);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOT_DIR, "10-use-case-built.png") });
  console.log("10-use-case-built -> /tmp/agentone-shots/10-use-case-built.png");
}

await app.close();
console.log("done");
