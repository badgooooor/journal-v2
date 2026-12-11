import { createRequire } from "node:module";
import { DITHER_LEVELS, DITHER_PIXEL_SCALE } from "./dither-shader.mjs";

const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");

const WHITE = 1;

function fract(value) {
  return value - Math.floor(value);
}

function colormapRed(x) {
  if (x < 0) return 54 / 255;
  if (x < 20049 / 82979) return (829.79 * x + 54.51) / 255;
  return 1;
}

function colormapGreen(x) {
  if (x < 20049 / 82979) return 0;
  if (x < 327013 / 810990) {
    return (
      ((8546482679670 / 10875673217) * x - 2064961390770 / 10875673217) / 255
    );
  }
  if (x <= 1) return ((103806720 / 483977) * x + 19607415 / 483977) / 255;
  return 1;
}

function colormapBlue(x) {
  if (x < 0) return 54 / 255;
  if (x < 7249 / 82979) return (829.79 * x + 54.51) / 255;
  if (x < 20049 / 82979) return 127 / 255;
  if (x < 327013 / 810990) {
    return (
      (792.02249341361393720147485376583 * x -
        64.364790735602331034989206222672) /
      255
    );
  }
  return 1;
}

function rand(x, y) {
  return fract(Math.sin(x * 12.9898 + y * 4.1414) * 43758.5453);
}

function noise(px, py) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let ux = px - ix;
  let uy = py - iy;
  ux = ux * ux * (3 - 2 * ux);
  uy = uy * uy * (3 - 2 * uy);
  const x0y0 = rand(ix, iy);
  const x1y0 = rand(ix + 1, iy);
  const x0y1 = rand(ix, iy + 1);
  const x1y1 = rand(ix + 1, iy + 1);
  const res =
    x0y0 +
    (x1y0 - x0y0) * ux +
    (x0y1 + (x1y1 - x0y1) * ux - (x0y0 + (x1y0 - x0y0) * ux)) * uy;
  return res * res;
}

function fbm(px, py, time, sinTime) {
  let x = px;
  let y = py;
  let f = 0.8 * noise(x + time, y + time);
  let nx = (0.8 * x - 0.6 * y) * 2.02;
  let ny = (0.6 * x + 0.8 * y) * 2.02;
  x = nx;
  y = ny;
  f += 0.05125 * noise(x, y);
  nx = (0.8 * x - 0.6 * y) * 2.01;
  ny = (0.6 * x + 0.8 * y) * 2.01;
  x = nx;
  y = ny;
  f += 0.25 * noise(x, y);
  nx = (0.8 * x - 0.6 * y) * 2.03;
  ny = (0.6 * x + 0.8 * y) * 2.03;
  x = nx;
  y = ny;
  f += 0.125 * noise(x, y);
  nx = (0.8 * x - 0.6 * y) * 2.01;
  ny = (0.6 * x + 0.8 * y) * 2.01;
  x = nx;
  y = ny;
  f += 0.0625 * noise(x, y);
  nx = (0.8 * x - 0.6 * y) * 2.04;
  ny = (0.6 * x + 0.8 * y) * 2.04;
  x = nx;
  y = ny;
  f += 0.015625 * noise(x + sinTime, y + sinTime);
  return f / 0.96875;
}

function pattern(px, py, time, sinTime) {
  const first = fbm(px, py, time, sinTime);
  const second = fbm(px + first, py + first, time, sinTime);
  return fbm(px + second, py + second, time, sinTime);
}

function bayer2(ax, ay) {
  const x = Math.floor(ax) % 2;
  const y = Math.floor(ay) % 2;
  return fract(x * 0.5 + y * y * 0.75);
}

function bayer4(ax, ay) {
  return bayer2(ax * 0.5, ay * 0.5) * 0.25 + bayer2(ax, ay);
}

function bayer8(ax, ay) {
  return bayer4(ax * 0.5, ay * 0.5) * 0.25 + bayer2(ax, ay);
}

function channel(value) {
  const mixed = value * 0.3 + WHITE * 0.7;
  const byte = Math.round(mixed * 255);
  if (byte < 0) return 0;
  if (byte > 255) return 255;
  return byte;
}

export function renderDitherPng(width, height, time) {
  const png = new PNG({ width, height, colorType: 6 });
  const data = png.data;
  const sinTime = Math.sin(time);
  const levels = DITHER_LEVELS;
  const pixelSize = DITHER_PIXEL_SCALE;

  for (let y = 0; y < height; y++) {
    const glY = height - y - 0.5;
    const v = (glY / height) * 3;
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      const glX = x + 0.5;
      const shade = pattern((glX / width) * 3, v, time, sinTime);
      const threshold =
        bayer8(Math.floor(glX / pixelSize), Math.floor(glY / pixelSize)) - 0.5;
      const dithered = Math.floor(shade * levels + threshold + 0.5) / levels;
      const index = row + x * 4;
      data[index] = channel(colormapRed(dithered));
      data[index + 1] = channel(colormapGreen(dithered));
      data[index + 2] = channel(colormapBlue(dithered));
      data[index + 3] = 255;
    }
  }

  return PNG.sync.write(png);
}
