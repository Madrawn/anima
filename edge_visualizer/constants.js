export const zoomScaleExtent = [0.1, 10];
export const simplificationTolerance = 5;
export const minWeightScale = 1;
export const maxWeightScale = 400;
export const weightScalingExponent = 0.2;

export const INITIAL_VERTEX_SHADER = `
// VERTEX SHADER
precision mediump float;
attribute float a_direction;
attribute float a_weight;
attribute vec3 color;

// Varyings to pass to fragment shader
varying vec3 v_color;
varying float v_direction;

uniform float u_time;
//uniform mat4 modelViewMatrix;
//uniform mat4 projectionMatrix;

// A simple noise function (you can find more complex ones online)
float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

void main() {
  v_color = color;
  v_direction = a_direction;

  vec3 pos = position;

  // Jitter effect
  // Use a_weight to control amplitude. Higher weight = more jitter.
  // Use u_time to animate the jitter.
  float jitterAmount = a_weight * 0.005;
  float jitterX = (rand(fract(pos.xz) + u_time * 0.001) - 0.5) * jitterAmount;
  float jitterZ = (rand(fract(pos.yx) + u_time * 0.001) - 0.5) * jitterAmount;

  pos.x += jitterX;
  pos.z += jitterZ;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const INITIAL_FRAGMENT_SHADER = `
// FRAGMENT SHADER
precision mediump float;

varying vec3 v_color;
varying float v_direction; // Received from vertex shader

uniform float u_time;

void main() {
  // Create a wave that flows from 0.0 to 1.0
  float flow = sin(v_direction * 6.28 - u_time * 4.0); // 6.28 is ~2*PI
  flow = (flow + 1.0) * 0.5; // Remap from [-1, 1] to [0, 1]

  // Use the flow to modulate the brightness
  vec3 final_color = v_color * (0.3 + flow * 0.9 );

  gl_FragColor = vec4(final_color, 1.0);
}
`;