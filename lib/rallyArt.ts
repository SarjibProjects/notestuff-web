import type { Race } from "./rally";
export function paint(c: CanvasRenderingContext2D, r: Race) {
  const forest = r.level % 2 === 1,
    sunset = r.level === 2,
    d = r.distance;
  const horizon = 118 + 13 * Math.cos(d / 45);
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function shape(color: string, ...pts: number[]) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fill();
  }
  function oval(color: string, x: number, y: number, w: number, h = w) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, ["#369cda", "#1f929b", "#935484", "#273756"][r.level]);
  sky.addColorStop(1, sunset ? "#ffbd78" : forest ? "#c5efbe" : "#ffe3aa");
  c.fillStyle = sky;
  c.fillRect(0, 0, 400, 480);
  oval("#ffefa6", 289, 65, 32);
  oval("#fffbd7", 289, 65, 25);
  for (let j = 0; j < 2; j++) {
    const base = j
      ? forest
        ? "#317767"
        : "#407783"
      : sunset
        ? "#b56969"
        : "#729da3";
    for (let i = -1; i < 6; i++) {
      const x = i * 105 + 30 * Math.sin(d / 90 + j * 3),
        y = horizon - (j ? 38 : 75) + 18 * Math.sin(i * 37 + j * 6);
      shape(base, x - 95, horizon + 1, x, y, x + 110, horizon + 1);
      shape("#20365733", x, y, x + 110, horizon + 1, x + 18, horizon + 1);
      if (!forest && !j)
        shape(
          "#fff6dc",
          x - 24,
          y + 21,
          x,
          y,
          x + 30,
          y + 23,
          x + 6,
          y + 15,
          x - 1,
          y + 21,
          x - 8,
          y + 15,
        );
    }
  }
  const curve = 72 * Math.sin(d / 85 + r.level);
  function point(z: number) {
    const t = 20 / (20 + z);
    return {
      y: horizon + (395 - horizon) * t,
      x: 200 + curve * (1 - t) ** 2,
      w: 162 * t,
      t,
    };
  }
  function band(z: number, span: number, a: number, b: number, col: string) {
    const far = point(z + span),
      near = point(z);
    shape(
      col,
      far.x + a * far.w,
      far.y,
      far.x + b * far.w,
      far.y,
      near.x + b * near.w,
      near.y + 1,
      near.x + a * near.w,
      near.y + 1,
    );
  }
  rect(forest ? "#266148" : "#91b850", 0, horizon, 400, 480 - horizon);
  for (let z = 200 - (d % 4); z >= -10; z -= 4) {
    const p = point(z),
      q = point(z + 4),
      alt = Math.round((d + z) / 4) % 2 === 0;
    rect(
      forest ? (alt ? "#298259" : "#247950") : alt ? "#a6c953" : "#98be50",
      0,
      q.y,
      400,
      p.y - q.y + 1,
    );
    band(z, 4, -1.12, 1.12, alt ? "#fff7e0" : "#e75c39");
    band(z, 4, -1, 1, alt ? "#485369" : "#465166");
    if (alt)
      for (const k of [-1 / 3, 1 / 3])
        band(z, 3, k - 0.012, k + 0.012, "#fff4ca");
  }
  for (let z = 200 - (d % 10); z >= -6; z -= 10) {
    const p = point(z);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(p.x + side * p.w * 1.48, p.y);
      c.scale(p.t, p.t);
      const h = 125 + 40 * Math.cos((z + d) * 0.1 + side);
      rect("#573e36", -8, -h, 16, h);
      if (forest) {
        for (let i = -2; i <= 2; i++) {
          c.save();
          c.translate(0, -h);
          c.rotate(i * 0.78);
          shape(
            i % 2 ? "#0a5341" : "#16714d",
            0,
            2,
            -23,
            -33,
            -15,
            -68,
            3,
            -90,
            18,
            -44,
          );
          shape("#77b543", 0, 0, 3, -90, 18, -44);
          c.restore();
        }
        oval("#13513b", 0, -6, 39, 21);
      } else
        for (let i = 0; i < 3; i++) {
          const w = 53 - 8 * i,
            y = -20 - (i * h) / 4;
          shape(i % 2 ? "#19705e" : "#18554e", -w, y, 0, y - h * 0.6, w, y);
          shape("#34855b", 0, y, 0, y - h * 0.6, w, y);
        }
      c.restore();
    }
  }
  if (r.length - d < 190)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 12; i++)
        band(
          r.length - d + j * 1.6,
          1.6,
          i / 6 - 1,
          (i + 1) / 6 - 1,
          (i + j) % 2 ? "#fff" : "#162137",
        );
  for (let i = r.items.length - 1; i >= 0; i--) {
    const item = r.items[i],
      z = item.at - d;
    if (z < -4 || z > 150 || item.hit) continue;
    const p = point(z);
    c.save();
    c.translate(p.x + (p.w * item.lane * 2) / 3, p.y);
    c.scale(p.t, p.t);
    oval("#121b3144", 0, 0, 24, 6);
    if (item.rock) {
      rect("#273141", -25, -32, 7, 32);
      rect("#273141", 18, -32, 7, 32);
      rect("#fff6dc", -33, -37, 66, 24);
      for (let k = -33; k < 25; k += 22)
        shape("#ef512d", k, -13, k + 11, -37, k + 21, -37, k + 10, -13);
    } else {
      oval("#b86a07", 0, -27, 18, 21);
      oval("#ffd226", 0, -30, 18, 20);
      oval("#ef9903", 0, -30, 13, 15);
      shape("#fff9a9", 0, -42, 8, -30, 0, -18, -8, -30);
    }
    c.restore();
  }
  c.save();
  c.translate(200 + 108 * r.x, 395);
  c.rotate((r.lane - r.x) * 0.1);
  const ink = "#192438",
    red = r.flash ? "#ffbb74" : "#ff492c";
  oval(r.glow ? "#ffcf3877" : "#11182c88", 0, 0, r.bike ? 26 : 53, 10);
  if (r.bike) {
    rect(ink, -10, -38, 20, 43);
    rect("#66778b", -3, -33, 6, 36);
    for (const s of [-1, 1]) {
      rect(ink, 18 * s - 6, -49, 12, 36);
      rect(ink, 28 * s - 6, -63, 12, 9);
    }
    shape(
      red,
      -34,
      -57,
      -17,
      -75,
      17,
      -75,
      34,
      -57,
      25,
      -50,
      15,
      -58,
      12,
      -31,
      -12,
      -31,
      -15,
      -58,
      -25,
      -50,
    );
    rect("#fff3c1", -6, -67, 12, 29);
    oval(ink, 0, -84, 19);
    oval("#ffd343", 0, -86, 17);
    rect("#fff8db", -4, -102, 8, 31);
    rect(ink, -16, -35, 32, 14);
    rect("#ff4141", -11, -33, 22, 7);
  } else {
    rect(ink, -45, -32, 18, 36);
    rect(ink, 27, -32, 18, 36);
    shape(
      red,
      -49,
      -10,
      -49,
      -39,
      -36,
      -48,
      -26,
      -69,
      26,
      -69,
      36,
      -48,
      49,
      -39,
      49,
      -10,
    );
    shape(ink, -32, -45, -24, -64, 24, -64, 32, -45);
    shape("#41758c", -27, -48, -21, -61, 21, -61, 27, -48);
    rect("#fff2c2", -7, -44, 14, 28);
    rect("#fff2c2", -7, -69, 14, 5);
    rect(ink, -47, -33, 94, 13);
    rect(ink, -45, -15, 90, 9);
    for (const x of [-36, -24, 24, 36]) oval("#ff5e3e", x, -27, 5);
    rect("#ffe187", -12, -29, 24, 9);
  }
  c.restore();
  if (r.flash) rect("#ff4b2926", 0, 0, 400, 480);
}
