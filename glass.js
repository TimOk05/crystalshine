// Textured quad technique adapted from WebGL Fundamentals (BSD-3-Clause).
const vertexSource = `
attribute vec2 a_position;
varying vec2 v_uv;

void main() {
  v_uv = a_position;
  gl_Position = vec4(a_position.x * 2.0 - 1.0, 1.0 - a_position.y * 2.0, 0.0, 1.0);
}
`;

const fragmentSource = `
precision mediump float;
uniform sampler2D u_photo;
uniform vec2 u_crop;
uniform float u_time;
varying vec2 v_uv;

vec3 photoAt(vec2 uv) {
  vec2 position = vec2(0.5, 0.54) + (uv - vec2(0.5, 0.54)) * u_crop;
  return texture2D(u_photo, position).rgb;
}

float grain(vec2 cell) {
  return fract(sin(dot(mod(cell, 47.0), vec2(17.37, 71.53))) * 437.7);
}

void main() {
  float frontier = v_uv.x + (v_uv.y - 0.5) * 0.55
                  + sin(v_uv.y * 10.0 + u_time * 3.0) * 0.017 - u_time;
  float fog = smoothstep(-0.034, 0.075, frontier);
  float edge = exp(-abs(frontier) * 61.0);
  float shimmer = exp(-abs(frontier + 0.042) * 25.0);
  vec2 ripple = vec2(sin(v_uv.y * 125.0), cos(v_uv.y * 63.0 + u_time * 11.0));
  vec2 uv = v_uv + ripple * edge * vec2(0.011, 0.006);
  vec3 colour = photoAt(uv);
  colour.r = photoAt(uv + vec2(0.008 * edge, 0.0)).r;
  colour.b = photoAt(uv - vec2(0.009 * edge, 0.0)).b;

  vec3 mist = (photoAt(uv + vec2(0.008, 0.0)) + photoAt(uv + vec2(-0.008, 0.0))
            + photoAt(uv + vec2(0.0, 0.012)) + photoAt(uv + vec2(0.0, -0.012))) * 0.25;
  float flecks = max(0.0, grain(floor(v_uv * vec2(191.0, 123.0))) - 0.87);
  mist = mix(mist, vec3(0.65, 0.81, 0.94), 0.35) + flecks * 0.49;
  colour = mix(colour, mist, fog);
  colour += vec3(0.46, 0.67, 0.79) * edge * 0.65;
  colour += vec3(0.40, 0.24, 0.07) * shimmer * (0.28 + 0.2 * sin(v_uv.y * 21.0));
  gl_FragColor = vec4(colour, 1.0);
}
`;

function compile(gl, program, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return false;
  }
  gl.attachShader(program, shader);
  gl.deleteShader(shader);
  return true;
}

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const program = gl.createProgram();
  if (!compile(gl, program, gl.VERTEX_SHADER, vertexSource) || !compile(gl, program, gl.FRAGMENT_SHADER, fragmentSource)) return null;
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const positions = new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, 'u_photo'), 0);
  const crop = gl.getUniformLocation(program, 'u_crop');
  const time = gl.getUniformLocation(program, 'u_time');

  return {
    setPhoto(photo) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
      const ratio = Math.min(window.devicePixelRatio || 1, 1.4);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      const aspect = (canvas.width / canvas.height) / (photo.naturalWidth / photo.naturalHeight);
      gl.uniform2f(crop, Math.min(1, aspect), Math.min(1, 1 / aspect));
    },
    draw(progress) {
      gl.uniform1f(time, progress);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}

export function enableGlassScene() {
  const windowFrame = document.querySelector('.hero-window');
  const photo = document.querySelector('.hero-photo');
  const canvas = document.querySelector('.glass-canvas');
  const replay = document.querySelector('.replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  let frame = 0;
  const duration = 1550;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    windowFrame.classList.remove('is-shining');
  }

  function play() {
    if (!renderer || reduced.matches || !photo.complete || !photo.naturalWidth) return;
    stop();
    renderer.setPhoto(photo);
    const start = performance.now();
    windowFrame.classList.add('is-shining');

    function advance(now) {
      const fraction = Math.max(0, (now - start) / duration);
      if (fraction >= 1) {
        stop();
        return;
      }
      const eased = fraction * fraction * (3 - 2 * fraction);
      renderer.draw(-0.35 + eased * 1.77);
      frame = requestAnimationFrame(advance);
    }

    renderer.draw(-0.35);
    frame = requestAnimationFrame(advance);
  }

  function updateMotion() {
    if (reduced.matches) {
      stop();
      replay.hidden = true;
      return;
    }
    renderer ??= createRenderer(canvas);
    replay.hidden = !renderer;
  }

  reduced.addEventListener('change', updateMotion);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
    renderer = null;
    replay.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', updateMotion);
  window.addEventListener('resize', stop);
  replay.addEventListener('click', play);

  photo.decode().then(() => {
    updateMotion();
    if (!replay.hidden && windowFrame.getBoundingClientRect().top < window.innerHeight) play();
  }).catch(() => {
    replay.hidden = true;
  });
}
