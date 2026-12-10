"use strict";

import { paintSkinCanvases } from "./dragonSkin.js";

const makeCanvas = (width, height) => {
  const canvas = new OffscreenCanvas(width, height);
  return [canvas, canvas.getContext("2d")];
};

// ImageBitmaps ignore texture.flipY, so the flip happens here.
const toBitmap = (canvas) =>
  createImageBitmap(canvas, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });

self.onmessage = async () => {
  try {
    const { colourCanvas, normalCanvas, glowCanvas } = paintSkinCanvases(makeCanvas);
    const [colour, normal, glow] = await Promise.all([colourCanvas, normalCanvas, glowCanvas].map(toBitmap));
    self.postMessage({ colour, normal, glow }, [colour, normal, glow]);
  } catch {
    self.postMessage(null);
  }
};
