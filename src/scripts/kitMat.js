"use strict";

let gsap;
let ScrollTrigger;
let matContext;

document.addEventListener("astro:page-load", async () => {
  matContext?.revert();
  matContext = null;

  const mat = document.querySelector(".kit__mat");
  if (!mat) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (!gsap) {
    [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
    gsap.registerPlugin(ScrollTrigger);
  }

  matContext = gsap.context(() => {
    gsap.from(mat.querySelectorAll(".kit__item-drawing"), {
      scale: 1.12,
      opacity: 0,
      filter: "drop-shadow(10px 18px 12px rgb(0 0 0 / 0.2))",
      duration: 0.7,
      ease: "power2.out",
      stagger: 0.08,
      clearProps: "transform,opacity,filter",
      scrollTrigger: { trigger: mat, start: "top 70%", once: true },
    });
  });
});
