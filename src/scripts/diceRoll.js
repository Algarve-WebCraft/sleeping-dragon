"use strict";

import { sparks, explode, curse } from "./fire.js";
import { isLite, fallBack, afterIdle, watchdog } from "./effects.js";

let gsap;
let die;
let observer;

function stop() {
  observer?.disconnect();
  die?.destroy();
  die = null;
}

document.addEventListener("astro:before-swap", stop);
document.addEventListener("fx:lite", () => {
  if (!die) return;
  stop();
  const tray = document.querySelector(".dice__tray");
  tray.querySelector(".dice__canvas").hidden = true;
  tray.querySelector(".dice__flat").style.display = "";
});

document.addEventListener("astro:page-load", () => {
  stop();

  const roller = document.querySelector(".dice__roller-container");
  if (!roller) return;

  const tray = document.querySelector(".dice__tray");
  const canvas = tray.querySelector(".dice__canvas");
  const flat = tray.querySelector(".dice__flat");
  const flatNumber = tray.querySelector(".dice__flat-number");
  const button = roller.querySelector(".dice__button");
  const scenarioLine = roller.querySelector(".dice__scenario");
  const result = roller.querySelector(".dice__result");
  const scenarios = JSON.parse(roller.dataset.scenarios);
  const results = JSON.parse(roller.dataset.results);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let scenarioIndex = 0;
  let hasRolled = false;
  let rolling = false;

  function describe(roll) {
    const { bonus, target } = scenarios[scenarioIndex];
    const total = roll + bonus;
    result.classList.toggle("is-nat20", roll === 20);
    result.classList.toggle("is-nat1", roll === 1);
    if (roll === 20) return results.nat20;
    if (roll === 1) return results.nat1;
    const template = total >= target ? results.success : results.failure;
    return template
      .replace("{roll}", roll)
      .replace("{bonus}", bonus)
      .replace("{total}", total)
      .replace("{target}", target);
  }

  button.onclick = async () => {
    if (rolling) return;

    if (hasRolled) {
      scenarioIndex = (scenarioIndex + 1) % scenarios.length;
      [...scenarioLine.children].forEach((line, index) => line.classList.toggle("is-current", index === scenarioIndex));
    }

    const roll = Math.floor(Math.random() * 20) + 1;
    rolling = true;
    result.textContent = "";

    const top =
      tray.getBoundingClientRect().top - (document.querySelector(".header__container")?.offsetHeight ?? 0) - 12;
    const bottom = result.getBoundingClientRect().bottom + 12 - window.innerHeight;
    const shift = top < 0 ? top : Math.min(top, Math.max(0, bottom));
    if (shift) {
      window.scrollBy({ top: shift, behavior: reducedMotion ? "auto" : "smooth" });
    }

    if (die) {
      await die.roll(roll);
    } else {
      flatNumber.textContent = String(roll);
      flat.classList.add("is-rolled");
      flat.addEventListener("animationend", () => flat.classList.remove("is-rolled"), { once: true });
    }

    result.textContent = describe(roll);
    rolling = false;

    const landed = tray.getBoundingClientRect();
    const centre = [landed.left + landed.width / 2, landed.top + landed.height / 2];
    if (roll === 20) explode(...centre, 1.2);
    else if (roll === 1) curse(...centre);
    else sparks(...centre, 14);

    if (!hasRolled) {
      hasRolled = true;
      button.textContent = roller.dataset.rollAgain;
    }
  };

  if (reducedMotion || isLite()) return;

  observer = new IntersectionObserver(
    async (entries) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      await afterIdle();
      if (!tray.isConnected || isLite()) return;

      let created;
      const load = async () => {
        const [THREE, gsapModule] = await Promise.all([import("three"), gsap ? null : import("gsap")]);
        gsap ??= gsapModule.gsap;
        await document.fonts.ready;
        if (!tray.isConnected || isLite()) return;
        created = createDie(THREE, canvas, tray);
      };
      try {
        await watchdog(load(), fallBack);
      } catch {
        fallBack();
      }
      if (!created) return;
      if (!tray.isConnected || isLite()) {
        created.destroy();
        return;
      }
      die = created;
      canvas.hidden = false;
      flat.style.display = "none";
    },
    { rootMargin: "100% 0px" },
  );
  observer.observe(tray);
});

function createDie(THREE, canvas, tray) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 7.5);

  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const sun = new THREE.DirectionalLight(0xffe0c0, 2.6);
  sun.position.set(-3, 4, 5);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffb88a, 0.8);
  rim.position.set(4, -2, 2);
  scene.add(rim);

  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const positions = geometry.getAttribute("position");
  const faces = [];
  for (let face = 0; face < 20; face++) {
    const a = new THREE.Vector3().fromBufferAttribute(positions, face * 3);
    const b = new THREE.Vector3().fromBufferAttribute(positions, face * 3 + 1);
    const c = new THREE.Vector3().fromBufferAttribute(positions, face * 3 + 2);
    const centre = a.clone().add(b).add(c).divideScalar(3);
    faces.push({ a, centre, normal: centre.clone().normalize(), number: 0 });
  }

  let next = 1;
  faces.forEach((face) => {
    if (face.number) return;
    const opposite = faces.find((other) => !other.number && other.normal.dot(face.normal) < -0.99);
    face.number = next;
    opposite.number = 21 - next;
    next += 1;
  });

  const columns = 5;
  const cell = 256;
  const atlas = document.createElement("canvas");
  atlas.width = columns * cell;
  atlas.height = 4 * cell;
  const paint = atlas.getContext("2d");
  const family = getComputedStyle(document.documentElement).getPropertyValue("--ff-grenze") || "serif";
  paint.fillStyle = "#9c1f14";
  paint.fillRect(0, 0, atlas.width, atlas.height);

  const uvs = [];
  faces.forEach((face, index) => {
    const x = (index % columns) * cell;
    const y = Math.floor(index / columns) * cell;
    const apex = [x + cell / 2, y + 26];
    const left = [x + cell * 0.05, y + 225];
    const right = [x + cell * 0.95, y + 225];

    const shade = paint.createLinearGradient(x, y, x + cell, y + cell);
    shade.addColorStop(0, "#ff8a3a");
    shade.addColorStop(1, "#c2321c");
    paint.fillStyle = shade;
    paint.beginPath();
    paint.moveTo(...apex);
    paint.lineTo(...left);
    paint.lineTo(...right);
    paint.closePath();
    paint.fill();
    paint.strokeStyle = "rgb(34 9 13 / 0.5)";
    paint.lineWidth = 5;
    paint.stroke();

    paint.fillStyle = "#22090d";
    paint.font = `600 84px ${family}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    const label = String(face.number);
    const centreY = y + 160;
    paint.fillText(label, x + cell / 2, centreY);
    if (label === "6" || label === "9") paint.fillRect(x + cell / 2 - 16, centreY + 34, 32, 6);

    const toUv = ([px, py]) => [px / atlas.width, 1 - py / atlas.height];
    uvs.push(...toUv(apex), ...toUv(left), ...toUv(right));
  });
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));

  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshPhysicalMaterial({
    map: texture,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  const shadow = tray.querySelector(".dice__shadow");
  const toCamera = new THREE.Vector3(0, 0, 1);

  function orientationFor(number) {
    const face = faces.find((item) => item.number === number);
    const facing = new THREE.Quaternion().setFromUnitVectors(face.normal, toCamera);
    const up = face.a.clone().sub(face.centre).applyQuaternion(facing);
    const roll = new THREE.Quaternion().setFromAxisAngle(toCamera, -Math.atan2(-up.x, up.y));
    return roll.multiply(facing);
  }

  function resize() {
    const size = tray.clientWidth;
    renderer.setSize(size, size, false);
    renderer.render(scene, camera);
  }

  let timeline;
  mesh.quaternion.copy(orientationFor(20));
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(tray);

  return {
    roll(number) {
      return new Promise((resolve) => {
        const start = mesh.quaternion.clone();
        const end = orientationFor(number);
        const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        const turns = Math.PI * 2 * (3 + Math.floor(Math.random() * 2));
        const spin = new THREE.Quaternion();
        const state = { t: 0, lift: 0 };

        renderer.setAnimationLoop(() => {
          const settle = gsap.parseEase("power3.out")(state.t);
          spin.setFromAxisAngle(axis, (1 - settle) * turns);
          mesh.quaternion.copy(start).slerp(end, settle).premultiply(spin);
          mesh.position.set(Math.sin(state.t * Math.PI) * 0.35, Math.sin(state.t * Math.PI * 2) * 0.2, state.lift);
          shadow.style.scale = String(1 + state.lift * 0.35);
          shadow.style.opacity = String(1 - state.lift * 0.3);
          renderer.render(scene, camera);
        });

        timeline = gsap
          .timeline({
            onComplete: () => {
              renderer.setAnimationLoop(null);
              mesh.quaternion.copy(end);
              mesh.position.set(0, 0, 0);
              renderer.render(scene, camera);
              resolve();
            },
          })
          .to(state, { t: 1, duration: 1.2, ease: "none" }, 0)
          .to(state, { lift: 1.9, duration: 0.35, ease: "power2.out" }, 0)
          .to(state, { lift: 0, duration: 0.85, ease: "bounce.out" }, 0.35);
      });
    },
    destroy() {
      resizeObserver.disconnect();
      timeline?.kill();
      renderer.setAnimationLoop(null);
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
    },
  };
}
