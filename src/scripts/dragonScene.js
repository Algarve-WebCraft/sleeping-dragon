"use strict";

import { isLite, fallBack, afterIdle, watchdog, frameMonitor } from "./effects.js";

const instances = new Map();
const visible = new Set();
const monitor = frameMonitor();
let loader;
let watcher;
let wakeContext;
let cleanups = [];
let skin;
let worker;

function stopAll() {
  loader?.disconnect();
  loader = null;
  watcher?.disconnect();
  watcher = null;
  monitor.pause();
  wakeContext?.revert();
  wakeContext = null;
  cleanups.forEach((cleanup) => cleanup());
  cleanups = [];
  instances.forEach((dragon) => dragon.destroy());
  instances.clear();
  visible.clear();
}

function fadeOut() {
  instances.forEach((dragon, stage) => {
    dragon.pause();
    stage.classList.remove("is-live");
    setTimeout(() => dragon.destroy(), 800);
  });
  instances.clear();
  stopAll();
  worker?.terminate();
  worker = null;
  skin?.then((images) => Object.values(images).forEach((image) => image.close?.())).catch(() => {});
  skin = null;
}

function update(stage) {
  const dragon = instances.get(stage);
  const showing = document.visibilityState === "visible";
  if (dragon && visible.has(stage) && showing) dragon.play();
  else dragon?.pause();
  if (showing && [...instances.keys()].some((item) => visible.has(item))) monitor.resume();
  else monitor.pause();
}

document.addEventListener("visibilitychange", () => instances.forEach((_, stage) => update(stage)));
document.addEventListener("astro:before-swap", stopAll);
document.addEventListener("fx:lite", fadeOut);

document.addEventListener("astro:page-load", () => {
  stopAll();

  const stages = document.querySelectorAll("[data-dragon]");
  if (!stages.length || isLite()) return;

  loader = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) loadStage(target);
      });
    },
    { rootMargin: "60% 0px" },
  );
  watcher = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      update(target);
    });
  });
  stages.forEach((stage) => {
    loader.observe(stage);
    watcher.observe(stage);
  });
});

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")];
}

async function paintHere() {
  if (isLite()) throw new Error("lite");
  const { paintSkinCanvases } = await import("./dragonSkin.js");
  const { colourCanvas, normalCanvas, glowCanvas } = paintSkinCanvases(makeCanvas);
  return { colour: colourCanvas, normal: normalCanvas, glow: glowCanvas };
}

function paintSkin() {
  skin ??= new Promise((resolve, reject) => {
    if (!window.Worker || !window.OffscreenCanvas) return reject();
    worker = new Worker(new URL("./dragonSkinWorker.js", import.meta.url), { type: "module" });
    const finish = (images) => {
      worker?.terminate();
      worker = null;
      if (images) resolve(images);
      else reject();
    };
    worker.onmessage = ({ data }) => finish(data);
    worker.onerror = () => finish(null);
    worker.postMessage(null);
  }).catch(paintHere);
  return skin;
}

async function start(stage) {
  await afterIdle();
  if (!stage.isConnected || isLite()) return;

  const awake = stage.dataset.dragon === "awake";
  let dragon;
  const load = async () => {
    const [THREE, { createDragon }, images] = await Promise.all([
      import("three"),
      import("./dragon3d.js"),
      paintSkin(),
    ]);
    if (!stage.isConnected || isLite()) return;
    dragon = createDragon(THREE, stage.querySelector("canvas"), { awake, motto: stage.dataset.motto, skin: images });
    await dragon.compile();
    if (!stage.isConnected || isLite()) return;
    dragon.setWake(awake && stage.getBoundingClientRect().top < window.innerHeight ? 1 : 0);
    dragon.still();
    await new Promise((resolve) => requestAnimationFrame(resolve));
  };

  try {
    await watchdog(load(), fallBack);
  } catch {
    fallBack();
  }
  if (!dragon) return;
  if (!stage.isConnected || isLite()) {
    dragon.destroy();
    return;
  }

  instances.set(stage, dragon);
  stage.classList.add("is-live");
  update(stage);
  loadRest();
  if (awake) await wakeOnArrival(stage, dragon);
}

// Building a dragon blocks the main thread, so the rest are built at idle rather than as they scroll in.
function loadRest() {
  document.querySelectorAll("[data-dragon]").forEach(loadStage);
}

function loadStage(stage) {
  if (instances.has(stage) || stage.dataset.loading) return;
  stage.dataset.loading = "true";
  start(stage).finally(() => delete stage.dataset.loading);
}

async function wakeOnArrival(stage, dragon) {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
  gsap.registerPlugin(ScrollTrigger);
  if (!stage.isConnected || !instances.has(stage)) return;

  const arrived = stage.getBoundingClientRect().top < window.innerHeight;
  const state = { wake: arrived ? 1 : 0 };
  const setWake = () => dragon.setWake(state.wake);
  cleanups.push(() => gsap.killTweensOf(state));
  const wake = () =>
    gsap.to(state, { wake: 1, duration: 2.6, ease: "power1.inOut", overwrite: true, onUpdate: setWake });
  let trigger;
  wakeContext = gsap.context(() => {
    trigger = ScrollTrigger.create({
      trigger: stage,
      start: "top 65%",
      refreshPriority: -1,
      onEnter: wake,
      onLeaveBack: () =>
        gsap.to(state, { wake: 0, duration: 1.4, ease: "power1.inOut", overwrite: true, onUpdate: setWake }),
    });
  });
  if (!arrived && trigger.scroll() > trigger.start) wake();

  const form = document.querySelector(stage.dataset.watch);
  if (!form) return;
  const onFocus = (event) => {
    const field = event.target.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    const x = (field.left + field.width / 2 - (box.left + box.width / 2)) / (box.width / 2);
    const y = (box.top + box.height * 0.4 - (field.top + field.height / 2)) / (box.height / 2);
    dragon.lookAt(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  };
  const onBlur = (event) => {
    if (!form.contains(event.relatedTarget)) dragon.lookAt(0, 0);
  };
  form.addEventListener("focusin", onFocus);
  form.addEventListener("focusout", onBlur);
  cleanups.push(() => {
    form.removeEventListener("focusin", onFocus);
    form.removeEventListener("focusout", onBlur);
  });
}
