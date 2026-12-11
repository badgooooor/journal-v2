<template>
  <TresMesh>
    <TresPlaneGeometry :args="[2, 2]" />
    <TresShaderMaterial
      ref="materialRef"
      :vertex-shader="ditherVertexShader"
      :fragment-shader="ditherFragmentShader"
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
import {
  DITHER_LEVELS,
  DITHER_PIXEL_SCALE,
  ditherFragmentShader,
  ditherVertexShader,
} from "../../shared/dither-shader.mjs";

const materialRef = ref();

const uniforms = {
  u_time: { value: 0.0 },
  u_resolution: { value: new Vector2(window.innerWidth, window.innerHeight) },
  u_pixelSize: { value: DITHER_PIXEL_SCALE * window.devicePixelRatio },
  u_levels: { value: DITHER_LEVELS },
};

const { onBeforeRender } = useLoop();
onBeforeRender(({ elapsed }) => {
  if (materialRef.value) {
    materialRef.value.uniforms.u_time.value = elapsed;
  }
});
</script>
