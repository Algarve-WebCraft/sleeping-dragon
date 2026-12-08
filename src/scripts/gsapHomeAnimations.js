"use strict";

import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { puff } from "./fire.js";

gsap.registerPlugin(SplitText);

export function gsapOpeningHomeAnimations() {
  const body = document.body;
  const html = document.documentElement;

  if (!body.classList.contains("home")) return;

  if (!html.classList.contains("home-intro-pending")) {
    gsap.set(body, { opacity: 1 });
    return;
  }

  const title = SplitText.create("#hero-heading", { type: "words", mask: "words" });
  const stage = document.querySelector(".hero__stage");
  const smokeOverDragon = () => {
    const box = stage.getBoundingClientRect();
    puff(box.left + box.width / 2, box.top + box.height * 0.55, box.width / 800);
  };
  const awaitDragon = () => {
    const resume = () => {
      fallback.kill();
      stage.removeEventListener("dragon:ready", resume);
      timeline.play();
    };
    const fallback = gsap.delayedCall(2.5, resume);
    stage.addEventListener("dragon:ready", resume);
    html.dataset.introCue = "dragon";
    document.dispatchEvent(new Event("intro:dragon"));
  };

  const timeline = gsap
    .timeline({
      onComplete: () => {
        title.revert();
        delete html.dataset.introCue;
        html.classList.remove("home-intro-pending");
        body.classList.add("home-intro-complete");
        sessionStorage.setItem("home-intro-complete", "true");
      },
    })
    .set(body, { opacity: 1 })
    .fromTo(
      ".hero-section",
      { "--sheen": 0 },
      { "--sheen": 0.16, duration: 2.75, ease: "power2.inOut", clearProps: "--sheen" },
      0.25,
    )
    .fromTo(
      ".header__scroll-container",
      { "--unroll": 0, y: -24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, ease: "power2.out", clearProps: "transform,opacity" },
      0.25,
    )
    .to(
      ".header__scroll-container",
      { "--unroll": 1, duration: 1.6, ease: "power3.inOut", clearProps: "--unroll" },
      0.7,
    )
    .from(title.words, { yPercent: 110, duration: 1.1, stagger: 0.09, ease: "power3.out" }, 0.75)
    .from(
      ".hero__lead, .hero__facts",
      { y: 30, opacity: 0, duration: 1.1, stagger: 0.15, ease: "power3.out", clearProps: "transform,opacity" },
      1.4,
    )
    .addPause(2.3, awaitDragon)
    .call(smokeOverDragon, null, 2.35)
    .fromTo(
      stage,
      { opacity: 0, scale: 0.94, filter: "brightness(1.6) blur(6px)" },
      {
        opacity: 1,
        scale: 1,
        filter: "brightness(1) blur(0px)",
        duration: 0.8,
        ease: "power2.out",
        clearProps: "opacity,transform,filter",
      },
      2.6,
    );
}
