/* ============================================================
   MediBot — 3D sahne (Three.js r170)
   Kutu: gerçek donanıma göre modellendi
   LCD 16x2 · ESP32 · buzzer · LDR · LED'ler · kapak açılımı
   ============================================================ */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* ---------- Sabitler ---------- */

const CASE = { w: 3.4, h: 2.3, d: 1.6, t: 0.055 };
const LCD = { w: 1.92, h: 0.82 };
const HINGE_Y = -CASE.h / 2;
const HINGE_Z = CASE.d / 2;

/* ---------- Palet ---------- */

const COL = {
  case: 0x1b242a,
    caseIn: 0x0d1317,
    trim: 0x2a3941,
    pcb: 0x0e4a2f,
    pcbEdge: 0x0a3522,
    gold: 0xd9b45c,
    black: 0x0a0d10,
    lcd: 0x0a2a22,
    teal: 0x3ff0c4,
    blue: 0x4aa8ff,
    red: 0xff5d6c,
    amber: 0xffb56b,
    wire: [0xd94a4a, 0x1c2226, 0xe8c34a, 0x3ff0c4, 0xff8a3d],
  };

/* ---------- Yardımcılar ---------- */

function rounded(w, h, d, r = 0.03, seg = 3) {
  return new RoundedBoxGeometry(w, h, d, seg, r);
}

function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function metal(color, rough = 0.32, metalness = 0.92) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness,
    envMapIntensity: 0.9,
  });
}

/* ---------- LCD dokusu ---------- */

function makeLcdTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 448;
  const ctx = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  function render() {
    const w = c.width, h = c.height;
    // arka ışık
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0b312a");
    g.addColorStop(0.5, "#0a2a24");
    g.addColorStop(1, "#061a16");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // hafif hücre dokusu (16x2 karakter ızgarası)
    ctx.strokeStyle = "rgba(63,240,196,0.045)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 16; i++) {
      const x = (i * w) / 16;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");

    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(120,255,215,0.85)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#b6ffe8";
    ctx.font = "600 96px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillText(`${hh}:${mm}`, 46, h * 0.29);
    ctx.font = "500 54px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = "rgba(182,255,232,0.8)";
    ctx.fillText(ss, 360, h * 0.30);

    // sağ üst: Wi-Fi göstergesi
    const bx = w - 190, by = h * 0.22;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = "rgba(182,255,232,0.85)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(bx, by + 26, 16 + i * 16, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(182,255,232,0.9)";
    ctx.beginPath(); ctx.arc(bx, by + 26, 6, 0, Math.PI * 2); ctx.fill();

    // alt satır: alarm bilgisi
    const blink = now.getSeconds() % 2 === 0;
    ctx.shadowBlur = 16;
    ctx.font = "500 66px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = blink ? "#9dffd9" : "rgba(157,255,217,0.55)";
    ctx.fillText("> ILAC ZAMANI", 46, h * 0.72);

    ctx.font = "500 44px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillStyle = "rgba(157,255,217,0.7)";
    ctx.fillText("03:00 SABAH", 46, h * 0.9);

    // sağ alt: doz kutusu
    ctx.strokeStyle = "rgba(157,255,217,0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(w - 200, h * 0.66, 130, 90);
    ctx.fillStyle = "rgba(157,255,217,0.7)";
    ctx.font = "500 40px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillText("DOZ 1", w - 178, h * 0.74);

    // tarama çizgileri
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = "#000";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    ctx.globalAlpha = 1;

    // köşe parlaması
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.45, h * 0.2, w * 0.5, h * 0.5, w * 0.7);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.42)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    tex.needsUpdate = true;
  }

  render();
  setInterval(render, 1000);
  return tex;
}

/* ---------- Marka plakası ---------- */

function makeBrandTexture() {
  return canvasTex(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(214,236,242,0.92)";
    ctx.font = "600 46px 'Sora', system-ui, sans-serif";
    const text = "M E D I B O T";
    ctx.letterSpacing = "6px";
    ctx.fillText(text, w / 2, h / 2);
    ctx.globalAlpha = 0.5;
    ctx.font = "400 18px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "#3ff0c4";
    ctx.fillText("SMART PILL REMINDER", w / 2, h / 2 + 42);
  }, { srgb: true });
}

/* ---------- Telefon ekranı ---------- */

function makePhoneTexture() {
  return canvasTex(512, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#071418");
    g.addColorStop(1, "#040a0d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(63,240,196,0.10)";
    ctx.beginPath(); ctx.arc(w / 2, 180, 210, 0, Math.PI * 2); ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = "#eaf3f6";
    ctx.font = "600 52px 'Sora', sans-serif";
    ctx.fillText("MediBot", w / 2, 150);
    ctx.fillStyle = "rgba(63,240,196,0.9)";
    ctx.font = "500 26px 'IBM Plex Mono', monospace";
    ctx.fillText("KURULUM", w / 2, 192);

    const rows = [
      ["Bluetooth", "açık"],
      ["PoP kodu", "UTM6382B"],
      ["Wi-Fi", "FiberHGW"],
      ["Doğrulama", "sunucu"],
    ];
    let y = 300;
    rows.forEach(([k, v], i) => {
      ctx.fillStyle = "rgba(18,32,38,0.9)";
      const rx = 56, rw = w - 112, rh = 108;
      ctx.beginPath();
      ctx.roundRect(rx, y, rw, rh, 22);
      ctx.fill();
      ctx.strokeStyle = "rgba(63,240,196,0.14)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(230,245,248,0.94)";
      ctx.font = "500 30px 'Sora', sans-serif";
      ctx.fillText(k, rx + 30, y + 46);
      ctx.fillStyle = "rgba(63,240,196,0.95)";
      ctx.font = "500 25px 'IBM Plex Mono', monospace";
      ctx.fillText(v, rx + 30, y + 84);

      ctx.textAlign = "right";
      ctx.fillStyle = i < 3 ? "rgba(63,240,196,0.95)" : "rgba(140,160,170,0.8)";
      ctx.font = "500 30px 'Sora', sans-serif";
      ctx.fillText(i < 3 ? "✓" : "•", rx + rw - 30, y + 62);
      y += rh + 18;
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(63,240,196,0.95)";
    ctx.beginPath();
    ctx.roundRect(56, h - 190, w - 112, 104, 26);
    ctx.fill();
    ctx.fillStyle = "#032019";
    ctx.font = "600 34px 'Sora', sans-serif";
    ctx.fillText("Kurulumu Başlat", w / 2, h - 122);
  });
}

/* ---------- Motor ---------- */

export function createScene(canvas, labelEls = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (e) {
    canvas.style.display = "none";
    return null;
  }

  const isNarrow = () => window.innerWidth < 900;
  const smallDevice = isNarrow() || (navigator.deviceMemory && navigator.deviceMemory < 4);

  // Mobil LOD: gölge/bloom kalite bütçesinde; burada geometri çözünürlüğü düşer.
  const LOD = { curve: smallDevice ? 6 : 10, bevel: smallDevice ? 1 : 2 };

  // GPU sınıfı: entegre grafik (Intel UHD, SwiftShader) tam bloom + gölge +
  // ağır materyal üçlüsünü kaldıramıyor; bu ayarları baştan kısıyoruz.
  let gpuTier = "high";
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "").toLowerCase();
    if (/swiftshader|llvmpipe|software/.test(gpu)) gpuTier = "low";
    else if (/intel.*(hd|uhd)|mali-|adreno [1-5]|powervr/.test(gpu)) gpuTier = "mid";
    if (navigator.deviceMemory && navigator.deviceMemory <= 4) gpuTier = "mid";
  } catch { /* yok say */ }

  // Kalite bütçesi: pahalı ayarları cihaz gücüne göre seç.
  // 2x DPR + soft gölge + tam çözünürlük bloom birlikte dizüstü GPU'sunda bile
  // kare düşürüyordu; bu yüzden ölçülü başlayıp gerektiğinde aşağı iniyoruz.
  const quality = {
    dpr: Math.min(window.devicePixelRatio || 1, gpuTier === "low" ? 1 : gpuTier === "mid" ? 1.25 : 1.5),
    shadows: gpuTier !== "low" && !smallDevice,
    bloom: gpuTier === "high" && !smallDevice,
    shadowSize: gpuTier === "mid" ? 512 : 1024,
  };

  renderer.setPixelRatio(quality.dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05080c, 0.045);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(2.9, 1.4, 6.2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.34;

  /* ---------- Işıklar ---------- */

  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(4.2, 6.5, 5.2);
  key.castShadow = quality.shadows;
  key.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 22;
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  const rimTeal = new THREE.DirectionalLight(0x3ff0c4, 0.55);
  rimTeal.position.set(-6, 1.5, -4.5);
  scene.add(rimTeal);

  const rimIndigo = new THREE.DirectionalLight(0x6f8dff, 0.5);
  rimIndigo.position.set(5.5, -2, -5);
  scene.add(rimIndigo);

  const fill = new THREE.DirectionalLight(0xffd9b0, 0.28);
  fill.position.set(-3, -4, 3);
  scene.add(fill);

  const ambient = new THREE.HemisphereLight(0x9fd8ff, 0x05080c, 0.32);
  scene.add(ambient);

  // kameraya bağlı yumuşak dolgu: kutu hangi açıdan görünürse görünsün karanlıkta kalmaz
  const headlight = new THREE.PointLight(0xdff2ff, 30, 60, 1.4);
  scene.add(headlight);

  /* ---------- Zemin ---------- */

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x070b0e,
    roughness: 0.86,
    metalness: 0.22,
    envMapIntensity: 0.25,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(26, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.30;
  ground.receiveShadow = true;
  scene.add(ground);

  // zeminde yumuşak teal havuz (kutunun altında, dağınık değil)
  const poolTex = canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(63,240,196,0.22)");
    g.addColorStop(0.45, "rgba(63,240,196,0.08)");
    g.addColorStop(1, "rgba(63,240,196,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { srgb: false });
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 6.4),
    new THREE.MeshBasicMaterial({
      map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, -1.292, 0.15);
  scene.add(pool);

  const contactTex = canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(0,0,0,0.72)");
    g.addColorStop(0.45, "rgba(0,0,0,0.42)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { srgb: false });
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 4.4),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.9 })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, -1.288, 0.1);
  scene.add(contact);

  /* ---------- Toz ---------- */

  const dustCount = smallDevice ? 90 : 170;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const r = 3 + Math.random() * 5;
    const a = Math.random() * Math.PI * 2;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = -2 + Math.random() * 5.5;
    dustPos[i * 3 + 2] = Math.sin(a) * r * 0.7 - 1;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0x7df5d4, size: 0.022, transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    })
  );
  scene.add(dust);

  /* ---------- Kutu grubu ---------- */

  const rig = new THREE.Group();      // dönme
  scene.add(rig);

  const caseMat = metal(COL.case, 0.34, 0.9);
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x1a262c, roughness: 0.88, metalness: 0.2, envMapIntensity: 0.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: COL.trim, roughness: 0.5, metalness: 0.8, envMapIntensity: 0.6,
  });

  function panel(w, h, d, x, y, z, mat = caseMat, r = 0.035) {
    const m = new THREE.Mesh(rounded(w, h, d, r, 3), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    rig.add(m);
    return m;
  }

  const { w: W, h: H, d: D, t: T } = CASE;

  /* --- tek parça gövde: arka + yanlar + üst + alt, gerçek et kalınlığıyla --- */
  // Düz levhalar yerine önü açık tek kabuk: köşeler yuvarlak, duvarlar gerçek.
  function roundedPath(path, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    path.moveTo(x + rr, y);
    path.lineTo(x + w - rr, y);
    path.quadraticCurveTo(x + w, y, x + w, y + rr);
    path.lineTo(x + w, y + h - rr);
    path.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    path.lineTo(x + rr, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - rr);
    path.lineTo(x, y + rr);
    path.quadraticCurveTo(x, y, x + rr, y);
    return path;
  }

  const shellShape = roundedPath(new THREE.Shape(), -W / 2, -H / 2, W, H, 0.09);
  const shellHole = roundedPath(new THREE.Path(), -W / 2 + T, -H / 2 + T, W - 2 * T, H - 2 * T, 0.05);
  shellShape.holes.push(shellHole);

  const shellDepth = D - T;
  const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
    depth: shellDepth, bevelEnabled: true, bevelThickness: 0.012,
    bevelSize: 0.012, bevelSegments: LOD.bevel, curveSegments: LOD.curve,
  });
  shellGeo.translate(0, 0, -D / 2);
  const shell = new THREE.Mesh(shellGeo, caseMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  rig.add(shell);

  // arka iç astar (koyu mat) — kabuğun içine oturur
  const backLiner = new THREE.Mesh(rounded(W - 2 * T - 0.02, H - 2 * T - 0.02, 0.012, 0.02, 2), innerMat);
  backLiner.position.set(0, 0, -D / 2 + T + 0.008);
  backLiner.receiveShadow = true;
  rig.add(backLiner);

  // dış köşe şeritleri (ince alüminyum profil) — kabuğun dış yüzüne oturur
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x2b3a41, roughness: 0.34, metalness: 0.92, envMapIntensity: 0.8,
  });
  [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].forEach(([x, z]) => {
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, H + 0.01, 12), edgeMat);
    edge.position.set(x, 0, z);
    edge.castShadow = true;
    rig.add(edge);
  });


  // ön açıklık çerçevesi
  const frameT = 0.05;
  const fw = W - 2 * T;
  const fh = H - 2 * T;
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0b1013, roughness: 0.6, metalness: 0.7,
  });
  [[fw, frameT, 0, fh / 2 - frameT / 2], [fw, frameT, 0, -fh / 2 + frameT / 2]].forEach(([a, b, x, y]) => {
    const m = new THREE.Mesh(rounded(a, b, 0.05, 0.012, 2), frameMat);
    m.position.set(x, y, D / 2 - 0.05);
    m.castShadow = true;
    rig.add(m);
  });
  [[frameT, fh, -fw / 2 + frameT / 2, 0], [frameT, fh, fw / 2 - frameT / 2, 0]].forEach(([a, b, x, y]) => {
    const m = new THREE.Mesh(rounded(a, b, 0.05, 0.012, 2), frameMat);
    m.position.set(x, y, D / 2 - 0.05);
    m.castShadow = true;
    rig.add(m);
  });

  // çerçeve köşe vidaları
  const cornerScrewMat = metal(0xa9b6bc, 0.28, 1);
  [[-fw / 2 + 0.075, fh / 2 - 0.075], [fw / 2 - 0.075, fh / 2 - 0.075],
   [-fw / 2 + 0.075, -fh / 2 + 0.075], [fw / 2 - 0.075, -fh / 2 + 0.075]].forEach(([x, y]) => {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 14), cornerScrewMat);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(x, y, D / 2 - 0.02);
    rig.add(sc);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.006, 0.004), new THREE.MeshBasicMaterial({ color: 0x0a1013 }));
    slot.position.set(x, y, D / 2 - 0.01);
    rig.add(slot);
  });

  // ayaklar
  const legMat = new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 0.9, metalness: 0.1 });
  [[-W / 2 + 0.3, -D / 2 + 0.3], [W / 2 - 0.3, -D / 2 + 0.3], [-W / 2 + 0.3, D / 2 - 0.3], [W / 2 - 0.3, D / 2 - 0.3]]
    .forEach(([x, z]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.12, 16), legMat);
      m.position.set(x, -H / 2 - 0.06, z);
      m.castShadow = true;
      rig.add(m);
    });

  /* ---------- Kapak (LCD'li ön yüz) ---------- */

  const door = new THREE.Group();
  door.position.set(0, HINGE_Y, HINGE_Z - T / 2);
  rig.add(door);

  const doorPanel = new THREE.Mesh(rounded(W - 0.02, H - 0.02, T, 0.045, 3), caseMat);
  doorPanel.position.set(0, H / 2 - 0.01, 0);
  doorPanel.castShadow = true;
  doorPanel.receiveShadow = true;
  door.add(doorPanel);

  // iç yüz (kapak arkası)
  const doorInner = new THREE.Mesh(rounded(W - 0.1, H - 0.1, 0.012, 0.02, 3), innerMat);
  doorInner.position.set(0, H / 2 - 0.01, -T / 2 - 0.006);
  doorInner.castShadow = true;
  door.add(doorInner);

  // LCD penceresi çerçevesi
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e11, roughness: 0.35, metalness: 0.7,
  });
  const bzOuterW = LCD.w + 0.18, bzOuterH = LCD.h + 0.18, bzBar = 0.09;
  const bezelY = 0.2;
  const bz = [
    [bzOuterW, bzBar, 0, bzOuterH / 2 - bzBar / 2],
    [bzOuterW, bzBar, 0, -bzOuterH / 2 + bzBar / 2],
    [bzBar, bzOuterH - 2 * bzBar, -bzOuterW / 2 + bzBar / 2, 0],
    [bzBar, bzOuterH - 2 * bzBar, bzOuterW / 2 - bzBar / 2, 0],
  ];
  bz.forEach(([a, b, x, y]) => {
    const m = new THREE.Mesh(rounded(a, b, 0.04, 0.014, 2), bezelMat);
    m.position.set(x, H / 2 + bezelY + y, T / 2 + 0.004);
    m.castShadow = true;
    door.add(m);
  });

  // LCD cam
  const lcdTex = makeLcdTexture();
  const lcdMat = new THREE.MeshStandardMaterial({
    color: 0x0b1a17,
    roughness: 0.14,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveMap: lcdTex,
    emissiveIntensity: 1.18,
    envMapIntensity: 0.5,
  });
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(LCD.w, LCD.h), lcdMat);
  lcd.position.set(0, H / 2 + bezelY, T / 2 + 0.002);
  door.add(lcd);

  // kapak arkasındaki LCD modülü
  const lcdBackMat = new THREE.MeshStandardMaterial({ color: 0x0b3a26, roughness: 0.7, metalness: 0.2 });
  const lcdBack = new THREE.Mesh(rounded(LCD.w + 0.24, LCD.h + 0.24, 0.05, 0.02, 2), lcdBackMat);
  lcdBack.position.set(0, H / 2 + bezelY, -T / 2 - 0.035);
  lcdBack.castShadow = true;
  door.add(lcdBack);

  const backpack = new THREE.Mesh(rounded(0.34, 0.26, 0.04, 0.015, 2), new THREE.MeshStandardMaterial({
    color: 0x0b1216, roughness: 0.55, metalness: 0.5,
  }));
  backpack.position.set(0.52, H / 2 + bezelY + 0.05, -T / 2 - 0.08);
  door.add(backpack);

  const pcf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.03), new THREE.MeshStandardMaterial({
    color: 0x0a0d10, roughness: 0.6, metalness: 0.2,
  }));
  pcf.position.set(0.52, H / 2 + bezelY + 0.05, -T / 2 - 0.105);
  pcf.castShadow = true;
  door.add(pcf);

  // marka plakası
  const brandTex = makeBrandTexture();
  const brand = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 0.32),
    new THREE.MeshBasicMaterial({ map: brandTex, transparent: true, opacity: 0.95, depthWrite: false })
  );
  brand.position.set(0, H / 2 - 0.62, T / 2 + 0.003);
  door.add(brand);

  // alt LED şeridi (durum)
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0x0c1a18, emissive: COL.teal, emissiveIntensity: 1.6, roughness: 0.4,
  });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.026, 0.012), stripMat);
  strip.position.set(0, H / 2 - 0.86, T / 2 + 0.006);
  door.add(strip);

  // köşe vidaları
  const screwMat = metal(0x9aa7ad, 0.3, 1);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.018, 18), screwMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(sx * (W / 2 - 0.13), H / 2 + sy * (H / 2 - 0.13), T / 2 + 0.005);
    head.castShadow = true;
    door.add(head);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.01), new THREE.MeshStandardMaterial({ color: 0x05080a }));
    slot.position.copy(head.position).z += 0.012;
    door.add(slot);
  });

  // üst kapak gravürü
  const topBrand = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.4),
    new THREE.MeshBasicMaterial({ map: brandTex, transparent: true, opacity: 0.5, depthWrite: false })
  );
  topBrand.rotation.x = -Math.PI / 2;
  topBrand.position.set(0, H / 2 + 0.002, -0.05);
  rig.add(topBrand);

  /* ---------- İç donanım ---------- */

  // Gerçek pilot: delikli pertinaks (ön) + 4 bölmeli ilaç tepsisi (arka raf).
  // Her parça zemine oturur. Ölçüler kasa iç hacmine göre (x ±1.645, y -1.095, z ±0.745).

  const inside = new THREE.Group();
  rig.add(inside);

  const floorY = -H / 2 + T;            // -1.095 iç zemin
  const deckY = floorY + 0.095;         // pertinaks üst yüzeyi
  const pcbZ = 0.30;
  const trayZ = -0.42;

  /* --- iç zemin astarı --- */
  const liner = new THREE.Mesh(
    rounded(W - 2 * T - 0.03, 0.018, D - 2 * T - 0.03, 0.008, 2),
    new THREE.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.95, metalness: 0.04 })
  );
  liner.position.set(0, floorY + 0.009, 0);
  liner.receiveShadow = true;
  inside.add(liner);

  /* --- arka duvar etiketi (boş üst alanı doldurur, gerçekçilik katar) --- */
  const wallTex = canvasTex(1024, 512, (ctx, w2, h2) => {
    ctx.clearRect(0, 0, w2, h2);
    ctx.strokeStyle = "rgba(63,240,196,0.30)";
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w2 - 28, h2 - 28);
    ctx.fillStyle = "rgba(63,240,196,0.55)";
    ctx.font = "700 92px 'IBM Plex Mono', monospace";
    ctx.fillText("MEDIBOT", 52, 132);
    ctx.fillStyle = "rgba(226,240,236,0.32)";
    ctx.font = "500 34px 'IBM Plex Mono', monospace";
    ctx.fillText("AKILLI ILAÇ HATIRLATICI", 54, 190);
    ctx.fillStyle = "rgba(226,240,236,0.22)";
    ctx.font = "500 26px 'IBM Plex Mono', monospace";
    ctx.fillText("MODEL  MB-21  ·  5V / 1A  ·  ESP32", 54, 250);
    ctx.fillStyle = "rgba(255,181,107,0.55)";
    ctx.font = "700 30px 'IBM Plex Mono', monospace";
    ctx.fillText("DİKKAT: KAPAĞI KAPATIRKEN KABLOYU SIKIŞTIRMAYIN", 54, 330);
    ctx.fillStyle = "rgba(226,240,236,0.16)";
    for (let i = 0; i < 5; i++) ctx.fillRect(54 + i * 92, 370, 84, 4);
    ctx.font = "500 22px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(226,240,236,0.3)";
    ctx.fillText("SN  MB-705D91DF948C", 54, 430);
  });
  const wallLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.95),
    new THREE.MeshStandardMaterial({
      map: wallTex, transparent: true, roughness: 0.85, metalness: 0.05,
      depthWrite: false,
    })
  );
  wallLabel.position.set(-0.5, 0.42, -D / 2 + T + 0.017);
  inside.add(wallLabel);

  // iç köşe profilleri (kabuk duvarlarını okutur, boşluğu böler)
  const postMat = new THREE.MeshStandardMaterial({ color: 0x25333a, roughness: 0.4, metalness: 0.85 });
  [[-W / 2 + T + 0.03, -D / 2 + T + 0.03], [W / 2 - T - 0.03, -D / 2 + T + 0.03],
   [-W / 2 + T + 0.03, D / 2 - T - 0.03], [W / 2 - T - 0.03, D / 2 - T - 0.03]].forEach(([x, z]) => {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, H - 2 * T - 0.02, 0.045),
      postMat
    );
    post.position.set(x, 0, z);
    inside.add(post);
  });

  /* --- pertinaks dokusu --- */
  const pcbTex = canvasTex(1024, 384, (ctx, w, h) => {
    ctx.fillStyle = "#0d3a28";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(34,130,86,0.18)";
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(Math.random() * w, Math.random() * h, 50 + Math.random() * 130, 4 + Math.random() * 7);
    }
    ctx.strokeStyle = "rgba(196,158,78,0.5)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        x += (Math.random() - 0.5) * 240;
        y += (Math.random() - 0.5) * 80;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(222,196,124,0.9)";
    for (let i = 0; i < 130; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(230,244,238,0.7)";
    ctx.font = "600 26px 'IBM Plex Mono', monospace";
    ctx.fillText("MEDIBOT  PILOT", 40, 54);
    ctx.fillStyle = "rgba(230,244,238,0.4)";
    ctx.font = "500 17px 'IBM Plex Mono', monospace";
    ctx.fillText("ESP32-D0WD-V3   v2.1.21   REV.A", 40, 86);
    ctx.fillText("+3V3   GND   GPIO4   GPIO5   GPIO18", 40, h - 30);
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x3d8a63, roughness: 0.62, metalness: 0.08,
    map: pcbTex, envMapIntensity: 0.5,
  });
  const goldMat = metal(COL.gold, 0.28, 1);
  const chipMat = new THREE.MeshStandardMaterial({ color: COL.black, roughness: 0.45, metalness: 0.35 });

  const PCB_W = 2.92;
  const PCB_D = 0.86;
  const pcb = new THREE.Mesh(rounded(PCB_W, 0.05, PCB_D, 0.012, 2), pcbMat);
  pcb.position.set(0, deckY - 0.025, pcbZ);
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  inside.add(pcb);

  // montaj ayakları
  const standMat = new THREE.MeshStandardMaterial({ color: 0x16232a, roughness: 0.6, metalness: 0.45 });
  [[-1.36, pcbZ - 0.32], [1.36, pcbZ - 0.32], [-1.36, pcbZ + 0.32], [1.36, pcbZ + 0.32]].forEach(([x, z]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.07, 12), standMat);
    post.position.set(x, deckY - 0.085, z);
    inside.add(post);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 14), metal(0xbac6cb, 0.3, 1));
    screw.position.set(x, deckY + 0.004, z);
    inside.add(screw);
  });

  /* --- ESP32 modülü --- */
  const esp = new THREE.Group();
  esp.position.set(-0.86, deckY, pcbZ + 0.06);
  inside.add(esp);

  const espBoard = new THREE.Mesh(rounded(1.06, 0.03, 0.54, 0.012, 2), new THREE.MeshStandardMaterial({
    color: 0x16303a, roughness: 0.5, metalness: 0.32,
  }));
  espBoard.position.y = 0.015;
  espBoard.castShadow = true;
  esp.add(espBoard);

  const shield = new THREE.Mesh(rounded(0.58, 0.05, 0.4, 0.01, 2), metal(0xc2ccd1, 0.3, 1));
  shield.position.set(-0.06, 0.055, 0);
  shield.castShadow = true;
  esp.add(shield);
  const shieldRidge = new THREE.Mesh(rounded(0.18, 0.012, 0.13, 0.004, 1), metal(0x93a0a6, 0.35, 1));
  shieldRidge.position.set(-0.06, 0.082, 0);
  esp.add(shieldRidge);

  // anten izleri
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.125), goldMat);
    seg.position.set(0.29 + i * 0.026, 0.036, 0.05);
    esp.add(seg);
  }
  // pinler
  for (let i = 0; i < 14; i++) {
    [-0.2, 0.2].forEach((z) => {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.046, 0.018), goldMat);
      pin.position.set(-0.52 + i * 0.08, 0.022, z);
      esp.add(pin);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.03), chipMat);
      pad.position.set(-0.52 + i * 0.08, 0, z);
      esp.add(pad);
    });
  }
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.026, 14), metal(0xd5dee2, 0.4, 0.7));
  btn.position.set(-0.42, 0.042, 0.14);
  esp.add(btn);
  const reg = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.03, 0.085), chipMat);
  reg.position.set(0.4, 0.04, -0.14);
  esp.add(reg);

  /* --- terminal blok --- */
  const term = new THREE.Mesh(rounded(0.4, 0.13, 0.26, 0.014, 2), new THREE.MeshStandardMaterial({
    color: 0x22744b, roughness: 0.65, metalness: 0.15,
  }));
  term.position.set(0.45, deckY + 0.065, pcbZ + 0.3);
  term.castShadow = true;
  inside.add(term);
  for (let i = 0; i < 4; i++) {
    const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 10), metal(0xc8ced2, 0.35, 1));
    s2.position.set(0.31 + i * 0.093, deckY + 0.135, pcbZ + 0.3);
    inside.add(s2);
  }

  /* --- kondansatörler --- */
  [[1.18, pcbZ - 0.1, 0.045, 0.12], [1.3, pcbZ + 0.03, 0.034, 0.09]].forEach(([x, z, r, hh]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 16), new THREE.MeshStandardMaterial({
      color: 0x1e2d36, roughness: 0.42, metalness: 0.55,
    }));
    c.position.set(x, deckY + hh / 2, z);
    c.castShadow = true;
    inside.add(c);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.005, 16), metal(0x93a0a6, 0.3, 1));
    top.position.set(x, deckY + hh + 0.003, z);
    inside.add(top);
  });

  /* --- buzzer --- */
  const buzzerG = new THREE.Group();
  buzzerG.position.set(1.02, deckY, pcbZ + 0.02);
  inside.add(buzzerG);
  const buzzerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.125, 30), new THREE.MeshStandardMaterial({
    color: 0x0d1215, roughness: 0.5, metalness: 0.3,
  }));
  buzzerBody.position.y = 0.072;
  buzzerBody.castShadow = true;
  buzzerG.add(buzzerBody);
  const buzzerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.161, 0.161, 0.012, 30), new THREE.MeshStandardMaterial({
    color: 0x05080a, roughness: 0.75, metalness: 0.15,
  }));
  buzzerTop.position.y = 0.14;
  buzzerG.add(buzzerTop);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.013, 8), new THREE.MeshBasicMaterial({ color: 0x020405 }));
    hole.position.set(Math.cos(a) * 0.095, 0.145, Math.sin(a) * 0.095);
    buzzerG.add(hole);
  }
  const holeC = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.013, 12), new THREE.MeshBasicMaterial({ color: 0x020405 }));
  holeC.position.y = 0.145;
  buzzerG.add(holeC);

  /* --- LDR --- */
  const ldrG = new THREE.Group();
  ldrG.position.set(-1.3, deckY, pcbZ - 0.2);
  inside.add(ldrG);
  const ldrBase = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 16), new THREE.MeshStandardMaterial({
    color: 0xe8e2cf, roughness: 0.7,
  }));
  ldrBase.position.y = 0.008;
  ldrG.add(ldrBase);
  const ldrDomeMat = new THREE.MeshStandardMaterial({
    color: 0xff9b6a, roughness: 0.16, metalness: 0,
    emissive: 0xff6a2a, emissiveIntensity: 0.4, transparent: true, opacity: 0.94,
  });
  const ldrDome = new THREE.Mesh(new THREE.SphereGeometry(0.052, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2), ldrDomeMat);
  ldrDome.position.y = 0.016;
  ldrG.add(ldrDome);
  const zig = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0032, 6, 22), goldMat);
  zig.rotation.x = Math.PI / 2;
  zig.position.y = 0.011;
  ldrG.add(zig);

  /* --- LED'ler --- */
  const ledBlueMat = new THREE.MeshStandardMaterial({
    color: 0x4aa8ff, emissive: COL.blue, emissiveIntensity: 2.4, roughness: 0.2, metalness: 0.1,
  });
  const ledRedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b4d, emissive: COL.red, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.1,
  });
  function led(x, z, mat) {
    const g = new THREE.Group();
    g.position.set(x, deckY, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.024, 14), new THREE.MeshStandardMaterial({
      color: 0x111a1f, roughness: 0.7,
    }));
    base.position.y = 0.012;
    g.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    dome.position.y = 0.024;
    g.add(dome);
    inside.add(g);
    return dome;
  }
  const ledB = led(-0.2, pcbZ + 0.3, ledBlueMat);
  const ledR = led(0.02, pcbZ + 0.3, ledRedMat);

  const ledLightB = new THREE.PointLight(COL.blue, 0.0, 0.7, 2);
  ledLightB.position.set(-0.2, deckY + 0.08, pcbZ + 0.3);
  inside.add(ledLightB);
  const ledLightR = new THREE.PointLight(COL.red, 0.0, 0.65, 2);
  ledLightR.position.set(0.02, deckY + 0.08, pcbZ + 0.3);
  inside.add(ledLightR);

  /* --- ilaç tepsisi (arka, 4 bölme) --- */
  const tray = new THREE.Group();
  tray.position.set(0, floorY + 0.012, trayZ);
  inside.add(tray);

  const trayW = 2.92, trayD = 0.6, wallH = 0.16;
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x6f8288, roughness: 0.58, metalness: 0.16 });
  const trayBase = new THREE.Mesh(rounded(trayW, 0.026, trayD, 0.012, 2), trayMat);
  trayBase.position.y = 0.013;
  trayBase.castShadow = true;
  trayBase.receiveShadow = true;
  tray.add(trayBase);

  // dış duvarlar
  [[trayW, 0.024, 0, trayD / 2], [trayW, 0.024, 0, -trayD / 2]].forEach(([a, b, x, z]) => {
    const wll = new THREE.Mesh(rounded(a, wallH, b, 0.008, 2), trayMat);
    wll.position.set(x, wallH / 2, z);
    wll.castShadow = true;
    tray.add(wll);
  });
  [[0.024, trayD, trayW / 2], [0.024, trayD, -trayW / 2]].forEach(([a, b, x]) => {
    const wll = new THREE.Mesh(rounded(a, wallH, b, 0.008, 2), trayMat);
    wll.position.set(x, wallH / 2, 0);
    wll.castShadow = true;
    tray.add(wll);
  });

  // bölmeler + etiketler + haplar
  const bayW = trayW / 4;
  const labelCanvas = (n) => {
    const c = document.createElement("canvas");
    c.width = 192; c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(8,16,20,0.92)";
    ctx.fillRect(0, 0, 192, 96);
    ctx.fillStyle = "#8ff5e0";
    ctx.font = "700 56px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n).padStart(2, "0"), 96, 52);
    ctx.strokeStyle = "rgba(63,240,196,0.45)";
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, 188, 92);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const pillMats = [
    new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xe7b7bd, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xbdd1ea, roughness: 0.5 }),
  ];
  const pillGeo = new THREE.CapsuleGeometry(0.024, 0.038, 4, 10);
  const pills = [];   // { mesh, cx, z, vx, vz } — yer çekimi ile kayan haplar

  for (let c = 0; c < 4; c++) {
    const cx = -trayW / 2 + bayW * (c + 0.5);
    if (c > 0) {
      const wll = new THREE.Mesh(rounded(0.02, wallH - 0.016, trayD - 0.02, 0.006, 2), trayMat);
      wll.position.set(-trayW / 2 + bayW * c, (wallH - 0.016) / 2, 0);
      wll.castShadow = true;
      tray.add(wll);
    }
    // etiket ön duvarda
    const lab = new THREE.Mesh(
      new THREE.PlaneGeometry(0.15, 0.075),
      new THREE.MeshBasicMaterial({ map: labelCanvas(c + 1), transparent: true })
    );
    lab.position.set(cx, 0.075, trayD / 2 + 0.001);
    tray.add(lab);

    // haplar
    const n = 4 + (c % 2);
    for (let q = 0; q < n; q++) {
      const pill = new THREE.Mesh(pillGeo, pillMats[(c + q) % 3]);
      pill.rotation.set(Math.PI / 2, (q * 1.7) % Math.PI, Math.PI / 2 + ((q % 3) - 1) * 0.2);
      pill.position.set(
        cx + ((q % 3) - 1) * 0.09 + ((c % 2) ? 0.025 : -0.02),
        0.042,
        -0.13 + Math.floor(q / 3) * 0.16 + ((q % 2) ? 0.02 : -0.02)
      );
      pill.castShadow = true;
      tray.add(pill);
      pills.push({ mesh: pill, cx, vx: 0, vz: 0 });
    }

    // yarı saydam kapak
    const lid = new THREE.Mesh(
      rounded(bayW - 0.03, 0.012, trayD - 0.03, 0.005, 2),
      new THREE.MeshStandardMaterial({
        color: 0xcdece6, roughness: 0.08, metalness: 0.0,
        transparent: true, opacity: 0.22, depthWrite: false,
      })
    );
    lid.position.set(cx, wallH - 0.012, 0);
    tray.add(lid);
  }

  // tepsi tutamağı
  const handle = new THREE.Mesh(rounded(0.46, 0.026, 0.055, 0.01, 2), new THREE.MeshStandardMaterial({
    color: 0x63747a, roughness: 0.5, metalness: 0.5,
  }));
  handle.position.set(0, wallH + 0.01, trayD / 2 - 0.03);
  tray.add(handle);

  /* --- pil yuvası (sağ ön) --- */
  const batt = new THREE.Group();
  batt.position.set(1.3, deckY, pcbZ + 0.24);
  inside.add(batt);
  const battBody = new THREE.Mesh(rounded(0.34, 0.09, 0.24, 0.014, 2), new THREE.MeshStandardMaterial({
    color: 0x1a272e, roughness: 0.55, metalness: 0.3,
  }));
  battBody.position.y = 0.045;
  battBody.castShadow = true;
  batt.add(battBody);
  const battCell = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 16), new THREE.MeshStandardMaterial({
    color: 0x33444c, roughness: 0.35, metalness: 0.6,
  }));
  battCell.rotation.z = Math.PI / 2;
  battCell.position.y = 0.105;
  batt.add(battCell);

  /* --- kablolar --- */
  function wire(points, color, radius = 0.011) {
    const curve = new THREE.CatmullRomCurve3(points.map((pt) => new THREE.Vector3(...pt)));
    const geo = new THREE.TubeGeometry(curve, 44, radius, 6, false);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: new THREE.Color(color).multiplyScalar(0.8),
      roughness: 0.72, metalness: 0.05, envMapIntensity: 0.22,
    }));
    m.castShadow = true;
    inside.add(m);
    return m;
  }
  const wy = deckY + 0.012;
  wire([[-1.34, wy, pcbZ - 0.26], [-1.5, wy + 0.03, 0.02], [-1.46, wy + 0.05, -0.3], [-1.2, wy + 0.03, -0.42], [-1.02, wy + 0.01, -0.5]], 0xe05c5c, 0.011);
  wire([[-1.32, wy, pcbZ - 0.24], [-1.47, wy + 0.02, 0.04], [-1.43, wy + 0.035, -0.28], [-1.18, wy + 0.02, -0.4], [-1.0, wy + 0.01, -0.48]], 0x232b2f, 0.011);
  wire([[-1.3, wy, pcbZ - 0.22], [-1.44, wy + 0.015, 0.06], [-1.4, wy + 0.02, -0.26], [-1.16, wy + 0.02, -0.38], [-0.98, wy + 0.01, -0.47]], 0xe4c552, 0.009);
  wire([[0.9, wy, pcbZ - 0.05], [1.08, wy + 0.02, -0.12], [1.06, wy + 0.02, pcbZ + 0.02], [1.02, wy + 0.01, pcbZ + 0.12]], 0x3ff0c4, 0.009);
  wire([[0.3, wy, pcbZ + 0.2], [0.6, wy + 0.03, pcbZ + 0.28], [1.0, wy + 0.02, pcbZ + 0.3], [1.22, wy + 0.01, pcbZ + 0.26]], 0xff8a3d, 0.009);

  /* --- iç aydınlatma şeridi (üst iç kenar) --- */
  const innerStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.016, 0.028),
    new THREE.MeshStandardMaterial({
      color: 0xe6f7ff, emissive: 0xd2f0ff, emissiveIntensity: 1.5, roughness: 0.4,
    })
  );
  innerStrip.position.set(0, H / 2 - T - 0.03, D / 2 - T - 0.05);
  rig.add(innerStrip);

  // kapak malzemeleri (cutaway'de yumuşakça kaybolsun)
  const doorMats = [];
  door.traverse((o) => {
    if (o.isMesh && o.material && !Array.isArray(o.material)) {
      o.material = o.material.clone();
      o.material.userData.baseOpacity = o.material.opacity ?? 1;
      doorMats.push(o.material);
    }
  });

  /* --- iç aydınlatma (kapak açılınca içeri ışık) --- */
  const innerLight = new THREE.PointLight(0xd8f3ff, 0, 6.5, 1.6);
  innerLight.position.set(0.0, 0.42, 0.75);
  rig.add(innerLight);

  // önden içeri dolgu (gölgede kalan pertinaksı açar)
  const innerFill = new THREE.PointLight(0xdff2ff, 0, 4.2, 1.5);
  innerFill.position.set(0.1, 0.2, 1.6);
  rig.add(innerFill);

  // tepeden içeri vuran ana dolgu
  const innerSpot = new THREE.SpotLight(0xeaf7ff, 0, 7.5, Math.PI * 0.42, 0.55, 1.2);
  innerSpot.position.set(0.2, 1.9, 1.9);
  innerSpot.target.position.set(-0.15, -1.0, -0.1);
  rig.add(innerSpot);
  rig.add(innerSpot.target);

  /* ---------- Telefon ---------- */

  const phone = new THREE.Group();
  phone.position.set(2.46, -0.02, 1.26);
  phone.rotation.set(0.02, -0.36, -0.05);
  rig.add(phone);

  const phoneBodyMat = metal(0x0e1418, 0.36, 0.85);
  const phoneBody = new THREE.Mesh(rounded(1.02, 2.06, 0.1, 0.1, 4), phoneBodyMat);
  phoneBody.castShadow = true;
  phone.add(phoneBody);

  const phoneScreenMat = new THREE.MeshStandardMaterial({
    color: 0x05090b,
    roughness: 0.1,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveMap: makePhoneTexture(),
    emissiveIntensity: 0.92,
  });
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.86), phoneScreenMat);
  phoneScreen.position.set(0, 0, 0.052);
  phone.add(phoneScreen);

  const phoneCam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 14), new THREE.MeshStandardMaterial({
    color: 0x05080a, roughness: 0.2, metalness: 0.9,
  }));
  phoneCam.rotation.x = Math.PI / 2;
  phoneCam.position.set(-0.3, 0.84, 0.055);
  phone.add(phoneCam);

  phone.scale.setScalar(0.001);

  /* ---------- Etiket çapaları ---------- */

  const anchors = {
    esp32: new THREE.Object3D(),
    lcd: new THREE.Object3D(),
    buzzer: new THREE.Object3D(),
    leds: new THREE.Object3D(),
    ldr: new THREE.Object3D(),
  };
  anchors.esp32.position.set(-0.86, deckY + 0.3, pcbZ + 0.06);
  // LCD etiketi kapağa bağlı — cutaway'de kapak kaybolduğu için menteşe üstünde sabit.
  anchors.lcd.position.set(0.02, H / 2 - 0.10, D / 2 + 0.02);
  anchors.buzzer.position.set(1.02, deckY + 0.32, pcbZ + 0.02);
  anchors.leds.position.set(-0.09, deckY + 0.2, pcbZ + 0.3);
  anchors.ldr.position.set(-1.3, deckY + 0.18, pcbZ - 0.2);
  Object.entries(anchors).forEach(([k, a]) => {
    (k === "lcd" ? rig : inside).add(a);
  });

  /* ---------- Post-processing ---------- */

  let composer = null;
  let bloom = null;
  // Bloom yalnızca belirgin emissive yüzeylerde (LCD, LED, şerit) kalsın.
  // Yarım çözünürlükte çalıştırıp yukarı ölçekliyoruz: görüntü aynı, maliyet 1/4.
  function buildComposer() {
    if (composer || !quality.bloom) return;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.46, 0.72, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    syncComposerSize();
  }

  // Sahne tam çözünürlük, bloom yarım çözünürlük: aynı görünüm, ~4x ucuz.
  function syncComposerSize() {
    if (!composer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = renderer.getPixelRatio();
    composer.setSize(w, h);
    if (bloom) bloom.setSize(Math.floor(w * pr * 0.5), Math.floor(h * pr * 0.5));
  }
  buildComposer();

  /* ---------- Zaman çizelgesi ---------- */

  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const KEYS = [
    // yaw: kamera yatay açısı · pitch: yükseklik · dist: uzaklık
    // cx/cy: kutunun ekrandaki yeri (NDC) · rot: kutunun kendi dönüşü
    { // 0 · hero — metin solda, kutu sağda
      yaw: 0.54, pitch: 0.10, dist: 9.0, cx: 0.40, cy: 0.02, lift: 0,
      rotY: -0.30, door: 0, phone: 0, glow: 0.42, mdist: 1.26, mcy: 0.40, show: 1,
    },
    { // 1 · features — kartlar altta, kutu sağ üstte ve sönük
      yaw: 0.78, pitch: 0.24, dist: 18.5, cx: 0.58, cy: 0.24, lift: 0.02,
      rotY: -0.52, door: 0.02, phone: 0, glow: 0.42, mdist: 0.76, mcy: 0.52, show: 1,
    },
    { // 2 · films — filmler önde; kutu sağ üstte sönük (bölümde tamamen gizlenir)
      yaw: 0.74, pitch: 0.22, dist: 17.5, cx: 0.60, cy: 0.26, lift: 0.02,
      rotY: -0.46, door: 0.02, phone: 0, glow: 0.40, mdist: 0.8, mcy: 0.5, show: 0,
    },
    { // 3 · inside — cutaway: kapak yok, iç donanım tam kadrajda
      yaw: 0.30, pitch: 0.52, dist: 7.6, cx: -0.33, cy: 0.03, lift: 0,
      rotY: 0.16, door: 1, cut: 1, phone: 0, glow: 0.42, mdist: 1.32, mcy: 0.56, show: 1,
    },
    { // 4 · setup — gerçek uygulama ekranı sağda; 3D sahne sadece ambiyans
      yaw: 0.44, pitch: 0.10, dist: 10.4, cx: 0.10, cy: 0.0, lift: 0,
      rotY: -0.26, door: 0.04, phone: 0, glow: 0.36, mdist: 1.36, mcy: 0.52, show: 0,
    },
    { // 5 · indir — indirme bölümü, kutu sol altta sönük
      yaw: 0.82, pitch: 0.14, dist: 12.5, cx: -0.56, cy: -0.22, lift: 0.08,
      rotY: -0.92, door: 0.0, phone: 0, glow: 0.12, mdist: 1.4, mcy: 0.6, show: 0,
    },
    { // 6 · errors / footer
      yaw: 0.50, pitch: 0.11, dist: 17.5, cx: 0.72, cy: 0.56, lift: 0.0,
      rotY: -0.24, door: 0.0, phone: 0, glow: 0.34, mdist: 1.7, mcy: 0.62, show: 1,
    },
  ];

  const WORLD_UP = new THREE.Vector3(0, 1, 0);
  const _c = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();

  function camFromKey(k, aspect) {
    const mobile = aspect < 1.0;
    const fov = mobile ? 46 : aspect < 1.45 ? 36 : 34;
    const dist = k.dist * (mobile ? k.mdist : 1);
    const yaw = k.yaw;
    const pitch = mobile ? k.pitch + 0.16 : k.pitch;

    _c.set(0, k.lift, 0);
    _dir.set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch)
    );
    const pos = _c.clone().addScaledVector(_dir, dist);

    _fwd.copy(_c).sub(pos).normalize();
    _right.crossVectors(_fwd, WORLD_UP).normalize();
    _up.crossVectors(_right, _fwd).normalize();

    const halfH = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist;
    const halfW = halfH * aspect;
    const cx = mobile ? 0 : k.cx;
    const cy = mobile ? k.mcy : k.cy;

    // kamerayı kutunun ters yönüne bakıtınca kutu istenen tarafa kayar
    const target = _c.clone()
      .addScaledVector(_right, -cx * halfW)
      .addScaledVector(_up, -cy * halfH);

    return {
      pos, target, fov, rotY: k.rotY, door: k.door, cut: k.cut || 0, phone: k.phone,
      glow: k.glow, lift: k.lift, show: k.show ?? 1,
    };
  }

  const smooth = (a, b, x) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };

  /* Anahtarlar sadece pencere oranı değişince yeniden hesaplansın.
     Önceden her karede camFromKey 2 kez çağrılıp 4 vektör klonlanıyordu;
     bu GC baskısı kaydırma sırasında mikro takılma (jitter) üretiyordu. */
  let keyCache = null;
  let cacheAspect = 0;
  let cacheMobile = null;

  function ensureKeyCache(aspect) {
    const mobile = aspect < 1.0;
    if (keyCache && Math.abs(aspect - cacheAspect) < 0.002 && mobile === cacheMobile) return;
    cacheAspect = aspect;
    cacheMobile = mobile;
    keyCache = KEYS.map((k) => {
      const r = camFromKey(k, aspect);
      return {
        pos: r.pos, target: r.target, fov: r.fov, rotY: r.rotY,
        door: r.door, cut: r.cut, phone: r.phone, glow: r.glow, lift: r.lift, show: r.show,
      };
    });
  }

  const _camPos = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const targetS = new THREE.Vector3();
  const _targetNow = new THREE.Vector3();

  let t = 0;          // hedef zaman çizelgesi (0..5)
  let tSmooth = 0;    // yumuşatılmış
  let baseRotY = 0;
  let pointer = { x: 0, y: 0 };          // ham fare konumu
  let pointerS = { x: 0, y: 0 };         // yumuşatılmış (titremeyi engeller)
  let drag = { active: false, x: 0, y: 0, rx: 0, ry: 0, vx: 0, vy: 0 };
  let labelsOn = false;
  let labelSolo = null;
  let phoneScale = 0.001;
  let rigShow = 1;
  let doorAngle = 0;
  let doorFade = 0;
  let lastDOp = 1;
  let glow = 0.45;

  function setProgress(p) {
    t = Math.min(KEYS.length - 1, Math.max(0, p));
  }

  function setLabels(on) {
    labelsOn = on;
  }

  // Sadece verilen parçanın etiketi görünsün (hover/focus). null => otomatik mod.
  function setLabelSolo(id) {
    labelSolo = id || null;
  }

  // Belirli bölümlerde (ör. kurulum) 3D kutuyu tamamen gizle.
  let forceHide = false;
  function setRigVisible(on) {
    forceHide = !on;
  }

  /* ---------- Boyut ---------- */

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    syncComposerSize();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- Etkileşim ---------- */

  canvas.addEventListener("pointerdown", (e) => {
    drag.active = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    if (!drag.active) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.ry += dx * 0.006;
    drag.rx += dy * 0.004;
    drag.vx = dx * 0.0012;
    drag.vy = dy * 0.0008;
  });
  window.addEventListener("pointerup", () => { drag.active = false; });

  /* ---------- Etiketler ---------- */

  // Etiketler ekranda üst üste binmesin diye sabit ofsetler (px)
  const LABEL_OFFSET = {
    lcd:    { x: -10, y: -96 },
    buzzer: { x: 168, y: 8 },
    leds:   { x: 26, y: 130 },
    esp32:  { x: -120, y: 96 },
    ldr:    { x: -168, y: 28 },
  };

  const labelRefs = {};
  Object.entries(labelEls).forEach(([id, el]) => {
    if (el) labelRefs[id] = el;
  });

  const tmpV = new THREE.Vector3();
  function updateLabels() {
    if (!Object.keys(labelRefs).length) return;
    // Hiçbir etiket seçili değilse hepsini kapat (aksi hâlde son etiket ekranda kalıyordu).
    if (!labelSolo && !labelsOn) {
      Object.values(labelRefs).forEach((el) => el.classList.remove("is-on"));
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    Object.entries(labelRefs).forEach(([id, el]) => {
      const anchor = anchors[id];
      if (!anchor) return;
      anchor.getWorldPosition(tmpV);
      tmpV.project(camera);
      const visible = tmpV.z < 1 && (labelSolo ? labelSolo === id : labelsOn);
      const x = (tmpV.x * 0.5 + 0.5) * w;
      const y = (-tmpV.y * 0.5 + 0.5) * h;
      if (visible) {
        const off = LABEL_OFFSET[id] || { x: 0, y: 0 };
        const pad = 112;
        // metin sütunu sağda; etiketleri sol yarıda tut
        const maxX = w >= 900 ? w * 0.47 : w - pad;
        const px = Math.min(maxX, Math.max(pad, x + off.x));
        const py = Math.min(h - 40, Math.max(74, y + off.y));
        el.classList.add("is-on");
        el.style.transform =
          `translate(-50%,-50%) translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      } else {
        el.classList.remove("is-on");
      }
    });
  }

  /* ---------- Haplarda yer çekimi ---------- */

  const _gq = new THREE.Quaternion();
  const _gv = new THREE.Vector3();
  const PILL_Y = 0.042;
  const PILL_G = 2.6;

  function updatePills(dt, now) {
    if (!pills.length) return;
    // Dünyadaki "aşağı" yönünü tepsini yerel eksenine çevir.
    // Kutu yatınca yerel yer çekimi yana kayar, haplar aşağı tarafa düşer.
    tray.getWorldQuaternion(_gq).invert();
    _gv.set(0, -1, 0).applyQuaternion(_gq);
    const gx = _gv.x;
    const gz = _gv.z;
    const kick = drag.active ? Math.min(0.05, Math.hypot(drag.vx, drag.vy)) : 0;
    const damp = Math.exp(-dt * 4.4);
    const bayHalf = bayW / 2 - 0.03;
    const zHalf = trayD / 2 - 0.032;

    for (let k = 0; k < pills.length; k++) {
      const p = pills[k];
      p.vx = (p.vx + gx * PILL_G * dt) * damp;
      p.vz = (p.vz + gz * PILL_G * dt) * damp;
      if (kick > 0.001) {
        // Sürüklerken hafif sarsıntı: haplar birbirine çarpıyormuş gibi.
        p.vx += Math.sin(now * 8 + p.cx * 17) * kick * 1.8;
        p.vz += Math.cos(now * 6 + p.cx * 13) * kick * 1.8;
      }

      const m = p.mesh;
      m.position.x += p.vx * dt;
      m.position.z += p.vz * dt;

      const lx = p.cx - bayHalf;
      const hx = p.cx + bayHalf;
      if (m.position.x < lx) { m.position.x = lx; p.vx = Math.abs(p.vx) * 0.3; }
      else if (m.position.x > hx) { m.position.x = hx; p.vx = -Math.abs(p.vx) * 0.3; }
      if (m.position.z < -zHalf) { m.position.z = -zHalf; p.vz = Math.abs(p.vz) * 0.3; }
      else if (m.position.z > zHalf) { m.position.z = zHalf; p.vz = -Math.abs(p.vz) * 0.3; }

      m.position.y = PILL_Y;
      m.rotation.y += p.vx * dt * 1.7;
      m.rotation.z += p.vz * dt * 1.0;
    }
  }

  /* ---------- Adaptif kalite ---------- */

  let sampleFrames = 0;
  let sampleTime = 0;
  let degraded = 0;

  function evaluateQuality(rawDt) {
    // ilk 90 kareyi ölç, sonra tek seferlik karar ver (sürekli zıplamasın)
    if (degraded > 2) return;
    // Sekme arkada/örtükken rAF ~1 Hz'e düşüyor; bu "yavaş" değil, kısıtlama.
    // Ayrıca tek bir uzun kare (GC, sekme değişimi) ortalamayı bozmasın.
    if (document.hidden || rawDt > 0.12) {
      sampleFrames = 0;
      sampleTime = 0;
      return;
    }
    sampleFrames++;
    sampleTime += rawDt;
    if (sampleFrames < 90) return;
    const avg = sampleTime / sampleFrames;
    sampleFrames = 0;
    sampleTime = 0;

    if (avg > 0.026) {
      // ~38 fps altı: önce çözünürlük, sonra bloom
      if (quality.dpr > 1.0) {
        quality.dpr = Math.max(1.0, quality.dpr - 0.25);
        renderer.setPixelRatio(quality.dpr);
        resize();
      } else if (composer) {
        composer = null;
        bloom = null;
      } else {
        degraded = 3;
      }
      degraded++;
    } else {
      degraded = 3; // yeterli, bir daha dokunma
    }
  }

  /* ---------- Döngü ---------- */

  const clock = new THREE.Clock();
  let running = true;
  let firstFrame = true;

  const onFrameCbs = [];
  function onFrame(cb) { onFrameCbs.push(cb); }

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);

    const rawDt = clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    evaluateQuality(rawDt);
    tSmooth += (t - tSmooth) * (1 - Math.exp(-dt * 7.5));

    const i = Math.floor(tSmooth);
    const f = tSmooth - i;
    const e = smooth(0, 1, f);
    const a = KEYS[Math.min(KEYS.length - 1, i)];
    const b = KEYS[Math.min(KEYS.length - 1, i + 1)];

    const aspect = window.innerWidth / window.innerHeight;
    ensureKeyCache(aspect);
    const A = keyCache[i];
    const B = keyCache[Math.min(KEYS.length - 1, i + 1)];

    const camPos = _camPos.lerpVectors(A.pos, B.pos, e);
    const target = _target.lerpVectors(A.target, B.target, e);
    const rot = (A.rotY + (B.rotY - A.rotY) * e);
    const doorTarget = A.door + (B.door - A.door) * e;
    const cutTarget = A.cut + (B.cut - A.cut) * e;
    const phoneTarget = A.phone + (B.phone - A.phone) * e;
    const glowTarget = A.glow + (B.glow - A.glow) * e;
    const lift = A.lift + (B.lift - A.lift) * e;
    const showTarget = A.show + (B.show - A.show) * e;

    // Kamera konumu doğrudan tSmooth'tan geliyor: ayrıca lerp etmek
    // kaydırma sırasında hedefin gerisinde kalıp titreme üretiyordu.
    // fare etkisi: ham değeri değil, yumuşatılmış değeri kullan.
    // Ham değer kullanıldığında her mousemove kareyi zıplatıyordu.
    const pk = Math.min(1, dt * 7);
    pointerS.x += (pointer.x - pointerS.x) * pk;
    pointerS.y += (pointer.y - pointerS.y) * pk;
    // hedefi de yumuşat: bölümler arasında kamera rüzgâr gibi kayar
    const tk = 1 - Math.exp(-dt * 3.2);
    targetS.lerp(_target, tk);
    const targetNow = _targetNow.copy(targetS);

    camera.position.copy(camPos);
    camera.position.x += pointerS.x * 0.08;
    camera.position.y += -pointerS.y * 0.05;
    const fovTarget = A.fov + (B.fov - A.fov) * e;
    if (Math.abs(camera.fov - fovTarget) > 0.03) {
      camera.fov = fovTarget;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(targetNow);
    headlight.position.copy(camera.position);

    // kutu dönüşü
    baseRotY += (rot - baseRotY) * (1 - Math.exp(-dt * 7));
    rig.rotation.set(0.02, baseRotY, 0.0);
    rig.rotation.y += drag.ry;
    rig.rotation.x += drag.rx;
    rig.position.y = lift;
    rigShow += ((forceHide ? 0 : showTarget) - rigShow) * (1 - Math.exp(-dt * 5));
    rig.scale.setScalar(Math.max(0.0001, rigShow));

    // serbest bırakınca yavaşça toparla
    if (!drag.active) {
      const decay = Math.exp(-dt * 2.6);
      drag.ry *= decay;
      drag.rx *= decay;
    }
    drag.ry = Math.max(-0.6, Math.min(0.6, drag.ry));
    drag.rx = Math.max(-0.35, Math.min(0.35, drag.rx));

    // haplar yer çekimine göre kayar (kutu eğildikçe aşağı tarafa düşerler)
    updatePills(dt, clock.elapsedTime);

    // kapak
    doorAngle += (doorTarget * 1.86 - doorAngle) * (1 - Math.exp(-dt * 5.2));
    door.rotation.x = doorAngle;

    // cutaway: kapak malzemeleri yumuşakça silinir (iç donanım açığa çıkar)
    doorFade += (cutTarget - doorFade) * (1 - Math.exp(-dt * 4.2));
    const dOp = Math.max(0, 1 - doorFade);
    if (Math.abs(dOp - lastDOp) > 0.004) {
      lastDOp = dOp;
      door.visible = dOp > 0.02;
      for (let mi = 0; mi < doorMats.length; mi++) {
        const m = doorMats[mi];
        const base = m.userData.baseOpacity;
        m.transparent = dOp < 0.985 || base < 1;
        m.opacity = base * dOp;
        m.depthWrite = dOp > 0.85 && base > 0.9;
      }
    }

    window.__dbg = { cutTarget, doorFade, dOp, nMat: doorMats.length, tSmooth, A: i };
    // telefon
    phoneScale += (phoneTarget - phoneScale) * (1 - Math.exp(-dt * 5));
    phone.scale.setScalar(Math.max(0.001, phoneScale * 0.74));
    phone.position.y = 0.06 + Math.sin(clock.elapsedTime * 0.9) * 0.03 * phoneScale;

    // LED nefesi
    const breathe = 0.75 + Math.sin(clock.elapsedTime * 1.7) * 0.25;
    const doorOpen = Math.min(1, Math.max(0, doorAngle / 1.1));
    ledBlueMat.emissiveIntensity = 1.7 + breathe * 1.1;
    ledRedMat.emissiveIntensity = 1.1 + (1 - breathe) * 1.6;
    ledLightB.intensity = (0.28 + breathe * 0.22) * doorOpen;
    ledLightR.intensity = (0.16 + (1 - breathe) * 0.2) * doorOpen;
    stripMat.emissiveIntensity = 1.2 + breathe * 0.7;
    lcdMat.emissiveIntensity = 1.05 + breathe * 0.12;

    // iç aydınlatma: kapak açıldıkça / cutaway'de yükselir
    const openAmt = Math.max(doorOpen, doorFade);
    innerLight.intensity = openAmt * 6.2;
    innerSpot.intensity = openAmt * 9.0;
    innerFill.intensity = openAmt * 2.6;

    // bloom şiddeti bölüme göre
    if (bloom) {
      bloom.strength += (glowTarget - bloom.strength) * Math.min(1, dt * 3);
    }

    // toz hareketi
    dust.rotation.y += dt * 0.012;

    // ilk kare: kamera ışınlanmasın
    if (firstFrame) {
      camera.position.copy(camPos);
      camera.lookAt(target);
      firstFrame = false;
    }

    updateLabels();
    onFrameCbs.forEach((cb) => cb({ camera, tSmooth, dt }));

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
    } else if (!running) {
      running = true;
      clock.getDelta();
      frame();
    }
  });

  frame();

  return {
    setProgress,
    setLabels,
    setLabelSolo,
    setRigVisible,
    onFrame,
    get responsive() { return isNarrow(); },
    dispose() {
      running = false;
      renderer.dispose();
    },
  };
}
