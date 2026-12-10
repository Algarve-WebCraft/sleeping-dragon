"use strict";

import { flameLine, canBurn, warm } from "./fire.js";

let gsap;
let controller;
const burning = new WeakMap();

document.addEventListener("astro:page-load", async () => {
  controller?.abort();
  controller = null;

  const sheet = document.querySelector(".faq__sheet");
  if (!sheet || !canBurn()) return;

  if (!gsap) ({ gsap } = await import("gsap"));
  controller = new AbortController();
  const { signal } = controller;
  const items = [...sheet.querySelectorAll("details")];
  if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 2000 });
  else setTimeout(warm, 1200);

  document.fonts.ready.then(() => reserve(sheet, items));
  let width = window.innerWidth;
  window.addEventListener(
    "resize",
    () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      reserve(sheet, items);
    },
    { signal },
  );

  items.forEach((details) => {
    details.removeAttribute("name");
    const summary = details.querySelector("summary");

    summary.addEventListener(
      "click",
      (event) => {
        burning.get(details)?.progress(1);
        if (!canBurn()) {
          items.filter((other) => other !== details).forEach((other) => (other.open = false));
          return;
        }
        event.preventDefault();
        const opening = !details.open;
        if (opening) {
          items.filter((other) => other !== details && other.open).forEach((other) => burn(other, false, true));
          details.open = true;
        }
        burn(details, opening);
      },
      { signal },
    );
  });
});

function reserve(sheet, items) {
  const open = items.filter((details) => details.open);
  items.forEach((details) => (details.open = false));
  sheet.parentElement.style.minHeight = "";
  if (!window.matchMedia("(width > 56.25rem)").matches) return;
  const closedHeight = sheet.offsetHeight;
  const tallest = Math.max(
    ...items.map((details) => {
      details.open = true;
      const height = details.querySelector(".faq__answer").offsetHeight;
      details.open = false;
      return height;
    }),
  );
  open.forEach((details) => (details.open = true));
  sheet.parentElement.style.minHeight = `${closedHeight + tallest}px`;
}

function burn(details, opening, quiet = false) {
  burning.get(details)?.progress(1);
  const summary = details.querySelector("summary");
  const answer = details.querySelector(".faq__answer");
  if (quiet) {
    // Same timing as the opening answer, so the two heights never add up past the reserved space.
    const timeline = gsap.to(answer, {
      height: 0,
      opacity: 0,
      overflow: "hidden",
      duration: 0.45,
      ease: "power2.out",
      onComplete: () => {
        details.open = false;
        gsap.set(answer, { clearProps: "height,opacity,overflow" });
        burning.delete(details);
      },
    });
    burning.set(details, timeline);
    return;
  }

  const row = summary.getBoundingClientRect();
  details.classList.add("is-burning");
  if (opening) flameLine(row.left, row.right, row.bottom, { height: 0.45, count: 14, paper: true });

  gsap.fromTo(
    details,
    { backgroundColor: "rgb(255 150 70 / 0.14)" },
    { backgroundColor: "rgb(255 150 70 / 0)", duration: 0.4, ease: "power1.out", clearProps: "backgroundColor" },
  );

  const state = { edge: opening ? 0 : 1 };
  const draw = () => answer.style.setProperty("--burn", `${(state.edge * 100).toFixed(1)}%`);

  const timeline = gsap.timeline({
    onComplete: () => {
      if (!opening) details.open = false;
      answer.style.removeProperty("--burn");
      gsap.set(answer, { clearProps: "height,overflow" });
      details.classList.remove("is-burning");
      burning.delete(details);
    },
  });
  burning.set(details, timeline);

  if (opening) {
    timeline
      .fromTo(answer, { height: 0, overflow: "hidden" }, { height: "auto", duration: 0.45, ease: "power2.out" }, 0)
      .to(state, { edge: 1, duration: 0.6, ease: "power1.out", onUpdate: draw }, 0);
  } else {
    timeline
      .to(state, { edge: 0, duration: 0.35, ease: "power1.in", onUpdate: draw }, 0)
      .to(answer, { height: 0, overflow: "hidden", duration: 0.35, ease: "power2.in" }, 0.12);
  }
  draw();
}
