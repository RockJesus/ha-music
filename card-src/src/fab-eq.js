// 右下角悬浮唱片的环形音频律动。
// 参考公开的 rj-pl-eq 环形律动：36 根镜像柱围绕唱片的 12 点低频 / 6 点高频分布，
// 颜色从紫色过渡到青色，并叠加唱片轻微脉冲与外圈辉光。
// HA 的音频由服务端播放，页面拿不到原始采样，因此以歌曲元数据和 media_position 驱动。
import { clamp, hashString } from "./util.js";
import { nextFrame, cancelFrame } from "./tick.js";

const SIZE = 104;
const BARS = 36;
const MAX_BARS = 192;
const DPR = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
const states = new WeakMap();
const FALLBACK_ACCENT = ["#7b5cff", "#2ee6c5"];

function parseHex(value) {
  const text = String(value || "").replace("#", "");
  if (text.length === 3) {
    return [0, 1, 2].map((i) => parseInt(text[i] + text[i], 16));
  }
  if (text.length === 6) {
    return [0, 2, 4].map((i) => parseInt(text.slice(i, i + 2), 16));
  }
  return [123, 92, 255];
}

function blend(a, b, t) {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return ca.map((value, i) => Math.round(value + (cb[i] - value) * t));
}

function rgba(color, alpha) {
  const [r, g, b] = color;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function paint(canvas, bars, glow, step = 1) {
  const state = states.get(canvas);
  if (!state?.ctx) return;
  const { ctx } = state;
  state.lastLevels = bars;
  const size = state.size || SIZE;
  const r0 = state.r0 || 33.5;
  const dpr = state.dpr || DPR;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const R = size / 2;
  const edge = Number.isFinite(state.edge) ? state.edge : 8;
  // 起始半径必须给末端留够余量：小封面（紧凑格里 80px 上下）画布半径只有
  // 封面半径 + 几像素，原来的 4px 最小柱长会把柱尖画到画布外，整圈音柱被
  // 方形画布边缘削平，看起来像被裁切。这里把起点压回画布内并限制柱长。
  const startR = Math.min(r0, Math.max(4, R - edge - 3));
  const maxLen = Math.max(0, R - edge - 1.5 - startR);
  const accent = state.accent || FALLBACK_ACCENT;
  const barCount = state.barCount || BARS;
  const half = barCount / 2;
  const glowOn = state.applyShadow !== false;
  const progress = Number.isFinite(state.progress) ? state.progress : -1;
  ctx.lineCap = state.cap || "round";
  ctx.shadowBlur = glowOn ? 5 + glow * 7 : 0;

  for (let i = 0; i < barCount; i += 1) {
    const v = clamp(bars[i] || 0, 0, 1);
    // 音柱只负责实时频谱，不按进度压暗；进度由内圈细弧单独表达。
    // 进度从 6 点方向顺时针增长，与圆形拖动方向一致。
    ctx.shadowBlur = glowOn ? 5 + glow * 7 : 0;
    const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
    // 静态底长 3.2px 也要受 maxLen 约束，否则小画布里柱尖仍会越过边缘被削掉。
    const len = Math.min(3.2 + Math.pow(v, 1.05) * maxLen, Math.max(0.6, maxLen));
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const t = Math.abs(Math.sin(angle));
    const color = blend(accent[0], accent[1], t);
    const alpha = 0.5 + v * 0.48;
    const x0 = R + c * startR;
    const y0 = R + s * startR;
    const x1 = R + c * (startR + len);
    const y1 = R + s * (startR + len);
    // 低频段（靠近 12 点 / 6 点）加一层冷白余韵，和下方频谱的残影同款：
    // 比实柱更淡更粗、回落更慢，鼓点砸下去后柱尖外面还有一圈余光。
    if (!state.ringGhost || state.ringGhost.length !== barCount) {
      state.ringGhost = new Array(barCount).fill(0);
    }
    const gPrev = state.ringGhost[i] || 0;
    const g = v > gPrev ? v : gPrev * Math.pow(0.9, step);
    state.ringGhost[i] = g;
    const lowZone = clamp((t - 0.58) / 0.42, 0, 1);
    if (lowZone > 0.05 && g > 0.08) {
      const ghostLen = Math.min(
        3.2 + Math.pow(g, 1.05) * maxLen,
        Math.max(0.6, maxLen),
      );
      const gx1 = R + c * (startR + ghostLen);
      const gy1 = R + s * (startR + ghostLen);
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = rgba(parseHex("#B9B4FF"), (0.09 + (g - v) * 0.12) * lowZone);
      ctx.lineWidth = (state.lineWidth || 3) * 1.7;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(gx1, gy1);
      ctx.stroke();
      ctx.shadowBlur = glowOn ? 5 + glow * 7 : 0;
    }
    // 柱底保留少量 alpha，让每一根柱都从根部可见；若从 0 渐入，
    // 短柱只剩外端几个像素，整圈会退化成虚线，看起来像音柱缺失。
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, rgba(color, alpha * 0.22));
    grad.addColorStop(0.18, rgba(color, alpha * 0.28));
    grad.addColorStop(0.46, rgba(color, alpha * 0.62));
    grad.addColorStop(1, rgba(color, alpha));
    ctx.strokeStyle = grad;
    ctx.shadowColor = rgba(color, 0.12 + glow * 0.26);
    ctx.lineWidth = state.lineWidth || 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // 上半环加一道近白亮芯，让紫色一端在深色背景上仍能读出柱长。
    const core = clamp((t - 0.3) / 0.45, 0, 1);
    if (core > 0.01) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255, 255, 255, ${((0.05 + v * 0.24) * core).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.shadowBlur = glowOn ? 5 + glow * 7 : 0;
    }
  }
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  // 进度弧必须画在封面圆之外：画布在封面下面（z-index 低于封面），
  // 只要弧半径小于封面半径就会被封面整条挡住，看得见封面却看不见进度。
  // 所以这里用调用方给的真实半径（封面半径 + 1.5px）贴住封面边缘画。
  if (progress >= 0) {
    const arcR = Number.isFinite(state.arcRadius) ? state.arcRadius : Math.max(8, r0 - 2.5);
    // 进度环比音柱略粗一点，才看得清"走到哪"；底轨同宽，未播放段也有参照。
    // 环宽随封面尺寸缩放：大封面若仍按固定 3px，一圈细得几乎看不见。
    const arcW = Number.isFinite(state.arcWidth)
      ? state.arcWidth
      : Math.max(2.2, Math.min(5.6, (state.lineWidth || 3) * 0.95));
    // 先铺一圈极淡的底轨，进度未走到的部分也有参照，读得出现在播到哪。
    // 底轨用中性白，不用主色：主色底轨容易和已播放段混成一整圈，看不出进度。
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = arcW;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(R, R, arcR, 0, Math.PI * 2);
    ctx.stroke();
    // 进度弧从封面 6 点方向起，顺时针增长，和拖动手柄的角度换算保持一致。
    const start = Math.PI / 2;
    const end = start + Math.PI * 2 * clamp(progress, 0, 1);
    const arcGrad = ctx.createLinearGradient(0, 0, size, size);
    arcGrad.addColorStop(0, accent[0]);
    arcGrad.addColorStop(1, accent[1]);
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = arcW;
    ctx.globalAlpha = 0.95;
    ctx.shadowColor = rgba(parseHex(accent[1]), 0.5);
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(R, R, arcR, start, end);
    ctx.stroke();
    // 弧尾加一颗亮点，拖动时能明确看到当前播放位置；鼠标在环上时
    // 手柄放大并沿半径外弹，提示这里可以直接拽。
    if (progress > 0.002) {
      const hot = state.hoverHead === true;
      const cs = Math.cos(end);
      const sn = Math.sin(end);
      const accentRgb = parseHex(accent[1]);
      if (hot) {
        // 悬停时换成细白环 + 实心点的定位标，贴着弧线，干净不糊。
        const ax = R + cs * (arcR + 1.5);
        const ay = R + sn * (arcR + 1.5);
        ctx.save();
        ctx.shadowBlur = 9;
        ctx.shadowColor = rgba(accentRgb, 0.6);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ax, ay, Math.max(4.6, arcW * 1.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ax, ay, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // 平时只留一颗小点做位置指示，不抢频谱的视觉。
        ctx.fillStyle = "#ffffff";
        ctx.shadowBlur = 10;
        ctx.shadowColor = rgba(accentRgb, 0.45);
        ctx.beginPath();
        ctx.arc(R + cs * arcR, R + sn * arcR, Math.max(1.8, arcW * 0.85), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function clear(canvas) {
  const state = states.get(canvas);
  if (!state?.ctx) return;
  const size = state.size || SIZE;
  const dpr = state.dpr || DPR;
  state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.ctx.clearRect(0, 0, size, size);
}

function setBeat(root, scale, glow, accent, target, applyShadow = true) {
  if (!root?.style) return;
  root.style.setProperty("--fab-beat", scale.toFixed(4));
  root.style.setProperty("--fab-beat-glow", glow.toFixed(3));
  const disc = target || root.querySelector?.(".fab-disc");
  if (disc && applyShadow) {
    const colors = accent || FALLBACK_ACCENT;
    const [r, g, b] = parseHex(colors[0]);
    const [r2, g2, b2] = parseHex(colors[1]);
    disc.style.boxShadow = [
      "0 10px 26px rgba(2, 6, 18, 0.46)",
      `0 0 26px rgba(${r}, ${g}, ${b}, ${(glow * 0.92).toFixed(3)})`,
      `0 0 52px rgba(${r2}, ${g2}, ${b2}, ${(glow * 0.55).toFixed(3)})`,
    ].join(", ");
  }
}

function frame(canvas, now) {
  const state = states.get(canvas);
  if (!state) return;
  state.raf = 0;
  if (!state.playing || !state.visible) return;
  if (!canvas.isConnected) {
    state.playing = false;
    return;
  }
  // 手机 WebView 上按 30fps 出帧即可，省掉一半合成开销；桌面保持原刷新率。
  const minGap = state.maxFps ? 1000 / state.maxFps : 0;
  if (minGap && state.lastPaint && now - state.lastPaint < minGap) {
    state.raf = nextFrame((ts) => frame(canvas, ts));
    return;
  }
  // 帧间隔换算：手机 30fps、桌面 60fps，按固定“每帧”衰减会让拖尾时长差一倍。
  // 统一按 60fps 为基准折算，两端观感一致。
  const dt = state.prevNow
    ? Math.min(0.1, Math.max(0.008, (now - state.prevNow) / 1000))
    : 1 / 60;
  state.prevNow = now;
  const step = dt * 60;
  state.lastPaint = now;

  const t = state.position + Math.max(0, now - state.since) / 1000;
  const angle = (t / state.period) * Math.PI * 2 + state.phase;
  const pulse = 0.5 + 0.5 * Math.sin(angle);
  const low = 0.5 + 0.5 * Math.sin(angle + 0.55);
  const kick = Math.pow(0.5 + 0.5 * Math.sin(angle * 2.15 + state.phase * 1.7), 3);
  const bars = [];

  const barCount = state.barCount || BARS;
  // 真实频段存在时用整条频谱的平均能量驱动外圈，不再用固定的假能量，
  // 封面音柱和下方频谱才会对同一段音乐一起起伏。
  const bandEnergy =
    state.bands?.length && state.bands.live
      ? state.bands.reduce((sum, value) => sum + (Number(value) || 0), 0) /
        state.bands.length
      : state.energy;
  const half = barCount / 2;
  for (let i = 0; i < barCount; i += 1) {
    const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
    // 以纵向位置决定频段：12 点与 6 点同为低频，左右两侧为高频。
    // 这样上下半圈天然镜像，不会出现上半圈长、下半圈短。
    const vertical = Math.abs(Math.sin(angle));
    const d = 1 - vertical;
    const wobble = Math.sin(t * (4.6 + (state.hash % 9) * 0.25) + i * 1.1 + state.phase);
    const shimmer = Math.sin(t * (11.4 + (state.hash % 5) * 0.4) + i * 2.3);
    const transient = 0.18 * kick * Math.pow(vertical, 2.2);
    let base;
    if (state.bands?.length && state.bands.live) {
      // 12 点/6 点是低频，左右两侧是高频。把整条频谱按这个角度位置连续映射，
      // 不再只取 3 个段值，外圈 192 根柱子每根对应一个真实频段。
      const bandCount = state.bands.length;
      // 连续插值，避免 48 段映射到 192 根柱子时出现 4 根一组的台阶。
      const bandPos = d * (bandCount - 1);
      const bandLo = Math.floor(bandPos);
      const bandHi = Math.min(bandCount - 1, bandLo + 1);
      const bandMix = bandPos - bandLo;
      const drive = clamp(
        (state.bands[bandLo] || 0) * (1 - bandMix) +
          (state.bands[bandHi] || 0) * bandMix,
        0,
        1,
      );
      base =
        (0.08 + 0.9 * drive) *
        (0.7 + 0.3 * (0.5 + 0.5 * wobble)) *
        (0.78 + 0.22 * (0.5 + 0.5 * shimmer));
      // 左右两端是高频，镲片一来容易顶到最大半径，整圈变成一根圆环。
      // 越靠边允许的上限越低，用 tanh 软收敛而不是硬截断，柱高仍有层次。
      const edgeCap = 1 - 0.28 * Math.pow(d, 2);
      base = edgeCap * Math.tanh(base / edgeCap);
    } else {
      const band = Math.pow(1 - d, 1.05);
      base = (0.16 + 0.68 * band) * (0.62 + 0.38 * (0.5 + 0.5 * wobble));
      base *= 0.55 + 0.45 * (0.5 + 0.5 * shimmer);
    }
    bars[i] = clamp(base + transient + 0.04 * bandEnergy, 0, 1);
  }

  const rise = 1 - Math.pow(0.28, step);
  const fall = 1 - Math.pow(0.76, step);
  for (let i = 0; i < barCount; i += 1) {
    const prev = state.smooth[i] || 0;
    const target = bars[i] || 0;
    state.smooth[i] =
      target > prev ? prev + (target - prev) * rise : prev + (target - prev) * fall;
  }

  const glow = Math.min(1, low * 1.05 + kick * 0.4 + bandEnergy * 0.22);
  paint(canvas, state.smooth, glow, step);
  const scale = 1 + Math.min(0.085, low * 0.05 + kick * 0.05 + bandEnergy * 0.025);
  setBeat(
    state.root,
    scale,
    0.16 + Math.min(0.46, low * 0.5 + kick * 0.26),
    state.accent,
    state.target,
    state.applyShadow,
  );
  state.raf = nextFrame((ts) => frame(canvas, ts));
}

function stop(canvas, { clearNow = false, persist = false } = {}) {
  const state = states.get(canvas);
  if (!state) return;
  if (state.raf) {
    cancelFrame(state.raf);
    state.raf = 0;
  }
  setBeat(state.root, 1, 0, state.accent, state.target, state.applyShadow);
  const levels = state.smooth.slice(0, state.barCount || BARS);
  // 暂停时环形频谱不能整圈消失：没有历史波形（刚刷新/刚切换）时用一组
  // 静态的镜像柱高兜底，进度弧和已播放色带仍然可读。
  if (persist && !levels.some((value) => value > 0.02)) {
    for (let i = 0; i < levels.length; i += 1) {
      const vertical = Math.abs(Math.sin((i / levels.length) * Math.PI * 2));
      levels[i] = 0.1 + 0.15 * (1 - vertical) + 0.03 * Math.abs(Math.sin(i * 1.7));
    }
  }
  state.smooth.fill(0);
  if (persist) {
    paint(canvas, levels, 0.28);
    return;
  }
  if (clearNow) {
    clear(canvas);
    return;
  }
  state.clearTimer = window.setTimeout(() => {
    const current = states.get(canvas);
    if (current && !current.playing) clear(canvas);
  }, 460);
}

/**
 * 更新右下角悬浮唱片的音频律动。
 * @param {HTMLCanvasElement|null} canvas
 * @param {HTMLElement|null} root
 * @param {{playing?: boolean, visible?: boolean, position?: number, title?: string, artist?: string, album?: string}} media
 */
export function syncFabEq(canvas, root, media = {}) {
  if (!canvas || typeof canvas.getContext !== "function") return;
  let state = states.get(canvas);
  if (!state) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = Math.round(SIZE * DPR);
    canvas.height = Math.round(SIZE * DPR);
    state = {
      ctx,
      root,
      size: SIZE,
      r0: 33.5,
      arcRadius: null,
      arcWidth: null,
      edge: 8,
      lineWidth: 3,
      cap: "round",
      dpr: DPR,
      maxFps: 0,
      lastPaint: 0,
      target: null,
      applyShadow: true,
      playing: false,
      visible: true,
      position: 0,
      lastPosition: null,
      since: 0,
      hash: 0,
      period: 2,
      phase: 0,
      energy: 0.6,
      bands: null,
      progress: -1,
      persist: false,
      hoverHead: false,
      lastLevels: null,
      accent: FALLBACK_ACCENT,
      smooth: new Array(MAX_BARS).fill(0),
      barCount: BARS,
      raf: 0,
      clearTimer: 0,
    };
    states.set(canvas, state);
  }
  const accent = Array.isArray(media.accent) && media.accent.length >= 2
    ? [media.accent[0], media.accent[1]]
    : FALLBACK_ACCENT;
  const maxSize = Math.max(104, Number(media.maxSize) || 360);
  const size = Math.max(72, Math.min(maxSize, Math.round(Number(media.size) || SIZE)));
  const innerRadius = Number(media.innerRadius);
  state.accent = accent;
  state.root = root;
  state.size = size;
  state.r0 = Number.isFinite(innerRadius) ? innerRadius : size * 0.322;
  const arcRadius = Number(media.arcRadius);
  state.arcRadius = Number.isFinite(arcRadius) ? arcRadius : null;
  const arcWidth = Number(media.arcWidth);
  state.arcWidth = Number.isFinite(arcWidth) ? arcWidth : null;
  // 音柱末端离画布边的余量：封面环带空间紧，把这个余量调小一点，短带也能看到柱形
  state.edge = Number.isFinite(Number(media.edge)) ? Math.max(3, Math.min(12, Number(media.edge))) : 8;
  state.lineWidth = Math.max(1.6, Math.min(5, Number(media.lineWidth) || 3));
  state.cap = media.cap === "butt" ? "butt" : "round";
  const requestedBars = Math.round(Number(media.bars) || BARS);
  const nextBars = Math.max(24, Math.min(MAX_BARS, requestedBars - (requestedBars % 2)));
  if (state.barCount !== nextBars) {
    state.barCount = nextBars;
    state.smooth.fill(0);
  }
  state.target = media.target || null;
  state.bands = Array.isArray(media.bands) && media.bands.length ? media.bands : null;
  const progress = Number(media.progress);
  state.progress = Number.isFinite(progress) ? clamp(progress, 0, 1) : -1;
  state.persist = media.persist === true;
  state.hoverHead = media.hoverHead === true;
  state.applyShadow = media.applyShadow !== false;
  state.maxFps = Math.max(0, Number(media.maxFps) || 0);
  const dpr = Math.min(2, Math.max(1, Number(media.dpr) || DPR));
  state.dpr = dpr;
  if (canvas.width !== Math.round(size * dpr)) {
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
  }

  if (state.clearTimer) {
    window.clearTimeout(state.clearTimer);
    state.clearTimer = 0;
  }
  state.root = root || state.root;

  const playing = !!media.playing;
  // 手机端 FAB 被 CSS 隐藏后组件仍会收到 hass 更新；这里以真实盒尺寸判定，
  // 避免隐藏的 300px 画布继续逐帧做 shadowBlur 描边。
  const domVisible =
    typeof canvas.getClientRects === "function" ? canvas.getClientRects().length > 0 : true;
  const visible = media.visible !== false && domVisible;
  const wasPlaying = state.playing;
  const position = Number(media.position);
  if (Number.isFinite(position) && position >= 0) {
    const moved = state.lastPosition == null || Math.abs(position - state.lastPosition) > 0.25;
    if (moved || (!wasPlaying && playing)) {
      state.position = position;
      state.since = performance.now();
    }
    state.lastPosition = position;
  }

  const seed = [media.title, media.artist, media.album].filter(Boolean).join("|") || "ha-music";
  state.hash = hashString(seed);
  // 切歌时清掉环上残影，否则上一首最后一下鼓的余光会悬在柱尖外面。
  if (state.trackSeed !== seed) {
    state.trackSeed = seed;
    state.ringGhost = null;
  }
  state.period = 1.7 + ((state.hash >>> 8) % 90) / 100;
  state.phase = ((state.hash % 360) / 360) * Math.PI * 2;
  state.energy = 0.55 + ((state.hash >>> 16) % 100) / 220;
  state.playing = playing;
  state.visible = visible;

  if (!playing || !visible) {
    stop(canvas, { clearNow: !visible, persist: state.persist && visible });
    return;
  }
  if (!state.raf) {
    setBeat(state.root, 1, 0, state.accent, state.target, state.applyShadow);
    state.since = performance.now();
    state.lastPaint = 0;
    state.raf = nextFrame((ts) => frame(canvas, ts));
  }
}

/**
 * 进度头手柄的 hover 状态。暂停（persist）时没有动画帧，需要手动补一帧，
 * 否则放大/弹起要等下一次状态更新才可见。
 */
export function setFabEqHover(canvas, hover) {
  if (!canvas || typeof canvas.getContext !== "function") return;
  const state = states.get(canvas);
  if (!state) return;
  const next = hover === true;
  if (state.hoverHead === next) return;
  state.hoverHead = next;
  const levels = state.lastLevels || new Array(state.barCount || BARS).fill(0);
  paint(canvas, levels, state.playing ? 0.4 : 0.28);
}
