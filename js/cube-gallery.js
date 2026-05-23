(() => {
  const root = document.getElementById("gallery");
  if (!root) return;

  const IMAGE_SRCS = [
    "https://assets.codepen.io/573855/demo-raw-01.webp",
    "https://assets.codepen.io/573855/demo-raw-02.webp",
    "https://assets.codepen.io/573855/demo-raw-03.webp",
    "https://assets.codepen.io/573855/demo-raw-04.webp",
    "https://assets.codepen.io/573855/demo-raw-05.webp",
    "https://assets.codepen.io/573855/demo-raw-06.webp"
  ];

  const IMAGE_ASPECTS = [1, 1, 1, 1, 1, 1];

  const FACE_NAMES = [
    "DESCENT",
    "REBELLION",
    "MOO WALK",
    "BAD ART",
    "NO RULES",
    "SUPER"
  ];

  const SWAP_RADIUS = 3;
  /** Last fraction of gallery scroll: finish cube + ease into next section */
  const EXIT_ZONE = 0.16;
  const EXIT_OVERSCROLL = 0.1;

  const N = IMAGE_SRCS.length;
  const STOPS = buildStops(N);

  const stopIndex = (s) => Math.min(N - 1, Math.floor(s * (N - 1)));

  function faceAtStop(i) {
    if (i < 6) return i;
    return 1 + ((i - 2) % 4);
  }

  function buildStops(n) {
    const base = [
      { rx: 90, ry: 0 },
      { rx: 0, ry: 0 },
      { rx: 0, ry: -90 },
      { rx: 0, ry: -180 },
      { rx: 0, ry: -270 },
      { rx: -90, ry: -360 }
    ];
    const out = base.slice(0, Math.min(n, 6));
    for (let i = 6; i < n; i++) {
      out.push({ rx: 0, ry: -360 - (i - 6) * 90 });
    }
    return out;
  }

  const dom = {
    cube: root.querySelector("#cube"),
    faces: [...root.querySelectorAll(".face")],
    scrollEl: root.querySelector("#scroll_container"),
    strip: root.querySelector("#scene_strip"),
    hudPct: root.querySelector("#hud_pct"),
    progFill: root.querySelector("#prog_fill"),
    sceneName: root.querySelector("#scene_name")
  };

  if (!dom.scrollEl || !dom.cube) return;

  for (let i = dom.scrollEl.querySelectorAll("section").length; i < N; i++) {
    const sec = document.createElement("section");
    sec.id = `s${i}`;
    dom.scrollEl.appendChild(sec);
  }

  dom.strip.innerHTML = "";
  for (let i = 0; i < N; i++) {
    const a = document.createElement("a");
    a.href = `#s${i}`;
    a.className = "scene-dot" + (i === 0 ? " active" : "");
    dom.strip.appendChild(a);
  }

  const sceneDots = [...root.querySelectorAll(".scene-dot")];
  const sections = [...dom.scrollEl.querySelectorAll("section")];

  const faceImgIdx = new Array(6).fill(-1);
  let currentStop = -1;

  const imagePromises = new Map();

  let galleryTop = 0;
  let maxScroll = 1;

  const getGalleryMetrics = () => {
    const rect = root.getBoundingClientRect();
    galleryTop = root.offsetTop;
    const height = root.offsetHeight;
    maxScroll = Math.max(1, height - innerHeight);
    return { galleryTop, maxScroll, rect };
  };

  const rawScrollProgress = (y = scrollY) => {
    const { galleryTop: top, maxScroll: max } = getGalleryMetrics();
    return (y - top) / max;
  };

  const scrollProgress = (y = scrollY) =>
    Math.max(0, Math.min(1 + EXIT_OVERSCROLL, rawScrollProgress(y)));

  const toCubeProgress = (raw) => {
    const s = Math.max(0, Math.min(1, raw));
    const pivot = 1 - EXIT_ZONE;
    const endRot = 0.94;
    if (s <= pivot) return (s / pivot) * endRot;
    const t = (s - pivot) / EXIT_ZONE;
    const eased = 1 - Math.pow(1 - t, 3);
    return endRot + eased * (1 - endRot);
  };

  const exitBlend = (raw, deltaY) => {
    if (deltaY <= 0 || raw <= 1 - EXIT_ZONE) return 0;
    const t = Math.min(1, (raw - (1 - EXIT_ZONE)) / EXIT_ZONE);
    return t * t;
  };

  const isGalleryActive = () => {
    const rect = root.getBoundingClientRect();
    return rect.top <= innerHeight * 0.15 && rect.bottom >= innerHeight * 0.85;
  };

  const canHijackWheel = (deltaY) => {
    if (!isGalleryActive()) return false;
    const raw = rawScrollProgress();
    if (deltaY < 0 && raw <= 0) return false;
    if (deltaY > 0 && raw >= 1 + EXIT_OVERSCROLL) return false;
    return true;
  };

  const getActiveSrc = (imgIdx) => IMAGE_SRCS[imgIdx];

  const preloadImage = (src) => {
    if (imagePromises.has(src)) return imagePromises.get(src);
    const p = (async () => {
      const img = new Image();
      img.src = src;
      await img.decode().catch(() => {});
      return img;
    })();
    imagePromises.set(src, p);
    return p;
  };

  IMAGE_SRCS.forEach((src) => preloadImage(src));

  async function setFaceImage(faceIdx, imgIdx, force = false) {
    if (!force && faceIdx === faceAtStop(currentStop)) return;
    if (!force && faceImgIdx[faceIdx] === imgIdx) return;
    faceImgIdx[faceIdx] = imgIdx;

    const src = getActiveSrc(imgIdx);
    const face = dom.faces[faceIdx];

    await preloadImage(src);

    if (faceImgIdx[faceIdx] !== imgIdx) return;

    let img = face.querySelector("img");
    if (!img) {
      img = new Image();
      face.appendChild(img);
    }
    img.alt = FACE_NAMES[imgIdx] ?? "";
    img.src = src;
    img.style.objectFit = (IMAGE_ASPECTS[imgIdx] ?? 1) !== 1 ? "contain" : "";
  }

  const refreshFaceImages = () => {
    const snapshot = [...faceImgIdx];
    faceImgIdx.fill(-1);
    snapshot.forEach((imgIdx, faceIdx) => {
      if (imgIdx !== -1) setFaceImage(faceIdx, imgIdx, true);
    });
  };

  for (let i = 0; i < Math.min(N, 6); i++) {
    if (IMAGE_SRCS[i]) setFaceImage(i, i, true);
  }

  function checkImageSwaps(smooth) {
    const base = stopIndex(smooth);
    for (let offset = -SWAP_RADIUS; offset <= SWAP_RADIUS; offset++) {
      if (offset === 0) continue;
      const si = base + offset;
      if (si < 0 || si >= N) continue;
      setFaceImage(faceAtStop(si), si);
    }
  }

  let lastFaceIdx = -1;

  const updateHUD = (s) => {
    const p = Math.round(s * 100);
    const si = sectionIndexFromScroll(scrollY);
    currentStop = si;
    if (dom.hudPct) dom.hudPct.textContent = String(p).padStart(3, "0") + "%";
    if (dom.progFill) dom.progFill.style.width = `${p}%`;
    if (si !== lastFaceIdx) {
      lastFaceIdx = si;
      const name = FACE_NAMES[si] ?? "";
      if (dom.sceneName) dom.sceneName.textContent = name;
      sceneDots.forEach((d, i) => d.classList.toggle("active", i === si));
    }
  };

  const easeIO = (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t);

  const setCubeTransform = (s) => {
    if (N < 2 || STOPS.length < 2) return;
    const cubeS = toCubeProgress(s);
    const t = cubeS * (N - 1);
    const i = Math.min(Math.floor(t), N - 2);
    const f = easeIO(t - i);
    const a = STOPS[i];
    const b = STOPS[i + 1];
    const rx = a.rx + (b.rx - a.rx) * f;
    const ry = a.ry + (b.ry - a.ry) * f;
    dom.cube.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  };

  let sectionTops = [];

  const buildSectionTops = () => {
    const top = root.offsetTop;
    sectionTops = sections.map((s) => top + s.offsetTop);
  };

  const sectionIndexFromScroll = (y) => {
    const mid = y + innerHeight * 0.5;
    let idx = 0;
    for (let i = 0; i < sectionTops.length; i++) {
      if (mid >= sectionTops[i]) idx = i;
    }
    return Math.min(idx, N - 1);
  };

  const mqSmall = window.matchMedia("(max-width: 56.25em)");

  let lastScrollHeight = 0;
  let lastInnerHeight = 0;

  const resize = () => {
    const h = root.offsetHeight;
    const vh = innerHeight;
    if (h === lastScrollHeight && vh === lastInnerHeight) return;
    lastScrollHeight = h;
    lastInnerHeight = vh;
    getGalleryMetrics();
    buildSectionTops();
  };

  resize();

  let tgt = scrollProgress();
  let smooth = tgt;
  let velocity = 0;

  const ease = 0.1;
  const dynamicFriction = (v) => (Math.abs(v) > 200 ? 0.8 : 0.9);

  window.addEventListener("resize", () => {
    resize();
    tgt = scrollProgress();
    smooth = tgt;
  });

  let resizePending = false;
  const ro = new ResizeObserver(() => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => {
      resize();
      tgt = scrollProgress();
      smooth = tgt;
      resizePending = false;
    });
  });
  ro.observe(root);

  window.addEventListener(
    "scroll",
    () => {
      tgt = scrollProgress();
    },
    { passive: true }
  );

  window.addEventListener(
    "wheel",
    (e) => {
      if (!canHijackWheel(e.deltaY)) return;
      const linePx = 16;
      const pagePx = innerHeight * 0.9;
      const delta =
        e.deltaMode === 1
          ? e.deltaY * linePx
          : e.deltaMode === 2
            ? e.deltaY * pagePx
            : e.deltaY;
      if (Math.abs(delta) < 5) return;
      e.preventDefault();
      stopAnchorAnim();

      const raw = rawScrollProgress();
      const blend = exitBlend(raw, delta);
      const custom = 1 - blend * 0.82;

      velocity += delta * custom;
      velocity = Math.max(-600, Math.min(600, velocity));

      if (blend > 0) {
        window.scrollBy(0, delta * blend * 0.45);
      }
    },
    { passive: false }
  );

  const revealEls = [
    ...root.querySelectorAll(
      ".tag, h1, h2, .body-text, .stat-row, .cta, .cta-back, .h-line"
    )
  ];

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.1, root: null }
  );
  revealEls.forEach((el) => io.observe(el));

  let lastNow = performance.now();

  const frame = (now) => {
    requestAnimationFrame(frame);

    if (document.hidden) {
      lastNow = now;
      return;
    }

    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;

    velocity *= Math.pow(dynamicFriction(velocity), dt * 60);
    if (Math.abs(velocity) < 0.01) velocity = 0;

    if (Math.abs(velocity) > 0.2 && isGalleryActive()) {
      const { galleryTop: top, maxScroll: max } = getGalleryMetrics();
      const minY = top;
      const maxY = top + max * (1 + EXIT_OVERSCROLL);
      const next = Math.max(minY, Math.min(scrollY + velocity * ease, maxY));
      const rawNext = (next - top) / max;
      if (rawNext > 1 - EXIT_ZONE && velocity > 0) {
        velocity *= 1 - exitBlend(rawNext, velocity) * 0.55;
      }
      window.scrollTo(0, next);
      tgt = scrollProgress(next);
    }

    const followRate = tgt > 1 - EXIT_ZONE ? 18 : 8;
    smooth += (tgt - smooth) * (1 - Math.exp(-dt * followRate));
    smooth = Math.max(0, Math.min(1 + EXIT_OVERSCROLL, smooth));

    const cubeSmooth = Math.min(1, toCubeProgress(Math.min(1, smooth)));

    updateHUD(Math.min(1, smooth));
    checkImageSwaps(cubeSmooth);
    setCubeTransform(Math.min(1, smooth));
  };

  requestAnimationFrame(frame);

  let anchorAnim = null;
  let isAnchorScrolling = false;

  const stopAnchorAnim = () => {
    if (anchorAnim) {
      cancelAnimationFrame(anchorAnim);
      anchorAnim = null;
    }
    isAnchorScrolling = false;
  };

  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const smoothScrollToY = (targetY, duration = 900) => {
    stopAnchorAnim();
    velocity = 0;
    isAnchorScrolling = true;
    const startY = window.scrollY;
    const diff = targetY - startY;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const y = startY + diff * easeInOutCubic(p);
      window.scrollTo(0, y);
      tgt = scrollProgress(y);
      smooth = tgt;
      if (p < 1) {
        anchorAnim = requestAnimationFrame(tick);
      } else {
        anchorAnim = null;
        isAnchorScrolling = false;
      }
    };
    anchorAnim = requestAnimationFrame(tick);
  };

  window.addEventListener("touchstart", stopAnchorAnim, { passive: true });
  window.addEventListener("mousedown", stopAnchorAnim, { passive: true });
  window.addEventListener("keydown", stopAnchorAnim);

  root.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#s"]');
    if (!a) return;
    const target = dom.scrollEl.querySelector(a.getAttribute("href"));
    if (!target) return;
    e.preventDefault();
    const isHero = a.getAttribute("href") === "#s0";
    const idx = sections.indexOf(target);
    const baseY =
      idx >= 0
        ? sectionTops[idx]
        : root.offsetTop + target.offsetTop;
    const extraOffset =
      mqSmall.matches && !isHero
        ? Math.max(0, target.offsetHeight - innerHeight)
        : 0;
    smoothScrollToY(Math.max(0, baseY + extraOffset));
  });
})();
