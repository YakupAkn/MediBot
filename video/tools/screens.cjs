const puppeteer = require("puppeteer-core");
const path = require("path");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SCREENS = ["device", "meds", "alarms", "ring", "scan", "wifi", "done", "pop", "taken"];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--hide-scrollbars", "--disable-gpu", "--no-sandbox"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 360, height: 800, deviceScaleFactor: 2 });

  const base = "file:///" + path.resolve("screens/screens.html").replace(/\\/g, "/");

  for (const name of SCREENS) {
    await page.goto(`${base}?s=${name}`, { waitUntil: "networkidle0", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 350));
    const out = path.resolve(`public/screens/${name}.png`);
    await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 360, height: 800 } });
    console.log(name, "ok");
  }

  await browser.close();
})().catch((e) => {
  console.error("HATA", e.message);
  process.exit(1);
});
