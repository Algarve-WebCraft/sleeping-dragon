"use strict";

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const bell = (x, centre, width) => Math.exp(-(((x - centre) / width) ** 2));

function curveValue(stops, s) {
  for (let i = 1; i < stops.length; i++) {
    if (s <= stops[i][0]) {
      const [s0, v0] = stops[i - 1];
      const [s1, v1] = stops[i];
      return mix(v0, v1, smooth(0, 1, (s - s0) / (s1 - s0)));
    }
  }
  return stops[stops.length - 1][1];
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")];
}

let skinCanvases;

function paintSkinCanvases() {
  const width = 512;
  const height = 1024;
  const [colourCanvas, colour] = makeCanvas(width, height);
  const [heightCanvas, bump] = makeCanvas(width, height);
  const [glowCanvas, glow] = makeCanvas(width, height);
  const belly = 0.13 * height;

  const base = colour.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, "#a4622a");
  base.addColorStop(0.11, "#8a3518");
  base.addColorStop(0.2, "#6e1216");
  base.addColorStop(0.5, "#33060a");
  base.addColorStop(0.8, "#6e1216");
  base.addColorStop(0.89, "#8a3518");
  base.addColorStop(1, "#a4622a");
  colour.fillStyle = base;
  colour.fillRect(0, 0, width, height);
  bump.fillStyle = "#000";
  bump.fillRect(0, 0, width, height);
  glow.fillStyle = "#000";
  glow.fillRect(0, 0, width, height);

  const rowHeight = 30;
  const columnWidth = 42;
  const rows = [];
  for (let y = belly; y <= height - belly; y += rowHeight * 0.5) rows.push(y);

  rows.forEach((y, row) => {
    const offset = (row % 2) * (columnWidth / 2);
    const nearBelly = 1 - Math.min(y - belly, height - belly - y) / (height / 2 - belly);
    for (let x = width + columnWidth; x >= -columnWidth; x -= columnWidth) {
      const cx = x + offset;
      const shape = (context) => {
        context.beginPath();
        context.moveTo(cx - columnWidth * 0.55, y - rowHeight * 0.6);
        context.quadraticCurveTo(cx + columnWidth * 0.75, y - rowHeight * 0.75, cx + columnWidth * 0.6, y);
        context.quadraticCurveTo(
          cx + columnWidth * 0.75,
          y + rowHeight * 0.75,
          cx - columnWidth * 0.55,
          y + rowHeight * 0.6,
        );
        context.closePath();
      };

      const shine = colour.createRadialGradient(cx + 4, y - 4, 1, cx, y, columnWidth * 0.75);
      shine.addColorStop(0, `rgb(255 150 110 / ${0.16 + nearBelly * 0.08})`);
      shine.addColorStop(0.6, "rgb(120 20 20 / 0.08)");
      shine.addColorStop(1, "rgb(10 0 0 / 0.55)");
      shape(colour);
      colour.fillStyle = shine;
      colour.fill();
      colour.strokeStyle = "rgb(12 2 3 / 0.7)";
      colour.lineWidth = 1.5;
      colour.stroke();

      const dome = bump.createRadialGradient(cx + 2, y, 1, cx, y, columnWidth * 0.7);
      dome.addColorStop(0, "#fff");
      dome.addColorStop(1, "#222");
      shape(bump);
      bump.fillStyle = dome;
      bump.fill();
      bump.strokeStyle = "#000";
      bump.lineWidth = 2;
      bump.stroke();

      if (nearBelly > 0.55) {
        shape(glow);
        glow.strokeStyle = `rgb(255 110 30 / ${(nearBelly - 0.55) * 0.9})`;
        glow.lineWidth = 2;
        glow.stroke();
      }
    }
  });

  const plateWidth = 64;
  [
    [0, belly],
    [height - belly, height],
  ].forEach(([top, bottom]) => {
    for (let x = 0; x < width; x += plateWidth) {
      const plate = colour.createLinearGradient(x, 0, x + plateWidth, 0);
      plate.addColorStop(0, "#c78a3e");
      plate.addColorStop(0.7, "#a05a26");
      plate.addColorStop(1, "#5a240e");
      colour.fillStyle = plate;
      colour.fillRect(x, top, plateWidth, bottom - top);
      colour.fillStyle = "rgb(30 6 4 / 0.85)";
      colour.fillRect(x + plateWidth - 3, top, 3, bottom - top);

      const ridge = bump.createLinearGradient(x, 0, x + plateWidth, 0);
      ridge.addColorStop(0, "#ddd");
      ridge.addColorStop(0.8, "#888");
      ridge.addColorStop(1, "#000");
      bump.fillStyle = ridge;
      bump.fillRect(x, top, plateWidth, bottom - top);

      glow.fillStyle = "rgb(255 120 30 / 0.95)";
      glow.fillRect(x + plateWidth - 4, top, 4, bottom - top);
    }
  });

  const source = bump.getImageData(0, 0, width, height).data;
  const [normalCanvas, normalContext] = makeCanvas(width, height);
  const normals = normalContext.createImageData(width, height);
  const at = (x, y) => source[(((y + height) % height) * width + ((x + width) % width)) * 4] / 255;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
      const length = Math.hypot(dx, dy, 1);
      const k = (y * width + x) * 4;
      normals.data[k] = ((-dx / length) * 0.5 + 0.5) * 255;
      normals.data[k + 1] = ((dy / length) * 0.5 + 0.5) * 255;
      normals.data[k + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      normals.data[k + 3] = 255;
    }
  }
  normalContext.putImageData(normals, 0, 0);

  return { colourCanvas, normalCanvas, glowCanvas };
}

function paintSkin(THREE) {
  skinCanvases ??= paintSkinCanvases();
  const { colourCanvas, normalCanvas, glowCanvas } = skinCanvases;
  const texture = (canvas, srgb) => {
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    if (srgb) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  };

  return {
    map: texture(colourCanvas, true),
    normalMap: texture(normalCanvas, false),
    emissiveMap: texture(glowCanvas, true),
  };
}

function framesAlong(THREE, points) {
  const up = new THREE.Vector3(0, 1, 0);
  let length = 0;
  return points.map((p, i) => {
    const previous = points[Math.max(i - 1, 0)];
    const next = points[Math.min(i + 1, points.length - 1)];
    const tangent = next.clone().sub(previous).normalize();
    if (i > 0) length += p.distanceTo(points[i - 1]);
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();
    return { p, tangent, side, normal, length, s: i / (points.length - 1) };
  });
}

function fillTube(geometry, rings, segments, profile) {
  const positions = geometry.attributes.position.array;
  rings.forEach((ring, i) => {
    for (let j = 0; j <= segments; j++) {
      const angle = -Math.PI / 2 + (j / segments) * TAU;
      const [a, b] = profile(angle, ring);
      const k = (i * (segments + 1) + j) * 3;
      positions[k] = ring.p.x + ring.side.x * a + ring.normal.x * b;
      positions[k + 1] = ring.p.y + ring.side.y * a + ring.normal.y * b;
      positions[k + 2] = ring.p.z + ring.side.z * a + ring.normal.z * b;
    }
  });
  geometry.attributes.position.needsUpdate = true;
  geometry.computeVertexNormals();

  const normals = geometry.attributes.normal.array;
  for (let i = 0; i < rings.length; i++) {
    const first = i * (segments + 1) * 3;
    const last = first + segments * 3;
    for (let c = 0; c < 3; c++) {
      const average = (normals[first + c] + normals[last + c]) / 2;
      normals[first + c] = average;
      normals[last + c] = average;
    }
  }
  geometry.attributes.normal.needsUpdate = true;
}

function tubeGeometry(THREE, rings, segments, profile, { uScale = 1.2, breath = () => 0 } = {}) {
  const count = rings.length * (segments + 1);
  const geometry = new THREE.BufferGeometry();
  const uvs = new Float32Array(count * 2);
  const breaths = new Float32Array(count);
  const indices = [];

  rings.forEach((ring, i) => {
    for (let j = 0; j <= segments; j++) {
      const k = i * (segments + 1) + j;
      uvs[k * 2] = ring.length * uScale;
      uvs[k * 2 + 1] = j / segments;
      breaths[k] = breath(ring, -Math.PI / 2 + (j / segments) * TAU);
      if (i < rings.length - 1 && j < segments) {
        const below = k + segments + 1;
        indices.push(k, below, k + 1, below, below + 1, k + 1);
      }
    }
  });

  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute("aBreath", new THREE.BufferAttribute(breaths, 1));
  geometry.setIndex(indices);
  fillTube(geometry, rings, segments, profile);
  return geometry;
}

function taperedTube(THREE, points, radius, segments, colourAt) {
  const rings = framesAlong(THREE, points);
  const geometry = tubeGeometry(THREE, rings, segments, (angle, ring) => {
    const r = radius(ring.s);
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
  if (colourAt) {
    const colours = [];
    const colour = new THREE.Color();
    rings.forEach((ring) => {
      colour.set(colourAt(ring.s));
      for (let j = 0; j <= segments; j++) colours.push(colour.r, colour.g, colour.b);
    });
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  }
  return geometry;
}

function particleMaterial(THREE, additive) {
  return new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uScale: { value: 1 } },
    vertexShader: `
      attribute float aSize;
      attribute float aLife;
      varying float vLife;
      uniform float uScale;
      void main() {
        vLife = aLife;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: additive
      ? `
      varying float vLife;
      void main() {
        if (vLife >= 1.0) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float soft = 1.0 - smoothstep(0.0, 1.0, d);
        vec3 hot = vec3(1.0, 0.93, 0.62);
        vec3 warm = vec3(1.0, 0.45, 0.08);
        vec3 deep = vec3(0.55, 0.06, 0.02);
        vec3 colour = mix(hot, warm, smoothstep(0.0, 0.35, vLife));
        colour = mix(colour, deep, smoothstep(0.45, 0.95, vLife));
        float alpha = soft * (1.0 - vLife) * 0.85;
        gl_FragColor = vec4(colour * alpha, alpha);
      }
    `
      : `
      varying float vLife;
      void main() {
        if (vLife >= 1.0) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float soft = 1.0 - smoothstep(0.1, 1.0, d);
        float alpha = soft * smoothstep(0.0, 0.15, vLife) * (1.0 - vLife) * 0.35;
        gl_FragColor = vec4(vec3(0.16, 0.11, 0.1) * alpha, alpha);
      }
    `,
  });
}

function particleSystem(THREE, count, additive) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const lives = new Float32Array(count).fill(1);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aLife", new THREE.BufferAttribute(lives, 1));
  const material = particleMaterial(THREE, additive);
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const particles = Array.from({ length: count }, () => ({
    age: 1,
    span: 1,
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    size: 1,
    grow: 0,
  }));
  let cursor = 0;

  return {
    points,
    emit(origin, velocity, { span, size, grow = 0, spread = 0.1 }) {
      const particle = particles[cursor];
      cursor = (cursor + 1) % count;
      particle.age = 0;
      particle.span = span * (0.75 + Math.random() * 0.5);
      particle.size = size * (0.7 + Math.random() * 0.6);
      particle.grow = grow;
      particle.position.copy(origin);
      particle.velocity
        .copy(velocity)
        .add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(spread));
    },
    update(delta, lift) {
      particles.forEach((particle, i) => {
        if (particle.age < particle.span) {
          particle.age += delta;
          particle.velocity.y += lift * delta;
          particle.velocity.multiplyScalar(1 - delta * 1.4);
          particle.position.addScaledVector(particle.velocity, delta);
        }
        const life = clamp01(particle.age / particle.span);
        lives[i] = life;
        sizes[i] = particle.size * (1 + particle.grow * life);
        positions[i * 3] = particle.position.x;
        positions[i * 3 + 1] = particle.position.y;
        positions[i * 3 + 2] = particle.position.z;
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aSize.needsUpdate = true;
      geometry.attributes.aLife.needsUpdate = true;
    },
    setScale(scale) {
      material.uniforms.uScale.value = scale;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

function glowTexture(THREE, inner, outer) {
  const [canvas, context] = makeCanvas(128, 128);
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const bodyShape = [
  [0, 1],
  [0.15, 1.05],
  [0.29, 0.88],
  [0.42, 0.96],
  [0.56, 0.7],
  [0.74, 0.36],
  [0.9, 0.15],
  [1, 0.05],
];

const bodyRadius = (t) => 0.46 * mix(0.8, 1, smooth(0, 0.08, t)) * curveValue(bodyShape, t);

const spinePoint = (THREE, t) => {
  const angle = ((25 - t * 352) * Math.PI) / 180;
  const radius = 1.1 * (1 + 0.07 * Math.cos(2 * angle + 0.6)) + 0.42 * smooth(0.5, 1, t);
  const y = bodyRadius(t) * 0.8 + 0.07 * bell(t, 0.12, 0.08) + 0.1 * smooth(0.9, 1, t);
  return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
};

const poses = {
  asleep: {
    joint: [0.66, 0.3, 1.12],
    yaw: -2.73,
    pitch: -0.06,
    roll: 0.1,
    camera: [1.9, 3.1, 5.1],
    target: [0.05, 0.3, 0.3],
  },
  awake: {
    joint: [0.74, 0.98, 1.05],
    yaw: -2.3,
    pitch: 0.4,
    roll: 0,
    camera: [1.5, 2.3, 4.9],
    target: [0.15, 0.5, 0.35],
  },
};

function mottoTexture(THREE, text) {
  const [canvas, context] = makeCanvas(1024, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--ff-grenze-gotisch").trim() || "serif";

  const draw = () => {
    context.clearRect(0, 0, 1024, 256);
    let size = 150;
    context.font = `600 ${size}px ${family}`;
    size = Math.min(size, (size * 900) / context.measureText(text).width);
    context.font = `600 ${size}px ${family}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    [
      ["rgb(20 4 2 / 0.9)", 40, "rgb(30 8 4 / 0.85)"],
      ["rgb(255 60 10)", 48, "#ff5a10"],
      ["rgb(255 120 30)", 24, "#ff8a20"],
      ["#ffd27a", 10, "#fff4d0"],
    ].forEach(([glow, blur, fill]) => {
      context.shadowColor = glow;
      context.shadowBlur = blur;
      context.fillStyle = fill;
      context.fillText(text, 512, 132);
    });
    texture.needsUpdate = true;
  };

  draw();
  document.fonts.load(`600 150px ${family}`).then(draw);
  return texture;
}

export function createDragon(THREE, canvas, { awake = false, motto: mottoText } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 60);
  const view = awake ? poses.awake : poses.asleep;
  camera.position.set(...view.camera);
  camera.lookAt(...view.target);

  scene.add(new THREE.HemisphereLight(0xffc9a0, 0x2a0306, 0.9));
  const key = new THREE.DirectionalLight(0xffd2a8, 2.4);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff4a1a, 3.2);
  rim.position.set(3, 2.5, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xff7a3a, 0.6);
  fill.position.set(4, 1, 3);
  scene.add(fill);
  const mouthLight = new THREE.PointLight(0xff7a2a, 1, 3.2, 1.6);
  scene.add(mouthLight);

  const skin = paintSkin(THREE);
  const breathUniform = { value: 0 };
  const skinMaterial = new THREE.MeshStandardMaterial({
    map: skin.map,
    normalMap: skin.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    emissiveMap: skin.emissiveMap,
    emissive: new THREE.Color(0xff6a20),
    emissiveIntensity: 0.4,
    roughness: 0.42,
    metalness: 0.18,
  });
  skinMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uBreath = breathUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aBreath;\nuniform float uBreath;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += objectNormal * aBreath * uBreath;");
  };
  const hornMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1 });
  const membraneMaterial = new THREE.MeshStandardMaterial({
    color: 0x7a1e1e,
    emissive: 0x5a1208,
    roughness: 0.6,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const lidMaterial = new THREE.MeshStandardMaterial({ color: 0x4a080d, roughness: 0.45, metalness: 0.15 });
  const clawMaterial = new THREE.MeshStandardMaterial({ color: 0x140605, roughness: 0.3 });
  const toothMaterial = new THREE.MeshStandardMaterial({ color: 0xead9b4, roughness: 0.35 });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x0a0102, roughness: 0.8 });
  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffb02e,
    emissive: 0xff8a1a,
    emissiveIntensity: 1,
    roughness: 0.15,
  });

  const dragon = new THREE.Group();
  scene.add(dragon);
  const disposables = [skinMaterial, hornMaterial, clawMaterial, darkMaterial, eyeMaterial, skin.map, skin.normalMap];
  disposables.push(skin.emissiveMap, membraneMaterial, lidMaterial, toothMaterial);
  const add = (geometry, material, parent = dragon) => {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    disposables.push(geometry);
    return mesh;
  };

  const spine = framesAlong(
    THREE,
    Array.from({ length: 240 }, (_, i) => spinePoint(THREE, i / 239)),
  );
  const segments = 30;
  const bodyProfile = (angle, ring) => {
    const r = bodyRadius(ring.s);
    const crest = 1 + 0.09 * bell(angle, Math.PI / 2, 0.28);
    const plates = Math.sin(angle) < -0.6 ? 1 - 0.03 * Math.abs(Math.sin(ring.length * 31)) : 1;
    const flatten = Math.sin(angle) < 0 ? 0.78 : 0.95;
    const outward = (centre) => Math.max(Math.cos(angle - centre), 0) ** 2;
    const bulge = 1 + 0.34 * bell(ring.s, 0.43, 0.045) * outward(0.35) + 0.2 * bell(ring.s, 0.07, 0.04) * outward(0.2);
    const scale = crest * plates * bulge;
    return [Math.cos(angle) * r * 1.12 * scale, Math.sin(angle) * r * flatten * scale];
  };
  add(
    tubeGeometry(THREE, spine, segments, bodyProfile, {
      breath: (ring) => 0.045 * bell(ring.s, 0.17, 0.12),
    }),
    skinMaterial,
  );

  const bodyPoint = (t, angle, lift = 0) => {
    const ring = spine[Math.round(clamp01(t) * (spine.length - 1))];
    const [a, b] = bodyProfile(angle, ring);
    return ring.p
      .clone()
      .addScaledVector(ring.side, a * (1 + lift))
      .addScaledVector(ring.normal, b * (1 + lift));
  };

  const spikes = [];
  for (let length = 0.12; length < spine[spine.length - 1].length * 0.93; length += 0.17) {
    const ring = spine.find((item) => item.length >= length);
    spikes.push(ring);
  }
  const spikeGeometry = new THREE.ConeGeometry(0.5, 1, 7);
  spikeGeometry.translate(0, 0.5, 0);
  const spikeColours = [];
  const spikePositions = spikeGeometry.attributes.position;
  for (let i = 0; i < spikePositions.count; i++) {
    const tip = spikePositions.getY(i);
    const colour = new THREE.Color(0x2a0507).lerp(new THREE.Color(0xd8b98a), tip ** 1.6);
    spikeColours.push(colour.r, colour.g, colour.b);
  }
  spikeGeometry.setAttribute("color", new THREE.Float32BufferAttribute(spikeColours, 3));
  const spikeMesh = new THREE.InstancedMesh(spikeGeometry, hornMaterial, spikes.length);
  disposables.push(spikeGeometry, spikeMesh);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  spikes.forEach((ring, i) => {
    const r = bodyRadius(ring.s);
    const direction = ring.normal.clone().addScaledVector(ring.tangent, 0.75).normalize();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    const position = ring.p.clone().addScaledVector(ring.normal, r * 0.95 * 1.09);
    const height = (0.05 + r * 0.34) * (1 + 0.55 * bell(ring.s, 0.12, 0.12)) * (i % 2 ? 0.7 : 1);
    matrix.compose(position, quaternion, new THREE.Vector3(height * 0.42, height, height * 0.42));
    spikeMesh.setMatrixAt(i, matrix);
  });
  dragon.add(spikeMesh);

  const wingStart = 0.07;
  const wingEnd = 0.41;
  const boneColour = (s) => new THREE.Color(0x3a070b).lerp(new THREE.Color(0x7a3a24), s * 0.7);
  const across = 10;

  function addWing({
    mirror,
    root,
    rise,
    span,
    peak = 0.21,
    reach = span,
    hold = 0,
    from = wingStart,
    to = wingEnd,
    bulge,
    edgeAngle,
    scallop,
  }) {
    const wingRingsUsed = spine.filter((ring) => ring.s >= from && ring.s <= to);
    const arch = (t) => rise * (t < peak ? bell(t, peak, reach) : bell(Math.max(peak, t - hold), peak, span));
    const wristAt = peak + hold / 2 - 0.02;
    const side = (angle) => (mirror ? Math.PI - angle : angle);
    const wingEdge = (t) =>
      bodyPoint(t, side(edgeAngle + scallop * Math.abs(Math.sin((Math.PI * (t - 0.1)) / 0.0775))), -0.03);
    const wingBone = (t) =>
      bodyPoint(t, side(root), mix(-0.15, 0.25 + arch(t), smooth(from, from + 0.12, t))).lerp(
        wingEdge(t),
        smooth(to - 0.2, to, t),
      );
    const skinPoint = (t, f, lift = 0) => {
      const ring = spine[Math.round(clamp01(t) * (spine.length - 1))];
      const fade = smooth(from, from + 0.08, t);
      const point = wingBone(t).lerp(wingEdge(t), f * fade);
      return point.addScaledVector(point.clone().sub(ring.p).normalize(), Math.sin(Math.PI * f) * bulge * fade + lift);
    };
    const wingPositions = [];
    const wingIndices = [];
    wingRingsUsed.forEach((ring, i) => {
      for (let k = 0; k <= across; k++) {
        const point = skinPoint(ring.s, k / across);
        wingPositions.push(point.x, point.y, point.z);
        if (i < wingRingsUsed.length - 1 && k < across) {
          const a = i * (across + 1) + k;
          wingIndices.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
        }
      }
    });
    const wingGeometry = new THREE.BufferGeometry();
    wingGeometry.setAttribute("position", new THREE.Float32BufferAttribute(wingPositions, 3));
    wingGeometry.setIndex(wingIndices);
    wingGeometry.computeVertexNormals();
    add(wingGeometry, membraneMaterial);

    const armPoints = wingRingsUsed.map((ring) => wingBone(ring.s));
    add(
      taperedTube(
        THREE,
        armPoints,
        (s) => mix(0.07, 0.03, s) * (1 + 0.5 * bell(s, 0.35, 0.12)) * mix(1, 0.2, smooth(0.75, 1, s)),
        10,
        boneColour,
      ),
      hornMaterial,
    );
    const wingWrist = wingBone(wristAt);
    const fingers = [];
    for (let t = 0.1775; t <= to + 0.001; t += 0.0775) if (t > wristAt + 0.04) fingers.push(t);
    fingers.slice(-5).forEach((t) => {
      const knots = [0, 0.3, 0.6, 0.85, 1].map((u) => skinPoint(mix(wristAt, t, 1 - (1 - u) ** 1.4), u, 0.015));
      add(
        taperedTube(THREE, new THREE.CatmullRomCurve3(knots).getPoints(24), (s) => mix(0.028, 0.008, s), 8, boneColour),
        hornMaterial,
      );
    });
    const thumb = new THREE.Mesh(spikeGeometry, hornMaterial);
    thumb.position.copy(wingWrist);
    const wristRing = spine[Math.round(wristAt * (spine.length - 1))];
    thumb.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      wristRing.normal.clone().addScaledVector(wristRing.tangent, -0.9).normalize(),
    );
    thumb.scale.set(0.05, 0.16, 0.05);
    dragon.add(thumb);
  }
  addWing({
    mirror: false,
    root: 0.95,
    rise: 0.6,
    span: 0.1,
    from: 0.1,
    bulge: 0.1,
    edgeAngle: 0.2,
    scallop: 0.32,
  });
  addWing({
    mirror: true,
    root: 1.05,
    rise: 0.62,
    span: 0.08,
    peak: 0.08,
    hold: 0.22,
    reach: 0.05,
    from: 0.03,
    to: 0.565,
    bulge: 0.14,
    edgeAngle: 0.4,
    scallop: 0.26,
  });

  const up = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(...poses.asleep.joint).sub(spine[0].p).setY(0).normalize();
  const outward = new THREE.Vector3(forward.z, 0, -forward.x);
  const shoulder = bodyPoint(0.04, -0.7, -0.25);
  const elbow = shoulder.clone().addScaledVector(outward, 0.08).addScaledVector(forward, -0.03);
  elbow.y = 0.15;
  const wrist = elbow.clone().addScaledVector(forward, 0.6);
  wrist.y = 0.08;
  const paw = wrist.clone().addScaledVector(forward, 0.1);
  paw.y = 0.06;
  add(
    taperedTube(
      THREE,
      new THREE.CatmullRomCurve3([
        bodyPoint(0.04, -0.7, -0.85),
        elbow,
        wrist,
        paw.clone().addScaledVector(forward, -0.05),
      ]).getPoints(40),
      (s) => mix(0.15, 0.04, smooth(0.1, 0.85, s)) * (1 + 0.2 * bell(s, 0.3, 0.12)),
      16,
    ),
    skinMaterial,
  );
  const clawGeometry = new THREE.ConeGeometry(0.024, 0.11, 6);
  clawGeometry.translate(0, 0.045, 0);
  const palmGeometry = new THREE.SphereGeometry(1, 16, 12);
  disposables.push(clawGeometry, palmGeometry);
  function addFoot(at, direction) {
    const palm = new THREE.Mesh(palmGeometry, skinMaterial);
    palm.position.copy(at).addScaledVector(direction, -0.03);
    palm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(direction.clone().cross(up), direction, up));
    palm.scale.set(0.09, 0.11, 0.05);
    dragon.add(palm);
    const base = palm.position.clone();
    [-1, 0, 1].forEach((offset) => {
      const toeDirection = direction.clone().applyAxisAngle(up, offset * 0.42);
      const tip = at.clone().addScaledVector(toeDirection, offset ? 0.12 : 0.15);
      tip.y = 0.03;
      const knuckle = at.clone().lerp(tip, 0.5);
      knuckle.y += 0.025;
      add(
        taperedTube(
          THREE,
          new THREE.QuadraticBezierCurve3(base, knuckle, tip).getPoints(10),
          (s) => mix(0.045, 0.02, s),
          8,
        ),
        skinMaterial,
      );
      const claw = new THREE.Mesh(clawGeometry, clawMaterial);
      claw.position.copy(tip);
      claw.quaternion.setFromUnitVectors(
        up,
        toeDirection
          .clone()
          .add(new THREE.Vector3(0, -0.55, 0))
          .normalize(),
      );
      dragon.add(claw);
    });
  }
  addFoot(paw, forward);

  const hindRing = spine[Math.round(0.47 * (spine.length - 1))];
  const hindHeel = bodyPoint(0.47, -0.35, -0.06);
  hindHeel.y = 0.08;
  const hindToe = hindHeel.clone().addScaledVector(hindRing.tangent, -0.34).addScaledVector(hindRing.side, -0.03);
  hindToe.y = 0.05;
  add(
    taperedTube(
      THREE,
      new THREE.CatmullRomCurve3([bodyPoint(0.45, -0.2, -0.2), hindHeel, hindToe]).getPoints(30),
      (s) => mix(0.13, 0.05, s),
      14,
    ),
    skinMaterial,
  );
  addFoot(hindToe, hindRing.tangent.clone().negate().setY(0).normalize());

  const head = new THREE.Group();
  dragon.add(head);
  head.scale.setScalar(1.18);
  const headLength = 0.95;
  const headStops = {
    width: [
      [0, 0.2],
      [0.15, 0.25],
      [0.3, 0.24],
      [0.47, 0.18],
      [0.62, 0.15],
      [0.82, 0.145],
      [0.95, 0.12],
      [0.985, 0.085],
      [1, 0.001],
    ],
    top: [
      [0, 0.17],
      [0.15, 0.2],
      [0.3, 0.2],
      [0.46, 0.13],
      [0.62, 0.1],
      [0.85, 0.1],
      [0.95, 0.085],
      [0.985, 0.06],
      [1, 0.001],
    ],
    bottom: [
      [0, 0.16],
      [0.2, 0.15],
      [0.4, 0.12],
      [0.62, 0.095],
      [0.85, 0.08],
      [0.95, 0.07],
      [0.985, 0.05],
      [1, 0.001],
    ],
  };
  const headRings = framesAlong(
    THREE,
    Array.from({ length: 72 }, (_, i) => new THREE.Vector3((i / 71) * headLength, 0, 0)),
  );
  const headProfile = (angle, ring) => {
    const s = ring.s;
    const side = Math.cos(angle);
    const up = Math.sin(angle);
    const width = curveValue(headStops.width, s);
    const height = up > 0 ? curveValue(headStops.top, s) : curveValue(headStops.bottom, s);
    const fromTop = Math.abs(angle - Math.PI / 2);
    const brow = 0.085 * bell(s, 0.28, 0.07) * bell(fromTop, 0.7, 0.26);
    const cheek = 0.035 * bell(s, 0.14, 0.07) * bell(up, -0.1, 0.45) * (side !== 0 ? 1 : 0);
    const nostril = 0.026 * bell(s, 0.91, 0.03) * bell(fromTop, 0.6, 0.25);
    const mouth = s > 0.3 ? -0.05 * bell(up, -0.12, 0.1) * smooth(0.3, 0.38, s) : 0;
    const box = (value) => Math.sign(value) * Math.abs(value) ** 0.78;
    const grow = 1 + (brow + cheek + nostril + mouth) / Math.max(width, height);
    return [box(side) * width * grow, box(up) * height * grow];
  };
  const headGeometry = tubeGeometry(THREE, headRings, 36, headProfile, { uScale: 2.4 });
  add(headGeometry, skinMaterial, head);

  const onHead = (s, angle, sideSign, out = 0) => {
    const mirrored = sideSign > 0 ? angle : Math.PI - angle;
    const [a, b] = headProfile(mirrored, { s });
    const outward = new THREE.Vector3(0, b, a).normalize();
    return new THREE.Vector3(s * headLength, b, a).addScaledVector(outward, out);
  };

  const teeth = [];
  const hornColour = (s) => new THREE.Color(0x1c0604).lerp(new THREE.Color(0xe2c89a), s ** 1.4);
  [1, -1].forEach((sideSign) => {
    add(
      taperedTube(
        THREE,
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.14, 0.15, 0.1 * sideSign),
          new THREE.Vector3(-0.08, 0.27, 0.17 * sideSign),
          new THREE.Vector3(-0.36, 0.31, 0.24 * sideSign),
          new THREE.Vector3(-0.6, 0.21, 0.29 * sideSign),
        ]).getPoints(48),
        (s) => mix(0.058, 0.004, s ** 0.9),
        12,
        hornColour,
      ),
      hornMaterial,
      head,
    );
    [0.12, 0.2, 0.28].forEach((s, i) => {
      const spike = new THREE.Mesh(spikeGeometry, hornMaterial);
      spike.position.copy(onHead(s, -0.55, sideSign, -0.01));
      spike.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-1, -0.25, 0.55 * sideSign).normalize(),
      );
      spike.scale.set(0.03, 0.1 - i * 0.017, 0.03);
      head.add(spike);
    });

    const mouthLine = Array.from({ length: 34 }, (_, i) => {
      const s = mix(0.3, 0.985, i / 33);
      return onHead(s, -0.12 - 0.09 * (1 - smooth(0.3, 0.42, s)), sideSign, 0.002);
    });
    add(
      taperedTube(THREE, mouthLine, (s) => mix(0.01, 0.022, s) * mix(0.5, 1, smooth(0, 0.15, s)), 6),
      darkMaterial,
      head,
    );
    for (let s = 0.44; s < 0.95; s += 0.055) {
      teeth.push({ at: onHead(s, -0.08, sideSign, 0), down: true, length: s > 0.6 ? 0.075 : 0.058 });
    }
    for (let s = 0.47; s < 0.92; s += 0.075) {
      teeth.push({ at: onHead(s, -0.17, sideSign, 0), down: false, length: 0.048 });
    }

    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), darkMaterial);
    nostril.position.copy(onHead(0.95, 1.05, sideSign, -0.004));
    nostril.scale.set(1.5, 0.7, 1);
    disposables.push(nostril.geometry);
    head.add(nostril);

    [
      [0.8, 0.09],
      [0.66, 0.065],
    ].forEach(([s, length]) => {
      const fang = new THREE.Mesh(spikeGeometry, hornMaterial);
      fang.position.copy(onHead(s, -0.12, sideSign, -0.012));
      fang.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.15, 1, 0).normalize());
      fang.rotation.z += Math.PI;
      fang.scale.set(length * 0.32, length, length * 0.32);
      head.add(fang);
    });
  });

  const teethMesh = new THREE.InstancedMesh(spikeGeometry, toothMaterial, teeth.length);
  teeth.forEach(({ at, down, length }, i) => {
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.15, down ? -1 : 1, 0).normalize());
    matrix.compose(at, quaternion, new THREE.Vector3(length * 0.35, length, length * 0.35));
    teethMesh.setMatrixAt(i, matrix);
  });
  head.add(teethMesh);
  disposables.push(teethMesh);

  const pupilGeometry = new THREE.SphereGeometry(0.05, 16, 12);
  disposables.push(pupilGeometry);
  const eyes = [1, -1].map((sideSign) => {
    const group = new THREE.Group();
    const surface = onHead(0.29, 0.55, sideSign, -0.018);
    group.position.copy(surface);
    group.lookAt(surface.clone().add(new THREE.Vector3(0.35, 0.3, 0.9 * sideSign)));
    head.add(group);
    const ballHolder = new THREE.Group();
    group.add(ballHolder);
    const ball = new THREE.Mesh(pupilGeometry, eyeMaterial);
    ball.scale.set(1.25, 0.7, 0.5);
    const pupil = new THREE.Mesh(pupilGeometry, darkMaterial);
    pupil.scale.set(0.13, 0.6, 0.2);
    pupil.position.z = 0.017;
    ballHolder.add(ball, pupil);
    const upper = new THREE.Mesh(pupilGeometry, lidMaterial);
    upper.scale.set(1.45, 0.62, 0.55);
    const lower = new THREE.Mesh(pupilGeometry, lidMaterial);
    lower.scale.set(1.4, 0.52, 0.52);
    group.add(upper, lower);
    return { ballHolder, upper, lower, sideSign };
  });

  const neckSegments = 24;
  const neckRingCount = 36;
  let neckRings = null;
  let neckGeometry = null;
  const jointPosition = new THREE.Vector3();
  const headQuaternion = new THREE.Quaternion();
  const look = { x: 0, y: 0, tx: 0, ty: 0 };

  function poseHead(wake) {
    const from = poses.asleep;
    const to = poses.awake;
    const w = smooth(0, 1, wake);
    jointPosition.set(...from.joint.map((value, i) => mix(value, to.joint[i], w)));
    const yaw = mix(from.yaw, to.yaw, w) + look.x * 0.25 * w;
    const pitch = mix(from.pitch, to.pitch, w) + look.y * 0.18 * w;
    const roll = mix(from.roll, to.roll, w);
    headQuaternion.setFromEuler(new THREE.Euler(roll, yaw, pitch, "YZX"));
    head.position.copy(jointPosition);
    head.quaternion.copy(headQuaternion);

    const base = spine[0];
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(headQuaternion);
    const points = new THREE.CatmullRomCurve3([
      base.p.clone().addScaledVector(base.tangent, 0.3),
      base.p.clone(),
      base.p
        .clone()
        .addScaledVector(base.tangent, -0.35)
        .add(new THREE.Vector3(0, 0.08 + w * 0.25, 0)),
      jointPosition
        .clone()
        .addScaledVector(axis, -0.22)
        .add(new THREE.Vector3(0, -0.02, 0)),
      jointPosition.clone().addScaledVector(axis, 0.08),
    ]).getPoints(neckRingCount - 1);
    const rings = framesAlong(THREE, points);
    const neckProfile = (angle, ring) => {
      const r = mix(bodyRadius(0) * 1.02, 0.19, smooth(0.15, 0.95, ring.s));
      const crest = 1 + 0.08 * bell(angle, Math.PI / 2, 0.3);
      return [Math.cos(angle) * r * 1.08 * crest, Math.sin(angle) * r * (Math.sin(angle) < 0 ? 0.85 : 1) * crest];
    };
    if (!neckGeometry) {
      neckRings = rings;
      neckGeometry = tubeGeometry(THREE, rings, neckSegments, neckProfile);
      add(neckGeometry, skinMaterial);
    } else {
      rings.forEach((ring, i) => Object.assign(neckRings[i], ring));
      fillTube(neckGeometry, neckRings, neckSegments, neckProfile);
    }

    const open = smooth(0.45, 0.95, wake);
    eyes.forEach(({ ballHolder, upper, lower, sideSign }) => {
      upper.position.y = mix(0.014, 0.05, open);
      upper.rotation.z = -0.38 * sideSign * open;
      lower.position.y = mix(-0.012, -0.045, open);
      ballHolder.rotation.set(-look.y * 0.35, look.x * 0.45, 0);
    });
    eyeMaterial.emissiveIntensity = open * 1.7;
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 3.8),
    new THREE.MeshBasicMaterial({
      map: glowTexture(THREE, "rgb(0 0 0 / 0.7)", "rgb(0 0 0 / 0)"),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.05, 0.002, 0.25);
  scene.add(shadow);
  disposables.push(shadow.geometry, shadow.material, shadow.material.map);

  let motto;
  if (mottoText) {
    motto = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.35),
      new THREE.MeshBasicMaterial({
        map: mottoTexture(THREE, mottoText),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        opacity: 0,
      }),
    );
    motto.rotation.set(-Math.PI / 2, 0.29, 0, "YXZ");
    motto.position.set(-0.3, 0.004, 0.27);
    motto.renderOrder = 1;
    scene.add(motto);
    disposables.push(motto.geometry, motto.material, motto.material.map);
  }

  const flames = particleSystem(THREE, 220, true);
  const smoke = particleSystem(THREE, 80, false);
  scene.add(flames.points, smoke.points);
  const embers = motto ? particleSystem(THREE, 90, true) : null;
  if (embers) scene.add(embers.points);
  const emberAt = new THREE.Vector3();
  const emberAlong = new THREE.Vector3(Math.cos(0.29), 0, -Math.sin(0.29));

  let wakeLevel = 0;
  let time = Math.random() * 10;
  let lastPuff = -1;
  let burstDone = false;
  let compiled = false;
  const mouth = new THREE.Vector3();
  const mouthDirection = new THREE.Vector3();
  const timer = new THREE.Timer();
  timer.connect(document);

  function breathe(phase) {
    return (1 - Math.cos(phase * TAU)) / 2;
  }

  function spitFire(amount, power) {
    for (let i = 0; i < amount; i++) {
      const velocity = mouthDirection
        .clone()
        .multiplyScalar(power * (0.6 + Math.random() * 0.6))
        .add(new THREE.Vector3(0, 0.15 + Math.random() * 0.2, 0));
      flames.emit(mouth, velocity, {
        span: 0.55 + power * 0.25,
        size: 0.07 + power * 0.05,
        spread: 0.35 + power * 0.2,
      });
    }
  }

  function step(delta, animate) {
    time += delta;
    const period = 5.2;
    const phase = (time % period) / period;
    const breath = animate ? breathe(phase) : 0.55;
    breathUniform.value = breath;
    skinMaterial.emissiveIntensity = 0.3 + breath * 0.55 + wakeLevel * 0.35;

    look.x += (look.tx - look.x) * Math.min(delta * 4, 1);
    look.y += (look.ty - look.y) * Math.min(delta * 4, 1);
    poseHead(wakeLevel);
    head.position.y += breath * 0.012;
    head.updateMatrixWorld(true);
    mouth.set(headLength * 1.0, -0.035, 0).applyMatrix4(head.matrixWorld);
    mouthDirection.set(1, -0.15, 0).applyQuaternion(head.quaternion).normalize();

    let heat = 0;
    if (animate) {
      const puffing = phase > 0.52 && phase < 0.7;
      const cycle = Math.floor(time / period);
      if (puffing) {
        const strength = 1 - Math.abs(phase - 0.6) / 0.09;
        spitFire(Math.round(1 + strength * 3), 0.35 + wakeLevel * 0.6);
        heat = strength;
        if (cycle !== lastPuff && phase > 0.62) {
          lastPuff = cycle;
          for (let i = 0; i < 6; i++) {
            smoke.emit(mouth, new THREE.Vector3(0, 0.35, 0).addScaledVector(mouthDirection, 0.2), {
              span: 2.6,
              size: 0.35,
              grow: 2.2,
              spread: 0.15,
            });
          }
        }
      }
      if (wakeLevel > 0.3) {
        spitFire(Math.round(wakeLevel * 2), 0.25);
        heat = Math.max(heat, wakeLevel * 0.6);
      }
      if (wakeLevel > 0.97 && !burstDone) {
        burstDone = true;
        mouthDirection.y += 0.35;
        spitFire(160, 1.8);
      }
      if (wakeLevel < 0.5) burstDone = false;
    }
    flames.update(delta, 1.4);
    smoke.update(delta, 0.25);

    const flicker = animate ? 0.85 + Math.random() * 0.3 : 1;
    mouthLight.position.copy(mouth).addScaledVector(mouthDirection, 0.45);
    mouthLight.intensity = (0.6 + heat * 4 + wakeLevel * 1.2) * flicker;
    if (motto) {
      const shimmer = animate ? 0.9 + 0.1 * Math.sin(time * 13) * Math.sin(time * 7.3) : 1;
      const burning = smooth(0.55, 0.95, wakeLevel);
      motto.material.opacity = burning * shimmer;
      if (animate && burning > 0.5) {
        for (let i = 0; i < 2; i++) {
          emberAt.copy(motto.position).addScaledVector(emberAlong, (Math.random() - 0.5) * 1.25);
          embers.emit(emberAt, new THREE.Vector3(0, 0.12 + Math.random() * 0.15, 0), {
            span: 0.5,
            size: 0.045,
            spread: 0.08,
          });
        }
      }
      embers.update(delta, 0.6);
    }
    if (compiled) renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.zoom = Math.min(1, (camera.aspect / 1.3) ** 1.15);
    camera.updateProjectionMatrix();
    const scale = (height * renderer.getPixelRatio() * camera.zoom) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    flames.setScale(scale);
    embers?.setScale(scale);
    smoke.setScale(scale);
  }

  const resizeObserver = new ResizeObserver(() => {
    resize();
    step(0, false);
  });
  resizeObserver.observe(canvas.parentElement);
  resize();
  step(0, false);

  return {
    camera,
    play() {
      timer.update();
      renderer.setAnimationLoop((timestamp) => {
        timer.update(timestamp);
        step(Math.min(timer.getDelta(), 0.05), true);
      });
    },
    pause() {
      renderer.setAnimationLoop(null);
    },
    compile() {
      return renderer.compileAsync(scene, camera).then(() => {
        compiled = true;
      });
    },
    still() {
      step(0, false);
    },
    setWake(value) {
      wakeLevel = clamp01(value);
    },
    lookAt(x, y) {
      look.tx = x;
      look.ty = y;
    },
    frame(position, target) {
      camera.position.set(...position);
      camera.lookAt(...target);
    },
    destroy() {
      resizeObserver.disconnect();
      renderer.setAnimationLoop(null);
      flames.dispose();
      embers?.dispose();
      smoke.dispose();
      disposables.forEach((item) => item.dispose());
      timer.dispose();
      renderer.dispose();
    },
  };
}
