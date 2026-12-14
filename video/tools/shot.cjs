const puppeteer = require("puppeteer-core");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

(async () => {
  const url = process.argv[2];
  const width = Number(process.argv[3] || 390);
  const height = Number(process.argv[4] || 1400);
  const out = process.argv[5];
  const full = process.argv[6] !== "viewport";

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--hide-scrollbars", "--disable-gpu", "--no-sandbox"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: "networkidle0", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 700));

  const res = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width > 0 && r.right > vw + 1 && st.overflowX === "visible") {
        bad.push({ tag: el.tagName.toLowerCase(), cls: String(el.className || "").slice(0, 40), right: Math.round(r.right) });
      }
    });
    return {
      vw,
      scrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      overflowCount: bad.length,
      worst: bad.sort((a, b) => b.right - a.right).slice(0, 8),
    };
  });
  console.log(JSON.stringify(res));

  if (out) await page.screenshot({ path: out, fullPage: full });
  await browser.close();
})().catch((e) => {
  console.error("HATA", e.message);
  process.exit(1);
});
