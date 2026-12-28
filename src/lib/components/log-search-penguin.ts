import {
  defineColor,
  defineExpression,
  defineMaterial,
  defineShape,
} from "@meowsora/bloub-svelte";

const FACE_Y = 0.16;

export function penguinRadius(angle: number): number {
  const s = Math.sin(angle);
  const c2 = Math.cos(angle) ** 2;
  const upperPinch = Math.exp(-((s + 0.42) ** 2) / 0.14) * c2 * 0.06;
  const lowerBelly = Math.exp(-((s - 0.35) ** 2) / 0.28) * c2 * 0.12;
  const flatBottom = Math.max(0, s - 0.6) ** 2 * 0.65;
  return 0.95 - upperPinch + lowerBelly - flatBottom;
}

export const penguinShape = defineShape({
  faceY: FACE_Y,
  name: "penguin",
  radius: penguinRadius,
  shiftY: 0.36,
  travel: [0.34, 0.22],
  zoom: 0.88,
});

export const penguinColor = defineColor({
  body: "#2b2e35",
  dark: { body: "#2b2e35", eyes: "#181a1f" },
  eyes: "#181a1f",
  name: "penguin",
});

export const penguinNatural = defineExpression({
  blink: (eye) => ({
    ...eye,
    height: 0.075,
    tilt: eye.tilt * 0.3,
    width: 0.24,
  }),
  both: { height: 0.24, tilt: 16, width: 0.088 },
  from: "natural",
  gap: 0.56,
  gaze: { pitch: 0, roll: 0, yaw: 0 },
  name: "penguin-natural",
});

export const penguinConcern = defineExpression({
  both: { height: 0.105, width: 0.34 },
  from: "concern",
  gap: 0.58,
  name: "penguin-concern",
});

const VERTEX_SHADER = `#version 300 es
uniform vec4 uModel;
uniform vec4 uView;
uniform vec4 uBounds;
out vec2 vPos;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vPos = uBounds.xy + corner * uBounds.zw;
  vec2 world = mat2(uModel.xy, uModel.zw) * vPos + uView.xy;
  gl_Position = vec4(world * uView.zw, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vPos;
uniform int uPass;
uniform vec2 uGaze;
out vec4 outColor;

const vec3 PATCH_COLOR = vec3(0.969, 0.957, 0.925);
const vec3 CHEEK_COLOR = vec3(0.949, 0.604, 0.659);
const vec3 DOME_COLOR = vec3(0.231, 0.455, 0.769);
const vec3 DOME_RIB_COLOR = vec3(0.165, 0.345, 0.612);
const vec3 BRIM_COLOR = vec3(0.427, 0.659, 0.922);
const vec3 BRIM_RIB_COLOR = vec3(0.318, 0.549, 0.831);

float coverage(float d) {
  float w = 0.69 * max(length(vec2(dFdx(d), dFdy(d))), 1e-6);
  return 1.0 - smoothstep(-w, w, d);
}

float sdEllipse(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}

float sdRoundedBox(vec2 q, vec2 halfSize, float r) {
  vec2 d = abs(q) - halfSize + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 over(vec4 dst, vec3 rgb, float alpha) {
  return vec4(rgb * alpha, alpha) + dst * (1.0 - alpha);
}

void main() {
  vec4 acc = vec4(0.0);

  if (uPass == 0) {
    vec2 qp = vPos - uGaze * vec2(0.75, 0.70);
    float dLobes = length(vec2(abs(qp.x) - 0.35, qp.y - 0.12)) - 0.41;
    float dLower = sdEllipse(qp - vec2(0.0, 0.34), vec2(0.80, 0.40));
    float patchAlpha = coverage(smin(dLobes, dLower, 0.05));
    acc = over(acc, PATCH_COLOR, patchAlpha);

    vec2 qc = vPos - uGaze * vec2(0.92, 0.90);
    float dCheek = sdEllipse(vec2(abs(qc.x) - 0.50, qc.y - 0.40), vec2(0.155, 0.095));
    acc = over(acc, CHEEK_COLOR, coverage(dCheek));
  } else {
    float dPom = length(vPos - vec2(0.0, -1.40)) - 0.18;
    acc = over(acc, DOME_COLOR, coverage(dPom));

    float dDome = max(sdEllipse(vPos - vec2(0.0, -0.54), vec2(0.79, 0.74)), vPos.y + 0.48);
    float fan = vPos.x / max(vPos.y + 1.55, 0.15);
    float domeWave = abs(sin(fan * 7.5));
    float domeW = max(fwidth(domeWave), 1e-4);
    float domeRib = 1.0 - smoothstep(0.16 - domeW, 0.16 + domeW, domeWave);
    acc = over(acc, mix(DOME_COLOR, DOME_RIB_COLOR, domeRib), coverage(dDome));

    float brimY = vPos.y - (-0.55 + 0.085 * vPos.x * vPos.x);
    float dBrim = sdRoundedBox(vec2(vPos.x, brimY), vec2(0.85, 0.145), 0.11);
    float brimWave = abs(sin(vPos.x * 11.0));
    float brimW = max(fwidth(brimWave), 1e-4);
    float brimRib = 1.0 - smoothstep(0.16 - brimW, 0.16 + brimW, brimWave);
    acc = over(acc, mix(BRIM_COLOR, BRIM_RIB_COLOR, brimRib), coverage(dBrim));
  }

  outColor = acc;
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("Unable to allocate penguin shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) ?? "Penguin shader compile failed";
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  if (!program) {
    throw new Error("Unable to allocate penguin shader program");
  }
  let vertex: WebGLShader | undefined;
  let fragment: WebGLShader | undefined;
  try {
    vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(
        gl.getProgramInfoLog(program) ?? "Penguin shader link failed",
      );
    }
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    if (vertex) {
      gl.deleteShader(vertex);
    }
    if (fragment) {
      gl.deleteShader(fragment);
    }
  }
}

export const penguinMaterial = defineMaterial({
  create({ gl, onDispose }) {
    const vao = gl.createVertexArray();
    if (!vao) {
      throw new Error("Unable to allocate penguin vertex array");
    }
    onDispose(() => {
      gl.deleteVertexArray(vao);
    });

    const program = linkProgram(gl);
    onDispose(() => {
      gl.deleteProgram(program);
    });

    const uModel = gl.getUniformLocation(program, "uModel");
    const uView = gl.getUniformLocation(program, "uView");
    const uBounds = gl.getUniformLocation(program, "uBounds");
    const uPass = gl.getUniformLocation(program, "uPass");
    const uGaze = gl.getUniformLocation(program, "uGaze");

    return {
      drawBody({ colors, frame, paint, pixel }) {
        const { eyes, transform } = frame;
        const cos = Math.cos(transform.roll);
        const sin = Math.sin(transform.roll);
        const gazeX = eyes.length >= 2 ? (eyes[0].x + eyes[1].x) * 0.5 : 0;
        const gazeY =
          eyes.length >= 2 ? (eyes[0].y + eyes[1].y) * 0.5 - FACE_Y : 0;

        paint.body(colors.body);

        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform4f(
          uModel,
          cos * transform.scaleX,
          sin * transform.scaleX,
          -sin * transform.scaleY,
          cos * transform.scaleY,
        );
        gl.uniform4f(
          uView,
          transform.x,
          transform.y,
          2 / (pixel * gl.drawingBufferWidth),
          -2 / (pixel * gl.drawingBufferHeight),
        );
        gl.uniform2f(uGaze, gazeX, gazeY);

        gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1i(uPass, 0);
        gl.uniform4f(uBounds, 0, 0.15, 1.15, 1.1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        paint.eyes(colors.eyes);

        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform1i(uPass, 1);
        gl.uniform4f(uBounds, 0, -0.96, 1.05, 0.72);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindVertexArray(null);
      },
    };
  },
  name: "penguin",
});
