"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows a picture as 1-bit black and white (Atkinson error diffusion), like a monochrome workstation screen.
 * Rendered at device-pixel resolution so fine details (clock hands, fingers, letters) survive.
 * Tap to see the original picture; tap again to go back.
 */
export default function Dither({ src, alt, toggle = true }: { src: string; alt: string; toggle?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [size, setSize] = useState(0);
  const [raw, setRaw] = useState(false);

  useEffect(() => {
    let live = true;
    const im = new Image();
    im.decoding = "async";
    im.onload = () => live && setImg(im);
    im.src = src;
    return () => {
      live = false;
    };
  }, [src]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.round(el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !img || !size) return;
    const n = Math.min(1024, Math.round(size * Math.min(2, window.devicePixelRatio || 1)));
    c.width = n;
    c.height = n;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    // cover-crop to a square
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, n, n);
    const data = ctx.getImageData(0, 0, n, n);
    atkinson(data.data, n, n);
    ctx.putImageData(data, 0, 0);
  }, [img, size]);

  return (
    <div
      ref={wrap}
      className={`dither ${img ? "" : "loading"}`}
      role={toggle ? "button" : undefined}
      aria-label={alt}
      onClick={toggle ? () => setRaw((r) => !r) : undefined}
    >
      <canvas ref={canvas} aria-hidden style={{ visibility: raw ? "hidden" : "visible" }} />
      {raw && <img src={src} alt={alt} />}
    </div>
  );
}

function atkinson(px: Uint8ClampedArray, w: number, h: number) {
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) {
    // luminance with a little contrast lift so mid-greys keep their shape
    const l = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2];
    g[i] = (l - 128) * 1.12 + 128;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const old = g[i];
      const v = old < 128 ? 0 : 255;
      const e = (old - v) / 8;
      g[i] = v;
      if (x + 1 < w) g[i + 1] += e;
      if (x + 2 < w) g[i + 2] += e;
      if (y + 1 < h) {
        if (x > 0) g[i + w - 1] += e;
        g[i + w] += e;
        if (x + 1 < w) g[i + w + 1] += e;
      }
      if (y + 2 < h) g[i + 2 * w] += e;
    }
  }
  for (let i = 0, j = 0; i < g.length; i++, j += 4) {
    const v = g[i] < 128 ? 0 : 255;
    px[j] = px[j + 1] = px[j + 2] = v;
    px[j + 3] = 255;
  }
}
