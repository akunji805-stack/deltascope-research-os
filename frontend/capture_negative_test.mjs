import puppeteer from "puppeteer-core";
import path from "path";

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outputDir = path.resolve("..", "screenshots");

async function capture() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1540, height: 960 });
  await page.goto("http://localhost:3000", { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1500));

  // Go to Tab 5
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const btn = btns.find(b => b.innerText.includes("5. AI Assistant"));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 1000));

  // Click "4. Negative Anti-Hallucination Audit"
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const btn = btns.find(b => b.innerText.includes("4. Negative Anti-Hallucination Audit"));
    if (btn) btn.click();
  });
  await new Promise(r => setTimeout(r, 1500));

  await page.screenshot({ path: path.join(outputDir, "05_ai_assistant_negative_test.png") });
  await browser.close();
  console.log("Captured 05_ai_assistant_negative_test.png successfully!");
}

capture().catch(err => {
  console.error("Failed:", err);
  process.exit(1);
});
