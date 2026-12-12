/* ============================================================
   MediBot — arayüz, kaydırma koreografisi ve grafikler
   ============================================================ */

import { createScene } from "./scene.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Etiketler ---------- */

const PARTS = {
  esp32:  { pin: "GPIO",     text: "ESP32 DevKit" },
  lcd:    { pin: "21 / 22",  text: "16×2 I2C LCD" },
  buzzer: { pin: "27",       text: "Aktif buzzer" },
  leds:   { pin: "25 / 26",  text: "Mavi / Kırmızı LED" },
  ldr:    { pin: "34",       text: "LDR ışık sensörü" },
};

const labelLayer = document.getElementById("labels");
const labelEls = {};

Object.entries(PARTS).forEach(([id, info]) => {
  const el = document.createElement("div");
  el.className = "label";
  el.dataset.label = id;
  el.innerHTML = `<span class="label__dot"></span><span class="label__body"><b>${info.text}</b> · ${info.pin}</span>`;
  labelLayer.appendChild(el);
  labelEls[id] = el;
});

/* ---------- 3D sahne ---------- */

const canvas = document.getElementById("scene");
const sceneApi = createScene(canvas, labelEls);

/* ---------- Kaydırma koreografisi ---------- */

const sections = Array.from(document.querySelectorAll("[data-scene]"));
const progressBar = document.getElementById("progressBar");
let lastT = 0;

const smoothstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

function updateScroll() {
  const vh = window.innerHeight;
  const mid = vh * 0.5;
  let idx = 0;
  let local = 0;

  for (let i = 0; i < sections.length; i++) {
    const r = sections[i].getBoundingClientRect();
    if (mid >= r.top && mid < r.bottom) {
      idx = i;
      local = (mid - r.top) / Math.max(1, r.height);
      break;
    }
    if (mid >= r.bottom) {
      idx = i;
      local = 1;
    }
  }

  // t: bölüm indeksi + kenar geçişi.
  // Bölümün ortasında kamera SABİT kalır; sadece bölümün sonunda bir sonrakine kayar.
  const t = Math.min(sections.length - 1, idx + smoothstep(0.62, 0.97, local));
  lastT = t;

  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? window.scrollY / max : 0;
  if (progressBar) progressBar.style.width = `${(ratio * 100).toFixed(2)}%`;

  sceneApi?.setProgress(t);
  // Kurulum bölümünde gerçek telefon ekranları var; 3D kutu görünmesin.
  sceneApi?.setRigVisible(sections[idx]?.id !== "setup");
}

let ticking = false;
window.addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    updateScroll();
    ticking = false;
  });
}, { passive: true });

window.addEventListener("resize", updateScroll);
updateScroll();

/* ---------- Etiket görünürlüğü ---------- */

let hoveredPart = null;

// Etiketler yalnızca parça listesinde hover/focus olunca görünür.
sceneApi?.setLabels(false);

/* ---------- Parça listesi etkileşimi ---------- */

document.querySelectorAll(".part").forEach((part) => {
  const id = part.dataset.part;

  const enter = () => {
    hoveredPart = id;
    document.querySelectorAll(".part").forEach((p) => p.classList.toggle("is-active", p === part));
    Object.entries(labelEls).forEach(([k, el]) => el.classList.toggle("is-dim", k !== id));
    labelEls[id]?.classList.add("is-hot");
    // bölüm dışındaysa da ilgili etiketi göster
    sceneApi?.setLabelSolo(id);
  };
  const leave = () => {
    hoveredPart = null;
    part.classList.remove("is-active");
    Object.values(labelEls).forEach((el) => el.classList.remove("is-dim", "is-hot"));
  sceneApi?.setLabelSolo(null);
  };

  part.addEventListener("pointerenter", enter);
  part.addEventListener("pointerleave", leave);
  part.addEventListener("focus", enter);
  part.addEventListener("blur", leave);
});

/* ---------- Görünüşe göre yükselme ---------- */

const revealTargets = [
  ...document.querySelectorAll(".section__head, .card, .stat, .chart-card, .step, .setup__note, .setup__demo, .footer__inner > *"),
];

revealTargets.forEach((el, i) => {
  el.classList.add("reveal");
  if (el.classList.contains("card") || el.classList.contains("stat")) {
    el.dataset.delay = String((i % 4));
  }
});

const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    }
  });
}, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 });

revealTargets.forEach((el) => io.observe(el));

/* ---------- Nav aktif bölüm ---------- */

const navLinks = Array.from(document.querySelectorAll(".nav__links a"));
const navMap = navLinks.map((a) => ({ a, el: document.querySelector(a.getAttribute("href")) }));

const navIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navMap.forEach(({ a, el }) => {
      if (el === e.target) a.style.color = "var(--ink)";
      else a.style.color = "";
    });
  });
}, { threshold: 0.4 });

navMap.forEach(({ el }) => el && navIO.observe(el));

/* ---------- Sürükle ipucu ---------- */

const hint = document.querySelector(".hero__hint");
if (hint && canvas) {
  const hide = () => hint.classList.add("is-hidden");
  canvas.addEventListener("pointerdown", hide, { once: true });
  setTimeout(hide, 9000);
}

/* ---------- Kurulum: gerçek uygulama ekranları ---------- */

const setupSection = document.getElementById("setup");
const setupSteps = Array.from(document.querySelectorAll("#setupSteps .step"));
const setupImgs = Array.from(document.querySelectorAll("#setupScreens img"));
const setupCap = document.getElementById("setupCap");

if (setupSteps.length && setupImgs.length) {
  let shotIdx = 0;
  let autoTimer = null;
  let userTook = false;

  const setShot = (i) => {
    if (i === shotIdx || !setupSteps[i]) return;
    shotIdx = i;
    setupSteps.forEach((el, n) => {
      el.classList.toggle("is-active", n === i);
      el.setAttribute("aria-current", n === i ? "step" : "false");
    });
    setupImgs.forEach((img, n) => img.classList.toggle("is-on", n === i));
    if (setupCap) {
      setupCap.style.opacity = "0";
      setTimeout(() => {
        setupCap.textContent = setupSteps[i].dataset.cap || "";
        setupCap.style.opacity = "1";
      }, 180);
    }
  };

  const stopAuto = () => {
    userTook = true;
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
  };

  setupSteps.forEach((el, i) => {
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    const go = () => {
      stopAuto();
      setShot(i);
    };
    el.addEventListener("click", go);
    el.addEventListener("pointerenter", () => {
      stopAuto();
      setShot(i);
    });
    el.addEventListener("focus", go);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        go();
      }
    });
  });

  // İlk kareyi hazır tut; diğerleri bölüm görününce yüklensin.
  const order = [0, 1, 2, 3, 4];
  let autoIdx = 0;

  const startAuto = () => {
    if (userTook || autoTimer || document.hidden) return;
    autoTimer = setInterval(() => {
      autoIdx = (autoIdx + 1) % order.length;
      setShot(order[autoIdx]);
    }, 3800);
  };

  if (setupSection) {
    const shotIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          setupImgs.forEach((img) => { img.loading = "eager"; });
          startAuto();
        } else if (autoTimer) {
          clearInterval(autoTimer);
          autoTimer = null;
        }
      });
    }, { threshold: 0.25 });
    shotIO.observe(setupSection);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (autoTimer) clearInterval(autoTimer);
      autoTimer = null;
    }
  });
}

/* ---------- Grafikler ---------- */

const LAYER_DATA = [
  { label: "ESP32 firmware", value: 11, color: "#ffb56b" },
  { label: "Android uygulama", value: 10, color: "#3ff0c4" },
  { label: "Web sitesi", value: 9, color: "#c0d46a" },
  { label: "BLE / haberleşme", value: 6, color: "#7b93ff" },
  { label: "Geliştirme aracı", value: 6, color: "#5f7480" },
];

const TIMELINE = {
  labels: ["04.12", "06.12", "08.12", "10.12", "12.12"],
  opened: [2, 9, 20, 32, 42],
  resolved: [0, 4, 14, 27, 38],
};

function initCharts() {
  if (!window.Chart) return;

  Chart.defaults.font.family = "Sora, system-ui, sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = "#8ba1ab";

  const tooltip = {
    backgroundColor: "rgba(6,14,17,0.95)",
    borderColor: "rgba(63,240,196,0.25)",
    borderWidth: 1,
    titleColor: "#eaf3f6",
    bodyColor: "#c3d4db",
    padding: 12,
    cornerRadius: 10,
    displayColors: true,
    boxWidth: 8,
    boxHeight: 8,
    usePointStyle: true,
  };

  /* --- pasta --- */
  const pie = document.getElementById("chartLayer");
  if (pie) {
    const ctx = pie.getContext("2d");
    new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: LAYER_DATA.map((d) => d.label),
        datasets: [{
          data: LAYER_DATA.map((d) => d.value),
          backgroundColor: LAYER_DATA.map((d) => d.color),
          hoverBackgroundColor: LAYER_DATA.map((d) => d.color),
          borderColor: "rgba(5,8,12,0.9)",
          borderWidth: 3,
          hoverOffset: 8,
          spacing: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        animation: { animateRotate: true, duration: 1200, easing: "easeOutQuart" },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              boxWidth: 8, boxHeight: 8, usePointStyle: true, pointStyle: "circle",
              padding: 16, color: "#c3d4db",
              font: { size: 11.5 },
            },
          },
          tooltip: {
            ...tooltip,
            callbacks: {
              label: (c) => ` ${c.label}: ${c.parsed} kayıt`,
            },
          },
        },
      },
      plugins: [{
        id: "centerText",
        afterDraw(chart) {
          const { ctx, chartArea } = chart;
          if (!chartArea) return;
          const cx = (chartArea.left + chartArea.right) / 2;
          const cy = (chartArea.top + chartArea.bottom) / 2;
          ctx.save();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#eaf3f6";
          ctx.font = "600 34px Sora, sans-serif";
          ctx.fillText("42", cx, cy - 10);
          ctx.fillStyle = "#5f7480";
          ctx.font = "500 10px 'IBM Plex Mono', monospace";
          ctx.fillText("KAYIT", cx, cy + 16);
          ctx.restore();
        },
      }],
    });
  }

  /* --- çizgi --- */
  const line = document.getElementById("chartTimeline");
  if (line) {
    const ctx = line.getContext("2d");
    const gradOpen = ctx.createLinearGradient(0, 0, 0, 300);
    gradOpen.addColorStop(0, "rgba(123,147,255,0.28)");
    gradOpen.addColorStop(1, "rgba(123,147,255,0)");
    const gradRes = ctx.createLinearGradient(0, 0, 0, 300);
    gradRes.addColorStop(0, "rgba(63,240,196,0.30)");
    gradRes.addColorStop(1, "rgba(63,240,196,0)");

    new Chart(ctx, {
      type: "line",
      data: {
        labels: TIMELINE.labels,
        datasets: [
          {
            label: "Açılan hata (kümülatif)",
            data: TIMELINE.opened,
            borderColor: "#7b93ff",
            backgroundColor: gradOpen,
            borderWidth: 2,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: "#7b93ff",
            pointHoverBorderColor: "#05080c",
            pointHoverBorderWidth: 2,
          },
          {
            label: "Çözülen hata (kümülatif)",
            data: TIMELINE.resolved,
            borderColor: "#3ff0c4",
            backgroundColor: gradRes,
            borderWidth: 2,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: "#3ff0c4",
            pointHoverBorderColor: "#05080c",
            pointHoverBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        animation: { duration: 1400, easing: "easeOutQuart" },
        scales: {
          x: {
            grid: { color: "rgba(140,210,200,0.06)", drawTicks: false },
            border: { display: false },
            ticks: { color: "#5f7480", font: { family: "IBM Plex Mono", size: 10.5 }, padding: 8 },
          },
          y: {
            min: 0,
            max: 45,
            grid: { color: "rgba(140,210,200,0.06)", drawTicks: false },
            border: { display: false },
            ticks: {
              stepSize: 15, color: "#5f7480",
              font: { family: "IBM Plex Mono", size: 10.5 }, padding: 8,
            },
          },
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              boxWidth: 8, boxHeight: 8, usePointStyle: true, pointStyle: "circle",
              padding: 16, color: "#c3d4db", font: { size: 11.5 },
            },
          },
          tooltip,
        },
      },
    });
  }
}

/* Grafikler görününce başlat */

const chartSection = document.getElementById("errors");
if (chartSection) {
  const chartIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        initCharts();
        chartIO.disconnect();
      }
    });
  }, { threshold: 0.18 });
  chartIO.observe(chartSection);
}

/* ---------- Küçük dokunuşlar ---------- */

// Logo/bağlantı tıklamalarında yumuşak kaydırma (Safari yedeği)
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  });
});
