"use strict";

const instances = new Map();
const visible = new Set();
let loader;
let watcher;
let wakeContext;
let cleanups = [];

function stopAll() {
  loader?.disconnect();
  loader = null;
  watcher?.disconnect();
  watcher = null;
  wakeContext?.revert();
  wakeContext = null;
  cleanups.forEach((cleanup) => cleanup());
  cleanups = [];
  instances.forEach((dragon) => dragon.destroy());
  instances.clear();
  visible.clear();
}

function update(stage) {
  const dragon = instances.get(stage);
  if (!dragon) return;
  if (visible.has(stage) && document.visibilityState === "visible") dragon.play();
  else dragon.pause();
}

document.addEventListener("visibilitychange", () => instances.forEach((_, stage) => update(stage)));
document.addEventListener("astro:before-swap", stopAll);

document.addEventListener("astro:page-load", () => {
  stopAll();

  const stages = document.querySelectorAll("[data-dragon]");
  if (!stages.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (lowPower()) {
    stages.forEach((stage) => stage.classList.add("is-static"));
    const ready = () => stages.forEach((stage) => stage.dispatchEvent(new Event("dragon:ready")));
    document.addEventListener("intro:dragon", ready, { once: true });
    cleanups.push(() => document.removeEventListener("intro:dragon", ready));
    return;
  }

  loader = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting || instances.has(target) || target.dataset.loading) return;
        target.dataset.loading = "true";
        start(target).catch(() => {
          delete target.dataset.loading;
          target.classList.add("is-failed");
        });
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

function lowPower() {
  const connection = navigator.connection;
  return (
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory || 8) <= 4 ||
    Boolean(connection?.saveData) ||
    /2g/.test(connection?.effectiveType || "")
  );
}

function introCue() {
  const html = document.documentElement;
  if (!html.classList.contains("home-intro-pending") || html.dataset.introCue) return Promise.resolve();
  return new Promise((resolve) => document.addEventListener("intro:dragon", resolve, { once: true }));
}

function idle() {
  return new Promise((resolve) =>
    window.requestIdleCallback ? requestIdleCallback(resolve, { timeout: 1000 }) : setTimeout(resolve, 200),
  );
}

async function start(stage) {
  const awake = stage.dataset.dragon === "awake";
  const modules = Promise.all([import("three"), import("./dragon3d.js")]);
  await introCue();
  await idle();
  if (!stage.isConnected) return;
  const [THREE, { createDragon }] = await modules;
  if (!stage.isConnected) return;

  const canvas = stage.querySelector("canvas");
  const dragon = createDragon(THREE, canvas, { awake, motto: stage.dataset.motto });
  await dragon.compile();
  if (!stage.isConnected) {
    dragon.destroy();
    return;
  }
  instances.set(stage, dragon);
  delete stage.dataset.loading;
  const arrived = awake && stage.getBoundingClientRect().top < window.innerHeight * 0.65;
  if (arrived) dragon.setWake(1);
  dragon.still();
  stage.classList.add("is-live");
  stage.dispatchEvent(new Event("dragon:ready"));
  update(stage);
  if (awake) await wakeOnArrival(stage, dragon, arrived);
}

async function wakeOnArrival(stage, dragon, arrived) {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
  gsap.registerPlugin(ScrollTrigger);
  if (!stage.isConnected) return;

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
