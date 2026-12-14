const { openBrowser } = require("@remotion/renderer");

(async () => {
  const url = process.argv[2];
  const width = Number(process.argv[3] || 390);
  const browser = await openBrowser("chrome", {
    browserExecutable: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  });
  const page = await browser.newPage({ context: null, logLevel: "error" });
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  await page.goto({ url, timeout: 30000 });
  await new Promise((r) => setTimeout(r, 1200));
  const res = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5)) {
        const st = getComputedStyle(el);
        bad.push({
          tag: el.tagName.toLowerCase(),
          cls: el.className && String(el.className).slice(0, 50),
          left: Math.round(r.left),
          right: Math.round(r.right),
          w: Math.round(r.width),
          pos: st.position,
          ov: st.overflowX,
        });
      }
    });
    return {
      vw,
      scrollW: document.documentElement.scrollWidth,
      bodyScrollW: document.body.scrollWidth,
      count: bad.length,
      worst: bad.sort((a, b) => b.right - a.right).slice(0, 14),
    };
  });
  console.log(JSON.stringify(res, null, 2));
  await browser.close({ silent: true });
})();
