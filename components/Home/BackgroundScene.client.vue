<template>
  <TresMesh>
    <TresPlaneGeometry :args="[2, 2]" />
    <TresShaderMaterial
      ref="materialRef"
      :vertex-shader="vertexShader"
      :fragment-shader="fragmentShader"
      :uniforms="uniforms"
      transparent
      :side="DoubleSide"
    />
  </TresMesh>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useLoop } from "@tresjs/core";
import { DoubleSide, Vector2 } from "three";

const materialRef = ref();

const uniforms = {
  u_time: { value: 0.0 },
  u_resolution: { value: new Vector2(window.innerWidth, window.innerHeight) },
  u_pixelSize: { value: 2.0 * window.devicePixelRatio },
  u_levels: { value: 4.0 },
};

// Custom vertex shader
const vertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Shadertoy: https://www.shadertoy.com/view/tdG3Rd
const fragmentShader = `
  #ifdef GL_ES
    precision lowp float;
  #endif

  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_pixelSize;
  uniform float u_levels;

  varying vec2 vUv;

  float colormap_red(float x) {
    if (x < 0.0) {
      return 54.0 / 255.0;
    } else if (x < 20049.0 / 82979.0) {
      return (829.79 * x + 54.51) / 255.0;
    } else {
      return 1.0;
    }
  }

  float colormap_green(float x) {
    if (x < 20049.0 / 82979.0) {
      return 0.0;
    } else if (x < 327013.0 / 810990.0) {
      return (8546482679670.0 / 10875673217.0 * x - 2064961390770.0 / 10875673217.0) / 255.0;
    } else if (x <= 1.0) {
      return (103806720.0 / 483977.0 * x + 19607415.0 / 483977.0) / 255.0;
    } else {
      return 1.0;
    }
  }

  float colormap_blue(float x) {
    if (x < 0.0) {
      return 54.0 / 255.0;
    } else if (x < 7249.0 / 82979.0) {
      return (829.79 * x + 54.51) / 255.0;
    } else if (x < 20049.0 / 82979.0) {
      return 127.0 / 255.0;
    } else if (x < 327013.0 / 810990.0) {
      return (792.02249341361393720147485376583 * x - 64.364790735602331034989206222672) / 255.0;
    } else {
      return 1.0;
    }
  }

  vec4 colormap(float x) {
    return vec4(colormap_red(x), colormap_green(x), colormap_blue(x), 1.0);
  }

  float rand(vec2 n) {
    return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 ip = floor(p);
    vec2 u = fract(p);
    u = u * u * (3.0 - 2.0 * u);

    float res = mix(
      mix(rand(ip), rand(ip + vec2(1.0, 0.0)), u.x),
      mix(rand(ip + vec2(0.0, 1.0)), rand(ip + vec2(1.0, 1.0)), u.x),
      u.y
    );
    return res * res;
  }

  const mat2 mtx = mat2(0.80, 0.60, -0.60, 0.80);

  float fbm(vec2 p) {
    float f = 0.0;

    f += 0.800000 * noise(p + u_time);
    p = mtx * p * 2.02;
    f += 0.051250 * noise(p);
    p = mtx * p * 2.01;
    f += 0.250000 * noise(p);
    p = mtx * p * 2.03;
    f += 0.125000 * noise(p);
    p = mtx * p * 2.01;
    f += 0.062500 * noise(p);
    p = mtx * p * 2.04;
    f += 0.015625 * noise(p + sin(u_time));

    return f / 0.96875;
  }

  float pattern(in vec2 p) {
    return fbm(p + fbm(p + fbm(p)));
  }

  float bayer2(vec2 a) {
    a = mod(floor(a), 2.0);
    return fract(a.x * 0.5 + a.y * a.y * 0.75);
  }

  float bayer4(vec2 a) {
    return bayer2(0.5 * a) * 0.25 + bayer2(a);
  }

  float bayer8(vec2 a) {
    return bayer4(0.5 * a) * 0.25 + bayer2(a);
  }

  void main() {
    vec2 cell = floor(gl_FragCoord.xy / u_pixelSize);
    float shade = pattern(vUv * 3.0);
    float threshold = bayer8(cell) - 0.5;
    float dithered = floor(shade * u_levels + threshold + 0.5) / u_levels;
    gl_FragColor = vec4(colormap(dithered).rgb, 0.3);
  }
`;

const { onBeforeRender } = useLoop();
onBeforeRender(({ elapsed }) => {
  if (materialRef.value) {
    materialRef.value.uniforms.u_time.value = elapsed;
  }
});
</script>
