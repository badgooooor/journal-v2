import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import {
  DITHER_LEVELS,
  DITHER_PIXEL_SCALE,
  ditherFragmentShader,
} from "../shared/dither-shader.mjs";

const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const WIDTH = 1200;
const HEIGHT = 630;
const BORDER = 3;
const PADDING_X = 72;
const PADDING_Y = 64;
const RADIUS = 32;
const TITLE_LIMIT = WIDTH * 0.8;
const TITLE_WIDTH = TITLE_LIMIT - BORDER - PADDING_X;
const DOMAIN_SIZE = 22;
const DOMAIN = "yuttakhanb.dev";
const DITHER_TIME = 1.7;
const MAX_TITLE_SIZE = 80;
const MIN_TITLE_SIZE = 32;
const PAGE = "#f9fafb";
const BORDER_COLOR = "#9ca3af";
const TITLE_COLOR = "#111827";
const DOMAIN_COLOR = "#4b5563";

const fullscreenVertexShader = `
attribute vec2 a_position;
varying vec2 vUv;
void main() {
  vUv = vec2(a_position.x * 0.5 + 0.5, 0.5 - a_position.y * 0.5);
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

function loadGl() {
  const pkgRoot = dirname(require.resolve("@kmamal/gl"));
  const binary = join(pkgRoot, "dist/webgl.node");
  if (!existsSync(binary)) {
    const install = spawnSync(process.execPath, ["scripts/install.mjs"], {
      cwd: pkgRoot,
      stdio: "inherit",
    });
    if (install.status !== 0) {
      throw new Error("Failed to install the headless WebGL build");
    }
  }
  return require("@kmamal/gl");
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(String(gl.getShaderInfoLog(shader)));
  }
  return shader;
}

function renderDither(width, height) {
  const createContext = loadGl();
  const gl = createContext(width, height);
  const program = gl.createProgram();
  gl.attachShader(
    program,
    compile(gl, gl.VERTEX_SHADER, fullscreenVertexShader)
  );
  gl.attachShader(
    program,
    compile(gl, gl.FRAGMENT_SHADER, ditherFragmentShader)
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(String(gl.getProgramInfoLog(program)));
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const location = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {
    u_time: DITHER_TIME,
    u_pixelSize: DITHER_PIXEL_SCALE,
    u_levels: DITHER_LEVELS,
  };
  for (const [name, value] of Object.entries(uniforms)) {
    const uniform = gl.getUniformLocation(program, name);
    if (uniform) gl.uniform1f(uniform, value);
  }
  const resolution = gl.getUniformLocation(program, "u_resolution");
  if (resolution) gl.uniform2f(resolution, width, height);

  gl.viewport(0, 0, width, height);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA
  );
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  const pixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const flipped = Buffer.alloc(pixels.length);
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    flipped.set(
      pixels.subarray((height - 1 - y) * row, (height - y) * row),
      y * row
    );
  }
  const png = new PNG({ width, height });
  png.data = flipped;
  return PNG.sync.write(png);
}

function fontFile(name) {
  return readFileSync(require.resolve(`@fontsource/inter/files/${name}`));
}

const fonts = [
  {
    name: "Inter",
    data: fontFile("inter-latin-400-normal.woff"),
    weight: 400,
    style: "normal",
  },
  {
    name: "Inter",
    data: fontFile("inter-latin-ext-400-normal.woff"),
    weight: 400,
    style: "normal",
  },
  {
    name: "Inter",
    data: fontFile("inter-latin-600-normal.woff"),
    weight: 600,
    style: "normal",
  },
  {
    name: "Inter",
    data: fontFile("inter-latin-ext-600-normal.woff"),
    weight: 600,
    style: "normal",
  },
];

function card(title, fontSize, background) {
  const contentWidth = WIDTH - BORDER * 2 - PADDING_X * 2;
  return {
    type: "div",
    props: {
      style: {
        display: "flex",
        width: `${WIDTH}px`,
        height: `${HEIGHT}px`,
        backgroundColor: PAGE,
      },
      children: {
        type: "div",
        props: {
          style: {
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: `${WIDTH}px`,
            height: `${HEIGHT}px`,
            backgroundImage: `url(${background})`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${WIDTH}px ${HEIGHT}px`,
            borderRadius: `${RADIUS}px`,
            border: `${BORDER}px solid ${BORDER_COLOR}`,
            boxSizing: "border-box",
            padding: `${PADDING_Y}px ${PADDING_X}px`,
          },
          children: [
            {
              type: "div",
              props: {
                style: {
                  display: "flex",
                  width: `${TITLE_WIDTH}px`,
                  maxWidth: `${TITLE_WIDTH}px`,
                  fontFamily: "Inter",
                  fontSize: `${fontSize}px`,
                  fontWeight: 600,
                  lineHeight: 1.15,
                  letterSpacing: "-0.025em",
                  color: TITLE_COLOR,
                },
                children: title,
              },
            },
            {
              type: "div",
              props: {
                style: {
                  display: "flex",
                  justifyContent: "flex-end",
                  width: `${contentWidth}px`,
                  fontFamily: "Inter",
                  fontSize: `${DOMAIN_SIZE}px`,
                  fontWeight: 400,
                  lineHeight: 1,
                  color: DOMAIN_COLOR,
                },
                children: DOMAIN,
              },
            },
          ],
        },
      },
    },
  };
}

function overlaps(a, b) {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

function layoutNodes(nodes, fontSize) {
  const title = nodes.find(
    (node) => node.props?.style?.fontSize === `${fontSize}px`
  );
  const domain = nodes.find(
    (node) => node.props?.style?.fontSize === `${DOMAIN_SIZE}px`
  );
  return { title, domain };
}

async function renderCard(title, background) {
  const room = HEIGHT - BORDER * 2 - PADDING_Y * 2 - DOMAIN_SIZE - 48;
  let chosen = null;
  for (
    let fontSize = MAX_TITLE_SIZE;
    fontSize >= MIN_TITLE_SIZE;
    fontSize -= 2
  ) {
    const nodes = [];
    const svg = await satori(card(title, fontSize, background), {
      width: WIDTH,
      height: HEIGHT,
      fonts,
      onNodeDetected(node) {
        nodes.push(node);
      },
    });
    const { title: titleNode, domain } = layoutNodes(nodes, fontSize);
    if (!titleNode || !domain) {
      throw new Error("Open Graph layout is missing the title or domain");
    }
    const titleRight = titleNode.left + titleNode.width;
    if (titleRight > TITLE_LIMIT + 1) {
      throw new Error(
        `Title extends to ${Math.round(titleRight)}px, past 80% of ${WIDTH}px`
      );
    }
    const textPastLimit = nodes.some((node) => {
      if (!node.textContent || node.textContent === DOMAIN) return false;
      return node.left + node.width > TITLE_LIMIT + 1;
    });
    if (textPastLimit) {
      throw new Error("Title text crosses the 80% width guide");
    }
    if (titleNode.height <= room && !overlaps(titleNode, domain)) {
      chosen = svg;
      break;
    }
  }
  if (!chosen) {
    throw new Error(`Title does not fit on the card: ${title}`);
  }
  const png = new Resvg(chosen, {
    fitTo: { mode: "width", value: WIDTH },
  })
    .render()
    .asPng();
  return Buffer.from(png);
}

function titleOf(markdown) {
  const frontmatter = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const block = frontmatter?.[1] ?? "";
  const line = block.split(/\r?\n/).find((entry) => entry.startsWith("title:"));
  if (!line) return "";
  let value = line.slice("title:".length).trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value.replace(/\\"/g, '"');
}

function signature() {
  return createHash("sha256")
    .update(ditherFragmentShader)
    .update(fullscreenVertexShader)
    .update(
      JSON.stringify({
        WIDTH,
        HEIGHT,
        BORDER,
        PADDING_X,
        PADDING_Y,
        RADIUS,
        TITLE_LIMIT,
        DOMAIN_SIZE,
        DITHER_TIME,
        DITHER_PIXEL_SCALE,
        DITHER_LEVELS,
        MAX_TITLE_SIZE,
        PAGE,
        BORDER_COLOR,
        TITLE_COLOR,
        DOMAIN_COLOR,
        DOMAIN,
      })
    )
    .digest("hex");
}

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function articles() {
  const found = [];
  for (const locale of ["en", "th"]) {
    const dir = join(root, "content", locale, "articles");
    let files = [];
    try {
      files = await readdir(dir);
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.endsWith(".md")) continue;
      const slug = file.slice(0, -3);
      if (!/^[A-Za-z0-9-]+$/.test(slug)) continue;
      const raw = await readFile(join(dir, file), "utf8");
      const title = titleOf(raw) || slug;
      found.push({ locale, slug, title });
    }
  }
  return found;
}

const backgroundUrl = (png) =>
  `data:image/png;base64,${png.toString("base64")}`;

async function main() {
  const singleTitle = arg("--title");
  const singleOut = arg("--out");
  if (singleTitle) {
    if (!singleOut) throw new Error("--out is required with --title");
    const dither = backgroundUrl(renderDither(WIDTH, HEIGHT));
    await mkdir(dirname(singleOut), { recursive: true });
    await writeFile(singleOut, await renderCard(singleTitle, dither));
    return;
  }

  const version = signature();
  const manifestPath = join(root, ".data/og-manifest.json");
  let manifest = { version: "", entries: {} };
  if (existsSync(manifestPath)) {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  }
  if (manifest.version !== version) manifest = { version, entries: {} };

  const outDir = join(root, "public/og");
  const posts = await articles();
  const stale = posts.filter((post) => {
    const dest = join(outDir, post.locale, `${post.slug}.png`);
    return (
      manifest.entries[`${post.locale}/${post.slug}`] !== post.title ||
      !existsSync(dest)
    );
  });
  if (stale.length === 0) return;

  const dither = backgroundUrl(renderDither(WIDTH, HEIGHT));
  for (const post of stale) {
    const dest = join(outDir, post.locale, `${post.slug}.png`);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, await renderCard(post.title, dither));
    manifest.entries[`${post.locale}/${post.slug}`] = post.title;
  }

  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify(manifest));
}

await main();
