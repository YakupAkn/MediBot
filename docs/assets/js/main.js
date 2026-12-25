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

if (labelLayer) {
  Object.entries(PARTS).forEach(([id, info]) => {
    const el = document.createElement("div");
    el.className = "label";
    el.dataset.label = id;
    el.innerHTML = `<span class="label__dot"></span><span class="label__body"><b>${info.text}</b> · ${info.pin}</span>`;
    labelLayer.appendChild(el);
    labelEls[id] = el;
  });
}

/* ---------- 3D sahne ---------- */

// WebGL yoksa (eski cihaz, kapalı donanım hızlandırma) sahne kurulamaz;
// bu durumda sayfanın geri kalanı (menü, sürüm penceresi, kurulum) çalışmaya devam etmeli.
const canvas = document.getElementById("scene");
let sceneApi = null;
try {
  sceneApi = createScene(canvas, labelEls);
} catch (err) {
  console.warn("[MediBot] 3D sahne kurulamadı:", err);
  canvas?.classList.add("is-off");
}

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
  // Kurulum bölümünde gerçek telefon ekranları, filmler bölümünde video var;
  // bu iki bölümde 3D kutu görünmesin.
  const sceneId = sections[idx]?.id;
  sceneApi?.setRigVisible(sceneId !== "setup" && sceneId !== "films");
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
let activePartEl = null;

// Seçimi tamamen kapat: etiket, vurgu ve 3D ışık.
function clearHover() {
  if (!hoveredPart && !activePartEl) return;
  hoveredPart = null;
  activePartEl?.classList.remove("is-active");
  activePartEl = null;
  Object.values(labelEls).forEach((el) => el.classList.remove("is-dim", "is-hot", "is-on"));
  sceneApi?.setLabelSolo(null);
}

// Etiketler yalnızca parça listesinde hover/focus olunca görünür.
sceneApi?.setLabels(false);

/* ---------- Parça listesi etkileşimi ---------- */

document.querySelectorAll(".part").forEach((part) => {
  const id = part.dataset.part;

  const enter = () => {
    hoveredPart = id;
    activePartEl = part;
    document.querySelectorAll(".part").forEach((p) => p.classList.toggle("is-active", p === part));
    Object.entries(labelEls).forEach(([k, el]) => el.classList.toggle("is-dim", k !== id));
    labelEls[id]?.classList.add("is-hot");
    // bölüm dışındaysa da ilgili etiketi göster
    sceneApi?.setLabelSolo(id);
  };
  const leave = () => {
    clearHover();
  };

  part.addEventListener("pointerenter", enter);
  part.addEventListener("pointerleave", leave);
  part.addEventListener("focus", enter);
  part.addEventListener("blur", leave);
});

// Fare bırakılınca, pencere odağı kaybolunca veya sayfa kaydırılınca seçimi kapat.
window.addEventListener("pointerup", () => clearHover(), { passive: true });
window.addEventListener("blur", () => clearHover());
document.addEventListener("pointerleave", () => clearHover());
window.addEventListener("scroll", () => clearHover(), { passive: true });

/* ---------- Görünüşe göre yükselme ---------- */

const revealTargets = [
  ...document.querySelectorAll(".section__head, .card, .film, .stat, .chart-card, .step, .setup__note, .setup__demo, .footer__inner > *"),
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
// Yalnızca sayfa içi bağlantılar (#bolum) izlenir. "./diagram.html" gibi bir
// adres querySelector'a verilince SyntaxError atıp bu noktadan sonraki tüm
// betiği (sürüm penceresi, kurulum demosu, /health) öldürüyordu.
const navMap = navLinks
  .filter((a) => (a.getAttribute("href") || "").startsWith("#"))
  .map((a) => ({ a, el: document.querySelector(a.getAttribute("href")) }))
  .filter((item) => item.el);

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

/* ---------- Kurulum: canlı uygulama + yerden kalkan telefon ---------- */

const setupDemo = document.getElementById("setupDemo");
const setupSection = document.getElementById("setup");
const setupSteps = Array.from(document.querySelectorAll("#setupSteps .step"));
const setupScr = Array.from(document.querySelectorAll("#setupDemo .scr"));
const setupCap = document.getElementById("setupCap");
const popCells = Array.from(document.querySelectorAll("#popBox i"));
const popOk = document.getElementById("popOk");
const popBtn = document.getElementById("popBtn");
const wifiRows = Array.from(document.querySelectorAll("#wifiList li"));
const wifiPwd = document.querySelector("#wifiPwd i");
const wifiBtn = document.getElementById("wifiBtn");

const POP_CODE = "UTM6382B";
const WIFI_PASS = "e9euXk7xFYCA";
const DUR = [3800, 4600, 5600, 4200, 4600];

if (setupScr.length) {
  let idx = 0;
  let timers = [];
  let autoTimer = null;

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const later = (fn, ms) => {
    timers.push(setTimeout(fn, ms));
  };

  const resetPop = () => {
    popCells.forEach((c) => {
      c.textContent = "";
      c.classList.remove("is-fill", "is-cursor");
    });
    popOk?.classList.remove("is-on");
  };

  const typePop = () => {
    popCells.forEach((c, n) => {
      later(() => {
        c.textContent = POP_CODE[n];
        c.classList.add("is-fill");
        popCells.forEach((x) => x.classList.remove("is-cursor"));
        if (n < POP_CODE.length - 1) c.classList.add("is-cursor");
      }, 380 + n * 135);
    });
    later(() => {
      popCells.forEach((c) => c.classList.remove("is-cursor"));
      popOk?.classList.add("is-on");
      popBtn?.classList.add("is-press");
      later(() => popBtn?.classList.remove("is-press"), 420);
    }, 380 + POP_CODE.length * 135 + 260);
  };

  const resetWifi = () => {
    wifiRows.forEach((r) => r.classList.remove("is-sel"));
    if (wifiPwd) wifiPwd.textContent = "";
    wifiBtn?.classList.remove("is-press");
  };

  const animateWifi = () => {
    later(() => wifiRows[0]?.classList.add("is-sel"), 950);
    later(() => {
      if (!wifiPwd) return;
      for (let n = 1; n <= WIFI_PASS.length; n++) {
        later(() => { wifiPwd.textContent = "•".repeat(n); }, (n - 1) * 85);
      }
    }, 1550);
    later(() => {
      wifiBtn?.classList.add("is-press");
      later(() => wifiBtn?.classList.remove("is-press"), 460);
    }, 1550 + WIFI_PASS.length * 85 + 320);
  };

  const setScreen = (i) => {
    idx = i;
    clearTimers();
    setupScr.forEach((el, n) => el.classList.toggle("is-on", n === i));
    setupSteps.forEach((el, n) => {
      el.classList.toggle("is-active", n === i);
      el.setAttribute("aria-current", n === i ? "step" : "false");
    });
    if (setupCap) {
      setupCap.style.opacity = "0";
      later(() => {
        setupCap.textContent = setupSteps[i]?.dataset.cap || "";
        setupCap.style.opacity = "1";
      }, 160);
    }
    if (i === 1) { resetPop(); typePop(); }
    if (i === 2) { resetWifi(); animateWifi(); }
    scheduleNext();
  };

  const scheduleNext = () => {
    clearTimeout(autoTimer);
    if (document.hidden) return;
    autoTimer = setTimeout(() => setScreen((idx + 1) % setupScr.length), DUR[idx] || 4200);
  };

  setupSteps.forEach((el, i) => {
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    const go = (e) => {
      e.preventDefault();
      setScreen(i);
    };
    el.addEventListener("click", go);
    el.addEventListener("focus", () => setScreen(i));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") go(e);
    });
  });

  // ekran görünür olunca animasyonları duraklat / devam et
  if (setupDemo) {
    const demoIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          setScreen(idx);
        } else {
          clearTimeout(autoTimer);
          autoTimer = null;
          clearTimers();
        }
      });
    }, { threshold: 0.15 });
    demoIO.observe(setupDemo);
  }

  // telefon: yerdeyken ekranı yere bakar, bölüm görünür olunca kalkar.
  // Gözlemlenen eleman #setupDemo: bölümün kendisi viewport'tan çok uzun olduğu için
  // threshold 0.25 hiç yakalanmıyordu (telefon yatık kalıyordu).
  if (setupDemo) {
    const riseIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        setupDemo.classList.toggle("is-live", e.isIntersecting && e.intersectionRatio > 0.18);
      });
    }, { threshold: [0, 0.12, 0.18, 0.4, 0.7] });
    riseIO.observe(setupDemo);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(autoTimer);
      autoTimer = null;
      clearTimers();
    } else {
      scheduleNext();
    }
  });

  setScreen(0);
}

/* ---------- GitHub commit penceresi ---------- */

const gitBtn = document.getElementById("gitBtn");
const gitPanel = document.getElementById("gitPanel");
const gitClose = document.getElementById("gitClose");
const gitDrag = document.getElementById("gitDrag");
const commitList = document.getElementById("commitList");
const commitCount = document.getElementById("commitCount");

const COMMITS = [
  ["3eed7ec", "site: 3d kutu yuksekligi yariya indi, ilac bolmesi tutamacli kapak altina alindi", "22 Ara"],
  ["1efbaf0", "site: 3d medibot kutusu yesil govde, pembe kapak ve ust lcd yuvasi", "22 Ara"],
  ["e56349d", "site: tanitim filmleri bolumu, ozel video oynatici ve canli renk paleti", "22 Ara"],
  ["9014053", "android: uygulama hakkinda bolumu ve uygulama ici guncelleme (indir + kur)", "16 Ara"],
  ["af496e6", "android: surum 1.3.46", "16 Ara"],
  ["310958b", "android: cihaz ekraninda MediBot kutusu icin yenilenmis render", "16 Ara"],
  ["56dc495", "android: tema cemberi tiklanan butondan basliyor, ust bosluk giderildi", "16 Ara"],
  ["f07389c", "android: surum 1.3.45", "16 Ara"],
  ["d240c01", "android: kurulum akisinda kaydirmali geri, iptal onayi ve tamamlanmada ana ekrana donus", "15 Ara"],
  ["abf9b62", "android: sekme gecmisi, kaydirmali geri animasyonu ve snackbar cikis uyarisi", "15 Ara"],
  ["f6b9b22", "android: yasli modu - buyuk yazi, yuksek kontrast ve parlak ekran", "15 Ara"],
  ["55c35c7", "android: tema degisiminde merkezden disa acilan cember animasyonu", "15 Ara"],
  ["2175d41", "android: ayarlar sekmesi, tema tercihi ve geri tusu temeli", "15 Ara"],
  ["3b3dcd0", "site: APK 1.3.44 indirme bolumu + QR", "14 Ara"],
  ["f1e49ae", "video: Akis olay gunlugu, Urun cevrimdisi paneli ve 0,4 sn rayi", "14 Ara"],
  ["ee4b4c9", "video: yatay Akis ve Urun filmlerini yenile", "14 Ara"],
  ["e3cbec7", "arac: seri porttan ESP32 logu okuyan yardimci (BAGLAN KODU kontrolu)", "14 Ara"],
  ["627c9ed", "site+video: yerel fontlar, tasma duzeltmeleri, sayfa aciklamalari ve 5 Remotion tanitim filmi", "14 Ara"],
  ["4622dfa", "android+server: cihaz karti, eslesmisken gizlenen kod, /taken ile telefon-kutu alarm senkronu", "14 Ara"],
  ["db7103b", "android: boot/zaman degisimi alicisi sistem yayinlarini alabilsin (exported)", "13 Ara"],
  ["607646f", "docs: uygulama artik kurulum + ilac + telefon alarmi; yeni izinler ve alarm test adimlari", "13 Ara"],
  ["4704073", "android: telefon alarmlari (AlarmManager + tam ekran bildirim), ucuncu sekme, ilactan alarm kurma, izin kartlari ve 14 birim testi", "13 Ara"],
  ["81e9e7d", "android: wifi tarama zaman asimi + hata gosterimi, GATT temizligi, dogru sifreli ag tespiti, sunucu erisilemez hatasi, panel anahtari, kesif kilidi/port, izin yonlendirmesi", "13 Ara"],
  ["a04e22b", "sunucu/firmware: /meds cihaz filtresi, tekrar kayitta anahtar koruma, dedup yaniti, mask ve stok metni; in_buf uzunlukla okunuyor, wifi restore sirasi duzeltildi", "13 Ara"],
  ["2e32c5b", "android: sanal ag arayuzlerini kesifte atla", "13 Ara"],
  ["55cb588", "android: sunucu adresi sorulmuyor (otomatik kesif), baglanma kodu uygulamada + seri logda, Ilaclarim sekmesi yenilendi, tamamlanma ekrani kisayollu; firmware: kod 45 sn'de bir seri loga yaziliyor", "13 Ara"],
  ["e4ea126", "guncelleme v2: ilac/stok yonetimi (ilac.py), panel basic auth + /meds, mesaj tekrarini ayiklama, /alarmekle, Android Ilaclarim ekrani, cleartext izni", "13 Ara"],
  ["048115c", "site klasoru docs/ olarak yeniden adlandirildi; diagram senaryo oynatimi sayfayi kaydirmiyor; sure 30,5 saat, 10.651 satir, 30 commit", "13 Ara"],
  ["5bf0cd7", "site: altbilgiye Telegram botu (@MediBot56_bot) ve GitHub (YakupAkn) baglantilari eklendi; diagram altbilgisi guncellendi", "13 Ara"],
  ["9987de1", "android: Wi-Fi/BLE sinyal cubuklari, guclu sinyal siralamasi, secili kart vurgusu, zengin tamamlanma ekrani; site: hata kayitlari gercek sayilarla (45/41/3/1), satir sayilari ve commit sayisi duzeltildi, mockup sinyal cubuklari", "13 Ara"],
  ["5b616e0", "diagram: siyah protokol kutusu duzeltildi; yatay mimari semasi, ikonlar, senaryo sayaci, mobil ipucu, dinamik panel linki; hata #44 surum penceresi ve #45 telefon dik konum cozuldu", "13 Ara"],
  ["c75b1e8", "RAM: ikinci tur sonlandirma sonuclari (java/steam/edge/livecaptions kapandi; Intel SUR yonetici istiyor)", "12 Ara"],
  ["04716d5", "RAM tarama raporu; hata #44 surum penceresi, #45 telefon dik konum (acik)", "12 Ara"],
  ["e2c9c16", "android: projeyi medimob/ klasorune tasi; README ve hata kaydi yollari guncel; kurulum-uygulamasi main'e birlesti", "12 Ara"],
  ["7a43578", "site: sistem akisi semasi (diagram.html) + menuden baglanti", "12 Ara"],
  ["359f137", "site: secim fare birakinca/kaydirinca kapaniyor; haplarda yer cekimi; hata #43 kaydi; register son_gorulme", "12 Ara"],
  ["dc1aed4", "panel: canli akis, komutlar, telegram durumu, cihaz eslesme; sunucu adresi dinamik", "12 Ara"],
  ["b0c053f", "site C (kismi): /health + CORS, canli dogrulama seridi, mobil duzeltmeler; v3 yedegi", "12 Ara"],
  ["be1b7a3", "site B: tek parca dis kabuk, ics mekan detaylari (etiket, havalandirma, kose profil), yumusak kamera hedefi, ruzgar seritleri, mobil LOD", "12 Ara"],
  ["ee7a9bc", "site A: canli telefon akisi (PoP yazimi, wifi secimi), github commit penceresi, akan cizgi, cam efektleri, mobil dock, 24,5 saat", "12 Ara"],
  ["5160711", "site: gercek uygulama ekranlari, 42 hata kaydi, uretim kunyesi; sahne performansi ve jitter duzeltmeleri", "12 Ara"],
  ["5c4ac5d", "site: etiketler sadece hover/focus ile gorunsun, kablo ve kadraj rutuslari", "12 Ara"],
  ["6dba8a5", "site: bolum kadrajlari ve isik dengesi iyilestirildi", "12 Ara"],
  ["38cfb20", "sunucu adresi guncel LAN IP'ye alindi (192.168.1.103)", "12 Ara"],
  ["6bef7b4", "site: 3D tanitim sitesi (Three.js sahne, scroll koreografisi, hata grafikleri)", "12 Ara"],
  ["f72a1c0", "dokuman: hata kaydi ve ikon", "11 Ara"],
  ["50ba234", "app: yanlis sifre tespiti, Bluetooth kapali ekrani, WiFi listesi otomatik tarama, GATT UUID duzeltmesi", "11 Ara"],
  ["dcb2a77", "firmware: PoP dogrulamasi (SECURITY_1) ve yanlis sifre sonrasi kurulum modu; sunucuya /device_status eklendi", "11 Ara"],
  ["56a223c", "firmware: BLE provisioning, PoP desteği, custom endpoint ve alarm önceliği eklendi", "11 Ara"],
  ["e62ee8c", "Android boş proje şablonu", "11 Ara"],
  ["2f5f83b", "v2.1.17", "11 Ara"],
  ["5f66774", "feat: v2.1.17 HTTP sunucu mimarisi, mesaj kuyruğu ve cihaz eşleştirme eklendi", "11 Ara"],
  ["7bb201a", "sunucu eklendi", "11 Ara"],
  ["39c6099", "feat: secrets.example.h eklendi", "10 Ara"],
  ["668e821", "feat: ayrıca unuttum, 1.5.38 güncellemesi", "07 Ara"],
  ["178e95d", "feat: yorum satırları güncellendi", "07 Ara"],
  ["0a4aaf3", "feat", "07 Ara"],
  ["c635298", "first commit", "04 Ara"],
];

if (commitList && gitBtn && gitPanel) {
  commitList.innerHTML = COMMITS.map(([h, m, d]) =>
    `<li><code>${h}</code><span>${m}</span><time>${d}</time></li>`
  ).join("");
  if (commitCount) commitCount.textContent = String(COMMITS.length);

  let open = false;
  const setOpen = (v) => {
    open = v;
    gitPanel.classList.toggle("is-open", v);
    gitPanel.hidden = !v;
    gitBtn.setAttribute("aria-expanded", String(v));
    if (v) {
      // panel viewport dışına taşınmışsa geri getir (sürükleme sonrası ekran küçülürse)
      const r = gitPanel.getBoundingClientRect();
      if (r.right > window.innerWidth - 6 || r.left < 6) {
        gitPanel.style.left = "auto";
        gitPanel.style.right = "22px";
      }
      gitClose?.focus({ preventScroll: true });
    }
  };

  gitBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setOpen(!open);
  });
  gitClose?.addEventListener("click", () => {
    setOpen(false);
    gitBtn.focus({ preventScroll: true });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
      gitBtn.focus({ preventScroll: true });
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!open) return;
    if (gitPanel.contains(e.target) || gitBtn.contains(e.target)) return;
    setOpen(false);
  });

  // sürüklenebilir başlık
  let drag = null;
  gitDrag?.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button")) return;
    const r = gitPanel.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
    gitPanel.style.right = "auto";
    gitPanel.style.left = r.left + "px";
    gitPanel.style.top = r.top + "px";
    gitDrag.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  gitDrag?.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const w = gitPanel.offsetWidth;
    const x = Math.max(6, Math.min(window.innerWidth - w - 6, drag.left + e.clientX - drag.x));
    const y = Math.max(6, Math.min(window.innerHeight - 48, drag.top + e.clientY - drag.y));
    gitPanel.style.left = x + "px";
    gitPanel.style.top = y + "px";
  });
  const stopDrag = () => { drag = null; };
  gitDrag?.addEventListener("pointerup", stopDrag);
  gitDrag?.addEventListener("pointercancel", stopDrag);
}

/* ---------- Sunucu canlılığı (/health) ---------- */

const srvAddr = document.getElementById("srvAddr");
if (srvAddr) srvAddr.textContent = `${location.hostname}:8000`;

const srvLive = document.getElementById("srvLive");
if (srvLive) {
  const em = srvLive.querySelector("em");
  const dot = srvLive.querySelector("i");
  const setState = (ok, text) => {
    dot?.classList.toggle("is-off", !ok);
    em?.classList.toggle("is-off", !ok);
    if (em) em.textContent = text;
  };
  const probe = async () => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    try {
      const api = `${location.protocol}//${location.hostname}:8000`;
      const r = await fetch(`${api}/health`, { signal: ctrl.signal });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      setState(true, `ayakta · ${d.devices ?? "?"} cihaz · ${d.online ?? 0} online`);
    } catch {
      setState(false, "erişilemedi");
    } finally {
      clearTimeout(t);
    }
  };
  probe();
  setInterval(() => { if (!document.hidden) probe(); }, 30000);
}

/* ---------- Akan okuma çizgisi (rüzgâr) ---------- */

const flowLine = document.getElementById("flowLine");
if (flowLine) {
  let queued = false;
  const paint = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    flowLine.style.width = (p * 100).toFixed(2) + "%";
  };
  window.addEventListener("scroll", () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }, { passive: true });
  paint();
}

/* ---------- Grafikler ---------- */

const LAYER_DATA = [
  { label: "ESP32 firmware", value: 13, color: "#ffbf78" },
  { label: "Android uygulama", value: 12, color: "#3ff5c8" },
  { label: "Web sitesi", value: 12, color: "#cfe36f" },
  { label: "Geliştirme aracı", value: 7, color: "#7d93a8" },
  { label: "BLE / haberleşme", value: 3, color: "#8b9dff" },
];

const TIMELINE = {
  labels: ["04.12", "07.12", "11.12", "13.12", "22.12", "25.12"],
  opened: [2, 9, 21, 33, 45, 47],
  resolved: [0, 4, 15, 29, 41, 43],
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
          ctx.fillText("47", cx, cy - 10);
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
    gradOpen.addColorStop(0, "rgba(139,157,255,0.32)");
    gradOpen.addColorStop(1, "rgba(139,157,255,0)");
    const gradRes = ctx.createLinearGradient(0, 0, 0, 300);
    gradRes.addColorStop(0, "rgba(63,245,200,0.34)");
    gradRes.addColorStop(1, "rgba(63,245,200,0)");

    new Chart(ctx, {
      type: "line",
      data: {
        labels: TIMELINE.labels,
        datasets: [
          {
            label: "Açılan hata (kümülatif)",
            data: TIMELINE.opened,
            borderColor: "#8b9dff",
            backgroundColor: gradOpen,
            borderWidth: 2,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: "#8b9dff",
            pointHoverBorderColor: "#05080c",
            pointHoverBorderWidth: 2,
          },
          {
            label: "Çözülen hata (kümülatif)",
            data: TIMELINE.resolved,
            borderColor: "#3ff5c8",
            backgroundColor: gradRes,
            borderWidth: 2,
            fill: true,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: "#3ff5c8",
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
            max: 47,
            grid: { color: "rgba(140,210,200,0.06)", drawTicks: false },
            border: { display: false },
            ticks: {
              stepSize: 10, color: "#5f7480",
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

/* ---------- Tanıtım filmleri: özel oynatıcı ---------- */

const films = Array.from(document.querySelectorAll("[data-film]"));

const fmtTime = (s) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
};

if (films.length) {
  const players = films.map((card) => {
    const video = card.querySelector(".film__video");
    if (!video) return null;

    const track = card.querySelector("[data-track]");
    const fill = card.querySelector("[data-fill]");
    const time = card.querySelector("[data-time]");
    const soundChip = card.querySelector("[data-sound]");
    const muteBtn = card.querySelector('[data-act="mute"]');
    const buttons = Array.from(card.querySelectorAll("[data-act]"));

    const player = { card, video, userPaused: false };

    const paint = () => {
      const d = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const p = d ? Math.min(1, video.currentTime / d) : 0;
      if (fill) fill.style.width = `${(p * 100).toFixed(2)}%`;
      if (track) track.setAttribute("aria-valuenow", String(Math.round(p * 100)));
      if (time) time.textContent = `${fmtTime(video.currentTime)} / ${d ? fmtTime(Math.round(d)) : "--:--"}`;
    };

    const syncSound = () => {
      card.classList.toggle("is-sound", !video.muted);
      if (soundChip) soundChip.textContent = video.muted ? "sessiz" : "ses açık";
      if (muteBtn) muteBtn.setAttribute("aria-label", video.muted ? "Sesi aç" : "Sesi kapat");
    };

    const start = () => {
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };

    player.play = () => { player.userPaused = false; start(); };
    player.pause = (byUser = false) => {
      if (byUser) player.userPaused = true;
      video.pause();
    };
    player.mute = (m) => { video.muted = m; syncSound(); };

    buttons.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === "toggle") {
          if (video.paused) player.play(); else player.pause(true);
        } else if (act === "mute") {
          const nextMuted = !video.muted;
          players.forEach((other) => { if (other && other !== player) other.mute(true); });
          player.mute(nextMuted);
          if (video.paused && !nextMuted) player.play();
        }
      });
    });

    video.addEventListener("click", () => {
      if (video.paused) player.play(); else player.pause(true);
    });
    video.addEventListener("play", () => { card.classList.add("is-playing"); paint(); });
    video.addEventListener("pause", () => { card.classList.remove("is-playing"); paint(); });
    video.addEventListener("timeupdate", paint);
    video.addEventListener("loadedmetadata", paint);
    video.addEventListener("durationchange", paint);
    video.addEventListener("volumechange", syncSound);

    // ilerleme çubuğu: tıkla / sürükle / klavye
    if (track) {
      let seeking = false;
      const seekFromEvent = (e) => {
        const r = track.getBoundingClientRect();
        if (!r.width || !Number.isFinite(video.duration) || video.duration <= 0) return;
        const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        video.currentTime = ratio * video.duration;
        paint();
      };
      track.addEventListener("pointerdown", (e) => {
        seeking = true;
        try { track.setPointerCapture?.(e.pointerId); } catch { /* sentetik olayda yakalama yok */ }
        seekFromEvent(e);
      });
      track.addEventListener("pointermove", (e) => { if (seeking) seekFromEvent(e); });
      const endSeek = () => { seeking = false; };
      track.addEventListener("pointerup", endSeek);
      track.addEventListener("pointercancel", endSeek);
      track.addEventListener("keydown", (e) => {
        if (!Number.isFinite(video.duration)) return;
        const step = e.shiftKey ? 5 : 1;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          video.currentTime = Math.min(video.duration, video.currentTime + step);
          e.preventDefault();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          video.currentTime = Math.max(0, video.currentTime - step);
          e.preventDefault();
        } else if (e.key === " " || e.key === "Enter") {
          if (video.paused) player.play(); else player.pause(true);
          e.preventDefault();
        }
      });
    }

    syncSound();
    paint();
    return player;
  }).filter(Boolean);

  // görünür olunca sessizce oynat, görünürden çıkınca duraklat
  if ("IntersectionObserver" in window && !reduceMotion) {
    const filmIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const player = players.find((p) => p.card === entry.target);
        if (!player) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          if (!player.userPaused && player.video.paused) player.play();
        } else if (!entry.isIntersecting) {
          player.video.pause();
        }
      });
    }, { threshold: [0, 0.55] });
    players.forEach((p) => filmIO.observe(p.card));
  }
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
