"use strict";

export function paintSkinCanvases(makeCanvas) {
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
