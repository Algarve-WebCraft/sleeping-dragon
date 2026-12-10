"use strict";

const html = document.documentElement;
const skippedFrames = 20;
const windowSize = 60;
const choppy = 40;

export function isLite() {
  return html.classList.contains("fx-lite");
}

export function fallBack() {
  if (isLite()) return;
  sessionStorage.setItem("fx-lite", "true");
  html.classList.add("fx-lite");
  document.dispatchEvent(new Event("fx:lite"));
}

function loaded() {
  if (document.readyState === "complete") return Promise.resolve();
  return new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
}

function introDone() {
  if (!html.classList.contains("home-intro-pending")) return Promise.resolve();
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (html.classList.contains("home-intro-pending")) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(html, { attributeFilter: ["class"] });
  });
}

export async function afterIdle() {
  await loaded();
  await introDone();
  await new Promise((resolve) =>
    window.requestIdleCallback ? requestIdleCallback(resolve, { timeout: 2000 }) : setTimeout(resolve, 300),
  );
}

export function watchdog(task, onTimeout, ms = 5000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(new Error("watchdog"));
    }, ms);
  });
  return Promise.race([task, timeout]).finally(() => clearTimeout(timer));
}

export function frameMonitor() {
  const deltas = [];
  let frame = 0;
  let last = 0;
  let request = 0;

  function tick(now) {
    request = requestAnimationFrame(tick);
    const delta = now - last;
    last = now;
    frame += 1;
    // Longer gaps are a hidden tab or a resumed loop, not a slow frame.
    if (frame <= skippedFrames || delta > 250) return;
    deltas.push(delta);
    if (deltas.length > windowSize) deltas.shift();
    if (deltas.length < windowSize) return;
    const sorted = [...deltas].sort((a, b) => a - b);
    if (sorted[windowSize / 2] > choppy) fallBack();
  }

  return {
    resume() {
      if (request || isLite()) return;
      frame = 0;
      deltas.length = 0;
      last = performance.now();
      request = requestAnimationFrame(tick);
    },
    pause() {
      cancelAnimationFrame(request);
      request = 0;
    },
  };
}
