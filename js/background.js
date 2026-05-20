/**
 * Fixed WebGL background — elevator shader by Matthias Hurrle (@atzedent)
 * Adapted for landing page: no editor UI, scroll-driven wheel, ambient mouse parallax.
 */
let dpr = Math.max(1, window.devicePixelRatio * 0.75);
let frm;
let renderer;
let mouseMove = [0, 0];

window.addEventListener('DOMContentLoaded', init);

function resize() {
  const { innerWidth: width, innerHeight: height } = window;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  if (renderer) {
    renderer.updateScale(dpr);
  }
}

function syncScrollWheel() {
  if (!renderer) return;
  const offset = window.scrollY * 1.25;
  renderer.updateWheel([0, offset]);
}

function onMouseMove(e) {
  const mx = (e.clientX / window.innerWidth - 0.5) * window.innerWidth * 0.35;
  const my = (e.clientY / window.innerHeight - 0.5) * window.innerHeight * 0.35;
  mouseMove = [mx, my];
}

function loop(now) {
  if (!renderer?.gl) return;
  renderer.updateMove(mouseMove);
  renderer.render(now);
  frm = requestAnimationFrame(loop);
}

function init() {
  const source = document.querySelector("script[type='x-shader/x-fragment']");
  if (!source || !canvas) return;

  renderer = new Renderer(canvas, dpr);
  if (!renderer.gl) {
    console.warn('WebGL2 unavailable; background shader disabled.');
    return;
  }
  renderer.scrollWheel = [0, 0];

  const compileError = renderer.test(source.textContent);
  if (compileError) {
    console.error(compileError);
    return;
  }

  renderer.updateShader(source.textContent);
  resize();

  syncScrollWheel();
  window.addEventListener('scroll', syncScrollWheel, { passive: true });
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('resize', resize);

  loop(0);
}

class Renderer {
  #vertexSrc =
    '#version 300 es\nprecision highp float;\nin vec4 position;\nvoid main(){gl_Position=position;}';
  #fragmtSrc =
    '#version 300 es\nprecision highp float;\nout vec4 O;\nuniform float time;\nuniform vec2 resolution;\nvoid main() {\n\tvec2 uv=gl_FragCoord.xy/resolution;\n\tO=vec4(uv,sin(time)*.5+.5,1);\n}';
  #vertices = [-1, 1, -1, -1, 1, 1, 1, -1];

  constructor(canvas, scale) {
    this.canvas = canvas;
    this.scale = scale;
    this.gl = canvas.getContext('webgl2');
    this.shaderSource = this.#fragmtSrc;
    this.mouseMove = [0, 0];
    this.scrollWheel = [0, 0];
    this.startRandom = Math.random();
  }

  updateShader(source) {
    this.reset();
    this.shaderSource = source;
    this.setup();
    this.init();
  }

  updateMove(deltas) {
    this.mouseMove = deltas;
  }

  updateWheel(wheel) {
    this.scrollWheel = wheel;
  }

  updateScale(scale) {
    this.scale = scale;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  compile(shader, source) {
    const gl = this.gl;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
    }
  }

  test(source) {
    const gl = this.gl;
    const shader = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    const log = ok ? null : gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    return log;
  }

  reset() {
    const { gl, program, vs, fs } = this;
    if (!program) return;
    if (vs) {
      gl.detachShader(program, vs);
      gl.deleteShader(vs);
    }
    if (fs) {
      gl.detachShader(program, fs);
      gl.deleteShader(fs);
    }
    gl.deleteProgram(program);
  }

  setup() {
    const gl = this.gl;
    this.vs = gl.createShader(gl.VERTEX_SHADER);
    this.fs = gl.createShader(gl.FRAGMENT_SHADER);
    this.compile(this.vs, this.#vertexSrc);
    this.compile(this.fs, this.shaderSource);
    this.program = gl.createProgram();
    gl.attachShader(this.program, this.vs);
    gl.attachShader(this.program, this.fs);
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(this.program));
    }
  }

  init() {
    const { gl, program } = this;
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.#vertices), gl.STATIC_DRAW);

    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    program.resolution = gl.getUniformLocation(program, 'resolution');
    program.time = gl.getUniformLocation(program, 'time');
    program.move = gl.getUniformLocation(program, 'move');
    program.wheel = gl.getUniformLocation(program, 'wheel');
    program.startRandom = gl.getUniformLocation(program, 'startRandom');
  }

  render(now = 0) {
    const { gl, program, buffer, canvas, mouseMove, scrollWheel, startRandom } = this;
    if (!program) return;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.uniform2f(program.resolution, canvas.width, canvas.height);
    gl.uniform1f(program.time, now * 1e-3);
    gl.uniform2f(program.move, ...mouseMove);
    gl.uniform2f(program.wheel, ...scrollWheel);
    gl.uniform1f(program.startRandom, startRandom);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
