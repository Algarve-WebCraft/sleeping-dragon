"use strict";

import { moment } from "./fire.js";

let gsap;
let ScrollTrigger;
let routeContext;

document.addEventListener("astro:page-load", async () => {
  routeContext?.revert();
  routeContext = null;

  const section = document.querySelector(".day-section");
  if (!section) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (!gsap) {
    [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
    gsap.registerPlugin(ScrollTrigger);
  }

  routeContext = gsap.context(() => buildRoute(section));
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
});

function buildRoute(section) {
  const stage = section.querySelector(".day__stage-container");
  const mapWindow = section.querySelector(".day__map-container");
  const inner = section.querySelector(".day__map-inner-container");
  const line = section.querySelector(".day__route-line");
  const mask = section.querySelector(".day__route-mask");
  const token = section.querySelector(".day__token");
  const canvas = section.querySelector(".day__fog");
  const items = [...section.querySelectorAll(".day__stop-block")];
  const stops = JSON.parse(section.dataset.stops);
  const moments = JSON.parse(section.dataset.moments);

  const total = line.getTotalLength();
  const samples = [];
  for (let length = 0; length <= total; length += 6) {
    const { x, y } = line.getPointAtLength(length);
    samples.push({ length, x, y });
  }
  const stopLengths = stops.map(([x, y], index) => {
    const after = index === stops.length - 1 ? total * 0.5 : 0;
    return samples
      .filter((sample) => sample.length >= after)
      .reduce((best, sample) =>
        Math.hypot(sample.x - x, sample.y - y) < Math.hypot(best.x - x, best.y - y) ? sample : best,
      ).length;
  });
  stopLengths[0] = 0;

  const state = { length: 0 };
  const context = canvas.getContext("2d");
  const fog = document.createElement("canvas");
  const brush = document.createElement("canvas");
  let scale = 1;
  let panning = false;
  let lastCurrent = -1;

  mask.setAttribute("stroke-dasharray", `${total} ${total}`);

  function paintFog() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = inner.offsetWidth;
    const height = inner.offsetHeight;
    scale = width / 1200;
    canvas.width = fog.width = Math.round(width * ratio);
    canvas.height = fog.height = Math.round(height * ratio);

    const fogContext = fog.getContext("2d");
    fogContext.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
    fogContext.fillStyle = "rgb(42 10 14 / 0.9)";
    fogContext.fillRect(0, 0, 1200, 800);
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 70; i++) {
      const x = random() * 1200;
      const y = random() * 800;
      const r = 60 + random() * 140;
      const gradient = fogContext.createRadialGradient(x, y, 0, x, y, r);
      const shade = random() > 0.5 ? "78 26 26" : "18 4 7";
      gradient.addColorStop(0, `rgb(${shade} / 0.6)`);
      gradient.addColorStop(1, `rgb(${shade} / 0)`);
      fogContext.fillStyle = gradient;
      fogContext.fillRect(x - r, y - r, r * 2, r * 2);
    }

    const size = Math.round(190 * scale * ratio);
    brush.width = brush.height = size;
    const brushContext = brush.getContext("2d");
    const gradient = brushContext.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgb(0 0 0 / 1)");
    gradient.addColorStop(0.55, "rgb(0 0 0 / 0.9)");
    gradient.addColorStop(1, "rgb(0 0 0 / 0)");
    brushContext.fillStyle = gradient;
    brushContext.fillRect(0, 0, size, size);

    context.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
    render();
  }

  function clearAt(x, y, size) {
    context.drawImage(brush, x - size / 2, y - size / 2, size, size);
  }

  function render() {
    const length = state.length;
    const point = line.getPointAtLength(length);

    mask.setAttribute("stroke-dashoffset", String(total - length));
    token.setAttribute("transform", `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);

    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "copy";
    context.drawImage(fog, 0, 0);
    context.restore();
    context.globalCompositeOperation = "destination-out";
    samples.forEach((sample, index) => index % 4 === 0 && sample.length <= length && clearAt(sample.x, sample.y, 190));
    stops.forEach(([x, y], index) => stopLengths[index] <= length + 1 && clearAt(x, y + 20, 300));
    clearAt(point.x, point.y, 230);
    context.globalCompositeOperation = "source-over";
    const rim = context.createRadialGradient(point.x, point.y, 60, point.x, point.y, 125);
    rim.addColorStop(0, "rgb(255 120 40 / 0)");
    rim.addColorStop(0.6, "rgb(255 120 40 / 0.4)");
    rim.addColorStop(1, "rgb(255 120 40 / 0)");
    context.fillStyle = rim;
    context.fillRect(point.x - 125, point.y - 125, 250, 250);

    let current = 0;
    stopLengths.forEach((stopLength, index) => {
      if (length >= stopLength - 1) current = index;
    });
    items.forEach((item, index) => item.classList.toggle("is-current", index === current));

    const box = inner.getBoundingClientRect();
    const toScreen = (x, y) => [box.left + (x * box.width) / 1200, box.top + (y * box.height) / 800];
    if (lastCurrent >= 0 && current > lastCurrent) {
      moment(moments[current], ...toScreen(...stops[current]), box.width > 600 ? 1 : 0.75);
    }
    lastCurrent = current;

    if (panning) {
      const windowWidth = mapWindow.clientWidth;
      const windowHeight = mapWindow.clientHeight;
      const x = Math.min(0, Math.max(windowWidth - inner.offsetWidth, windowWidth / 2 - point.x * scale));
      const y = Math.min(0, Math.max(windowHeight - inner.offsetHeight, windowHeight / 2 - point.y * scale));
      inner.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  const resizeObserver = new ResizeObserver(paintFog);
  resizeObserver.observe(inner);

  const media = gsap.matchMedia();

  media.add("(width > 64rem)", () => {
    section.classList.add("is-pinned");

    const timeline = gsap.timeline({
      onUpdate: render,
      scrollTrigger: {
        trigger: stage,
        pin: true,
        start: "center 54%",
        end: "+=330%",
        scrub: 1.4,
      },
    });

    timeline.to({}, { duration: 0.4 });
    stopLengths.slice(1).forEach((stopLength, index) => {
      timeline.to(state, {
        length: stopLength,
        duration: ((stopLength - stopLengths[index]) / total) * 10,
        ease: "none",
      });
      timeline.to({}, { duration: index === stopLengths.length - 2 ? 1.8 : 0.45 });
    });

    return () => section.classList.remove("is-pinned");
  });

  media.add("(width <= 64rem)", () => {
    panning = true;
    inner.style.inset = "0 auto auto 0";

    items.forEach((item, index) => {
      ScrollTrigger.create({
        trigger: item,
        start: "top 92%",
        end: "bottom 92%",
        onToggle: (self) => {
          if (!self.isActive) return;
          gsap.to(state, {
            length: stopLengths[index],
            duration: 1.4 + (Math.abs(stopLengths[index] - state.length) / total) * 4,
            ease: "power1.inOut",
            overwrite: true,
            onUpdate: render,
          });
        },
      });
    });

    render();

    return () => {
      panning = false;
      inner.style.inset = "";
      inner.style.transform = "";
    };
  });

  return () => {
    media.revert();
    resizeObserver.disconnect();
    context.clearRect(0, 0, canvas.width, canvas.height);
    mask.removeAttribute("stroke-dasharray");
    mask.removeAttribute("stroke-dashoffset");
    token.setAttribute("transform", `translate(${stops[0].join(" ")})`);
    items.forEach((item) => item.classList.remove("is-current"));
  };
}
