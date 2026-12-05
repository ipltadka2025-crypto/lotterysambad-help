/**
 * Old result poster gallery.
 *
 * Progressive enhancement: the server-rendered poster grid is the page's
 * baseline. When WebGL is available this module replaces it with a curved
 * Three.js carousel of the same posters. Every poster still links to its
 * result page, and the caption below the stage exposes the current result to
 * keyboard and screen-reader users.
 */
import * as THREE from "./vendor/three.module.min.js";

const stage = document.querySelector("[data-old-stage]");
if (stage) {
  try {
    init(stage);
  } catch {
    /* Keep the fallback grid: WebGL is an enhancement, not a requirement. */
  }
}

function init(stage) {
  const canvas = stage.querySelector("[data-old-canvas]");
  const fallback = stage.querySelector("[data-old-fallback]");
  const hud = stage.querySelector("[data-old-hud]");
  const dotsWrap = stage.querySelector("[data-old-dots]");
  const cards = Array.from(stage.querySelectorAll("[data-old-card]"));
  if (!canvas || cards.length < 3) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    return;
  }

  renderer.setClearAlpha(0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  const carousel = new THREE.Group();
  scene.add(carousel);

  const POSTER_H = 3.42;
  const POSTER_W = POSTER_H * (540 / 810);
  const ANGLE = 0.455;
  const RADIUS = 5.9;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  /* Rounded poster plane with normalised UVs (ShapeGeometry UVs follow the
   * shape's coordinate space, so remap them to 0..1 for the texture). */
  const geometry = (() => {
    const w = POSTER_W;
    const h = POSTER_H;
    const r = 0.11;
    const x = -w / 2;
    const y = -h / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    const geo = new THREE.ShapeGeometry(shape, 10);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
    }
    uv.needsUpdate = true;
    return geo;
  })();

  /* One radial shadow texture, reused under every poster. */
  const shadowTexture = (() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(0,0,0,0.42)");
    g.addColorStop(0.55, "rgba(0,0,0,0.16)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  const loader = new THREE.TextureLoader();
  let texturesReady = 0;
  let texturesFailed = 0;
  const items = cards.map((card, index) => {
    const holder = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.index = index;
    mesh.userData.href = card.getAttribute("href") || "";
    holder.add(mesh);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(POSTER_W * 1.18, 1.15),
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -POSTER_H / 2 - 0.16;
    shadow.renderOrder = -1;
    holder.add(shadow);

    holder.userData = { index, mesh, shadow, fade: 1, ready: false };
    carousel.add(holder);

    const img = card.querySelector("img");
    loader.load(
      img?.currentSrc || img?.src || "",
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = maxAniso;
        material.map = texture;
        material.needsUpdate = true;
        holder.userData.ready = true;
        texturesReady += 1;
        publishDebug();
      },
      undefined,
      () => {
        material.color.set(0x1d2c26);
        holder.userData.ready = true;
        texturesFailed += 1;
        publishDebug();
      },
    );

    return holder;
  });

  /* Gold dust: a cheap depth cue behind the carousel. */
  const dust = (() => {
    const count = 150;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = -2 - Math.random() * 8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.045,
      color: 0xc9a44a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    return points;
  })();

  const count = items.length;
  let current = 0;
  let target = 0;
  let hovered = -1;
  let dragging = false;
  let dragged = 0;
  let lastX = 0;
  let visible = true;
  let raf = 0;
  let revealed = false;

  const pointer = new THREE.Vector2(-10, -10);
  const raycaster = new THREE.Raycaster();

  function publishDebug() {
    stage.__oldResults = { revealed, count, textures: texturesReady, failed: texturesFailed };
  }

  const openLink = hud?.querySelector("[data-old-open]");
  const metaText = hud?.querySelector("[data-old-meta]");
  const prev = hud?.querySelector("[data-old-prev]");
  const next = hud?.querySelector("[data-old-next]");
  const dots = [];

  if (dotsWrap) {
    cards.forEach((card, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "old-dot";
      dot.setAttribute("aria-label", `Show old result ${index + 1} of ${count}`);
      dot.addEventListener("click", () => setTarget(index));
      dotsWrap.append(dot);
      dots.push(dot);
    });
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function setTarget(index) {
    target = clamp(index, 0, count - 1);
    updateLabels();
  }

  function updateLabels() {
    const index = clamp(Math.round(target), 0, count - 1);
    const card = cards[index];
    const label = card.dataset.label || "Old result";
    const series = card.dataset.series || "";
    const first = card.dataset.first || "";
    if (openLink) {
      openLink.href = card.getAttribute("href") || "/results/";
      openLink.textContent = `${label} · ${series} ${first}`.trim();
    }
    if (metaText) {
      metaText.textContent = card.dataset.name || "";
    }
    dots.forEach((dot, i) => {
      dot.classList.toggle("active", i === index);
      dot.setAttribute("aria-current", i === index ? "true" : "false");
    });
    if (prev) prev.disabled = target <= 0;
    if (next) next.disabled = target >= count - 1;
  }

  function layout(time) {
    for (let i = 0; i < count; i += 1) {
      const item = items[i];
      const rel = i - current;
      const angle = rel * ANGLE;
      item.position.x = Math.sin(angle) * RADIUS;
      item.position.z = Math.cos(angle) * RADIUS - RADIUS;
      item.rotation.y = -angle;
      const distance = Math.abs(rel);
      item.visible = distance < 4.2;
      const fade = clamp(1.08 - Math.max(0, distance - 1.35) * 0.42, 0, 1);
      item.userData.fade = fade;
      const wanted = i === hovered && !dragging && !reduceMotion ? 1.045 : 1;
      item.scale.x += (wanted - item.scale.x) * 0.14;
      item.scale.y = item.scale.x;
      item.scale.z = item.scale.x;
    }
    carousel.position.y = reduceMotion ? 0 : Math.sin(time * 0.7) * 0.045;
    dust.rotation.y = reduceMotion ? 0 : Math.sin(time * 0.08) * 0.12;
  }

  function paint() {
    for (const item of items) {
      const { mesh, shadow, fade, ready } = item.userData;
      mesh.material.opacity = ready ? fade : 0;
      shadow.material.opacity = 0.36 * fade;
    }
  }

  function pick(event) {
    const rect = stage.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(items, true);
    if (!hits.length) return null;
    const found = hits.find((hit) => typeof hit.object.userData.index === "number");
    return found ? found.object.userData.index : null;
  }

  function resize() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, 0.1, camera.aspect < 0.85 ? 8.9 : 7.25);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    if (!dragging) {
      if (reduceMotion) {
        current = target;
      } else {
        current += (target - current) * 0.14;
        if (Math.abs(target - current) < 0.0015) current = target;
      }
    }
    layout(now / 1000);
    paint();
    renderer.render(scene, camera);
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest("a, button")) return;
    dragging = true;
    dragged = 0;
    lastX = event.clientX;
    stage.setPointerCapture?.(event.pointerId);
    stage.classList.add("is-dragging");
  });

  stage.addEventListener("pointermove", (event) => {
    if (dragging) {
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      dragged += Math.abs(dx);
      current -= dx * 0.0046;
      if (current < 0) current *= 0.34;
      if (current > count - 1) current = count - 1 + (current - (count - 1)) * 0.34;
      return;
    }
    const over = pick(event);
    if (over !== hovered) {
      hovered = over;
      canvas.style.cursor = over === null ? "grab" : "pointer";
    }
  });

  function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    canvas.style.cursor = "grab";
    if (dragged < 7) {
      const over = pick(event);
      if (over === null) {
        setTarget(Math.round(current));
      } else if (over === clamp(Math.round(target), 0, count - 1)) {
        const href = cards[over].getAttribute("href");
        if (href) window.location.href = href;
      } else {
        setTarget(over);
      }
    } else {
      setTarget(Math.round(current));
    }
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", () => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    setTarget(Math.round(current));
  });
  stage.addEventListener("pointerleave", () => {
    if (dragging) return;
    hovered = -1;
    canvas.style.cursor = "grab";
  });

  stage.setAttribute("tabindex", "0");
  stage.setAttribute(
    "aria-label",
    "Old result poster gallery. Use the left and right arrow keys to browse, Enter to open the selected result.",
  );

  stage.addEventListener("keydown", (event) => {
    if (event.target !== stage) return;
    const index = clamp(Math.round(target), 0, count - 1);
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setTarget(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setTarget(index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setTarget(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setTarget(count - 1);
    } else if (event.key === "Enter") {
      const href = cards[index].getAttribute("href");
      if (href) window.location.href = href;
    }
  });

  prev?.addEventListener("click", () => setTarget(Math.round(target) - 1));
  next?.addEventListener("click", () => setTarget(Math.round(target) + 1));

  /* Clicking the active dot should not reload the page. */
  dotsWrap?.addEventListener("click", (event) => event.preventDefault());

  stage.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) < Math.abs(event.deltaY)) return;
      event.preventDefault();
      setTarget(Math.round(target) + (event.deltaX > 0 ? 1 : -1));
    },
    { passive: false },
  );

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { rootMargin: "120px" },
    ).observe(stage);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(stage);
  } else {
    window.addEventListener("resize", resize);
  }

  resize();
  layout(0);
  paint();
  renderer.render(scene, camera);

  stage.classList.add("is-3d");
  if (fallback) fallback.hidden = true;
  if (hud) hud.hidden = false;
  if (dotsWrap) dotsWrap.hidden = false;
  updateLabels();
  canvas.style.cursor = "grab";
  revealed = true;
  publishDebug();
  start();

  window.addEventListener("pagehide", () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    renderer.dispose();
  });

  /* Exposed for quick manual checks in the console. */
  stage.__oldResults = { revealed, count, textures: texturesReady, failed: texturesFailed };
}
