import puppeteer from "puppeteer-core";
import fs from "fs";
import path from "path";

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outputDir = path.resolve("..", "screenshots");

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

async function capture() {
  console.log("Launching Chrome at:", chromePath);
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1540, height: 960 });

  console.log("Navigating to http://localhost:3000...");
  await page.goto("http://localhost:3000", { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 2000));

  // 1. Data Universe
  console.log("Capturing 01_data_universe.png...");
  await page.screenshot({ path: path.join(outputDir, "01_data_universe.png") });

  // 2. Statistical Lab
  console.log("Capturing 02_statistical_lab.png...");
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const btn = btns.find(b => b.innerText.includes("2. Statistical Lab"));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outputDir, "02_statistical_lab.png") });

  // 3. Discovery Engine
  console.log("Capturing 03_discovery_engine.png...");
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const btn = btns.find(b => b.innerText.includes("3. Discovery Engine"));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outputDir, "03_discovery_engine.png") });

  // 4. Scenario Lab
  console.log("Capturing 04_scenario_lab.png...");
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const btn = btns.find(b => b.innerText.includes("4. Scenario Lab"));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outputDir, "04_scenario_lab.png") });

  // 5. AI Assistant
  console.log("Capturing 05_ai_assistant.png...");
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const btn = btns.find(b => b.innerText.includes("5. AI Assistant"));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outputDir, "05_ai_assistant.png") });

  await browser.close();
  console.log("All 5 Engine Screenshots captured successfully!");
}

capture().catch(err => {
  console.error("Capture failed:", err);
  process.exit(1);
});
