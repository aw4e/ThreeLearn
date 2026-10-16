import { Vector2 } from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { glsl } from './shared'

const SWING = 0.95
const KNEE = 1.3
const LIFT = 0.22
const OUTLINE = 0.035

const GREY_TINT =
  'diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * 0.85 + vec3(0.04);'

export const lamp = { value: new Vector2() }

export function shadowPatch(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uLamp = lamp
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', glsl('#include <common>', 'uniform vec2 uLamp;'))
    .replace(
      '#include <project_vertex>',
      glsl(
        'vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);',
        'vec2 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;',
        'vec2 away = base - uLamp;',
        'float gap = length(away);',
        'vec2 lean = away / max(gap, 0.001) * (0.35 + min(gap, 14.0) * 0.05);',
        'lean = mix(vec2(0.6, -0.5), lean, smoothstep(0.5, 3.0, gap) * (1.0 - smoothstep(18.0, 34.0, gap) * 0.7));',
        'wp.xz += wp.y * lean;',
        'wp.y = 0.03;',
        'vec4 mvPosition = viewMatrix * wp;',
        'gl_Position = projectionMatrix * mvPosition;',
      ),
    )
}

export const modelPatch =
  (outline: boolean, grey = false) =>
  (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        glsl(
          '#include <common>',
          'attribute vec4 aSwing;',
          'vec3 turnX(vec3 p, float pivot, float depth, float a) {',
          '  float up = p.y - pivot;',
          '  float along = p.z - depth;',
          '  return vec3(p.x, pivot + up * cos(a) - along * sin(a), depth + up * sin(a) + along * cos(a));',
          '}',
          'attribute float aGlow;',
          'attribute vec3 aGait;',
          outline ? '' : 'varying float vGlow;',
        ),
      )
      .replace(
        '#include <begin_vertex>',
        glsl(
          'vec3 transformed = vec3(position);',
          'bool carried = abs(aSwing.x) <= 0.1 && aSwing.x != 0.0;',
          'float arm = carried ? sign(aSwing.x) : aSwing.x;',
          `float swung = arm * sin(aGait.x) * aGait.y * ${SWING.toFixed(2)};`,
          'if (aSwing.y >= 0.8 && aGait.z >= 0.0) {',
          '  float mode = floor(aGait.z);',
          '  float t = aGait.z - mode;',
          '  if (mode < 0.5) swung = -2.5 * smoothstep(0.0, 0.45, t) + 2.2 * smoothstep(0.45, 0.6, t) + 0.3 * smoothstep(0.6, 1.0, t);',
          '  else if (mode < 1.5) swung = -1.1 * smoothstep(0.0, 0.3, t) * (1.0 - smoothstep(0.6, 1.0, t));',
          '  else swung = -2.7 * sin(3.14159 * t);',
          '}',
          'if (aSwing.x != 0.0) {',
          '  if (aSwing.z > 0.0) {',
          `    float flex = max(0.0, -aSwing.x * cos(aGait.x)) * aGait.y * ${KNEE.toFixed(2)};`,
          '    transformed = turnX(transformed, aSwing.z, aSwing.w, flex);',
          '  }',
          '  if (carried) {',
          '    vec3 hand = vec3(0.0, aSwing.y - 0.45, aSwing.w);',
          '    if (abs(aSwing.x) > 0.06) {',
          '      float aimed = aGait.z >= 0.0 ? clamp(-swung * 0.9, 0.0, 1.1) : 0.0;',
          '      transformed = turnX(transformed, hand.y, hand.z, aimed);',
          '      transformed += turnX(hand, aSwing.y, aSwing.w, swung) - hand;',
          '    } else {',
          '    float raised = aGait.z >= 0.0 ? sin(3.14159 * (aGait.z - floor(aGait.z))) : 0.0;',
          '    transformed = turnX(transformed, hand.y, hand.z, 1.25 * (1.0 - raised));',
          '    transformed += turnX(hand, aSwing.y, aSwing.w, swung) - hand;',
          '    }',
          '  } else {',
          '    transformed = turnX(transformed, aSwing.y, aSwing.w, swung);',
          '  }',
          `  if (aSwing.y < 0.5) transformed.y += max(0.0, -aSwing.x * cos(aGait.x)) * aGait.y * ${LIFT.toFixed(2)};`,
          '}',
          outline ? `transformed += normalize(normal) * ${OUTLINE.toFixed(3)};` : 'vGlow = aGlow;',
        ),
      )
    if (!outline) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', glsl('#include <common>', 'varying float vGlow;'))
        .replace(
          '#include <color_fragment>',
          grey ? glsl('#include <color_fragment>', GREY_TINT) : '#include <color_fragment>',
        )
        .replace(
          'vec3 totalEmissiveRadiance = emissive;',
          'vec3 totalEmissiveRadiance = emissive + vColor.rgb * vGlow;',
        )
    }
  }
