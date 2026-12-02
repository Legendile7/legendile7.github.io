const maxWaves = 12;
const waveDuration = 1.2;

const vertexSource = `
  attribute vec2 position;
  varying vec2 uv;
  void main() {
    uv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision mediump float;
  varying vec2 uv;
  uniform sampler2D river;
  uniform vec2 size;
  uniform vec4 ships[2]; // Bow UV, signed screen length, wash phase.
  uniform vec4 waves[${maxWaves}];

  void main() {
    vec2 displacement = vec2(0.0);
    vec2 tilt = vec2(0.0);
    float coverage = 0.0;
    vec2 pixel = uv * size;
    float chop = sin(pixel.y * 0.43 + sin(pixel.x * 0.031)) + 0.6 * sin(pixel.x * 0.083 + pixel.y * 0.19);

    for (int i = 0; i < ${maxWaves}; i++) {
      vec4 wave = waves[i];
      float age = wave.z;
      if (wave.w <= 0.0) continue;

      // The same wave looks flatter toward the far bank.
      float depth = mix(0.13, 0.27, 1.0 - wave.y);
      vec2 delta = (uv - wave.xy) * size / vec2(1.0, depth);
      float distanceFromCenter = length(delta);
      float front = distanceFromCenter - age * mix(82.0, 114.0, wave.w);
      // A short train of crests trails the leading wave. Fine chop breaks up its highlights.
      float spread = front > 0.0 ? 5.0 : 15.0 + 10.0 * age;
      float envelope = exp(-pow(abs(front) / spread, 2.0));
      float fade = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.18, ${waveDuration}, age));
      float slope = sin(front * 0.38 + chop * 0.85) * envelope * fade * wave.w;
      vec2 direction = delta / max(distanceFromCenter, 1.0);

      tilt += direction * slope;
      coverage += envelope * fade * wave.w;
    }

    for (int i = 0; i < 2; i++) {
      vec4 ship = ships[i];
      float hull = abs(ship.z);
      if (hull < 1.0) continue;
      vec2 local = (uv - ship.xy) * size / hull;
      float aft = -local.x * sign(ship.z);
      if (aft < 0.0 || aft > 2.8 || abs(local.y) > 0.44) continue;

      // Diverging bow crests and propeller wash use the same surface normal as cursor waves.
      float edge = abs(local.y) - 0.135 * aft;
      float crest = edge * 115.0 + 0.35 * chop;
      float wings = exp(-abs(edge) * 32.0) * smoothstep(0.0, 0.1, aft)
        * (1.0 - smoothstep(0.45, 2.7, aft));
      float wash = exp(-abs(local.y) / (0.021 + 0.016 * aft))
        * smoothstep(0.86, 1.04, aft) * (1.0 - smoothstep(1.1, 2.8, aft));
      float surge = sin(26.0 * aft - ship.w + chop) * wash;
      tilt += vec2(-0.29 * sign(ship.z), sign(local.y)) * cos(crest) * wings
        + vec2(0.25, 0.9) * surge;
      coverage += wings + wash;
    }
    displacement = clamp(tilt, -1.4, 1.4) * vec2(5.0, 3.8);
    vec2 samplePoint = clamp(uv + displacement / size, vec2(0.0), vec2(1.0));
    vec3 reflected = texture2D(river, samplePoint).rgb;
    float glint = smoothstep(0.02, 0.75, dot(tilt, vec2(-0.35, 0.94)));
    vec3 sheen = vec3(0.075, 0.10, 0.14) + reflected * 0.85;
    gl_FragColor = vec4(reflected + sheen * glint, min(coverage * 1.8, 1.0));
  }
`;

async function snapshotWater(water: SVGGElement, width: number, height: number) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const bank = water.querySelector('rect')?.getAttribute('y');
  svg.setAttribute('viewBox', `0 ${bank} ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));

  const defs = water.ownerSVGElement?.querySelector('defs')?.cloneNode(true) as SVGDefsElement | undefined;
  if (defs) {
    defs.querySelectorAll('animate').forEach((animation) => animation.remove());
    svg.append(defs);
  }
  svg.append(water.cloneNode(true));

  const image = new Image();
  const source = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

async function createRenderer(canvas: HTMLCanvasElement, water: SVGGElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false });
  if (!gl) return;

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const image = await snapshotWater(water, canvas.width, canvas.height);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.viewport(0, 0, canvas.width, canvas.height);

  const sizeLocation = gl.getUniformLocation(program, 'size');
  const wavesLocation = gl.getUniformLocation(program, 'waves[0]');
  const shipsLocation = gl.getUniformLocation(program, 'ships[0]');

  return {
    draw(bounds: DOMRect, waves: Float32Array, ships: Float32Array) {
      gl.uniform2f(sizeLocation, bounds.width, bounds.height);
      gl.uniform4fv(wavesLocation, waves);
      gl.uniform4fv(shipsLocation, ships);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    clear() {
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };
}

type Wave = { x: number; y: number; created: number; strength: number };

export function enableWaterRipples(canvas: HTMLCanvasElement, water: SVGGElement) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const uniforms = new Float32Array(maxWaves * 4);
  const hulls = Array.from(water.ownerSVGElement!.querySelectorAll<SVGGElement>('[data-bow]'), element => ({
    element, bow: Number(element.dataset.bow), length: Number(element.dataset.length),
  }));
  const ships = new Float32Array(8);
  let waves: Wave[] = [];
  let renderer: Awaited<ReturnType<typeof createRenderer>>;
  let requestedRenderer = false;
  let visible = false;
  let previousDraw = -Infinity;
  let frame = 0;
  let lastDrop: { x: number; y: number; time: number } | undefined;

  const tick = (now: number) => {
    frame = 0;
    if (!visible || reducedMotion.matches || document.hidden || !renderer) return;
    waves = waves.filter(({ created }) => now - created < waveDuration * 1000);
    if (!hulls.length && !waves.length) {
      renderer.clear();
      return;
    }
    frame = requestAnimationFrame(tick);
    if (now - previousDraw < 1000 / 30 - 1) return;
    previousDraw = now;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    uniforms.fill(0);
    waves.forEach(({ x, y, created, strength }, index) => {
      uniforms.set([x, y, Math.max(0, now - created) / 1000, strength], index * 4);
    });
    hulls.forEach(({ element, bow, length }, index) => {
      const matrix = element.getScreenCTM();
      if (!matrix) return;
      const x = matrix.a * bow + matrix.e;
      const y = matrix.b * bow + matrix.f;
      ships.set([(x - bounds.left) / bounds.width, (bounds.bottom - y) / bounds.height,
        Math.sign(bow) * length * Math.hypot(matrix.a, matrix.b), (now * 0.0023) % (Math.PI * 2)], index * 4);
    });
    renderer.draw(bounds, uniforms, ships);
  };

  const sync = () => {
    if (!visible || reducedMotion.matches || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      waves = [];
      lastDrop = undefined;
      renderer?.clear();
    } else if (!hulls.length && !waves.length) {
      return;
    } else if (renderer) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else if (!requestedRenderer) {
      requestedRenderer = true;
      void createRenderer(canvas, water).then(result => {
        renderer = result;
        if (renderer) sync();
      }).catch(() => { /* The underlying SVG also works without WebGL. */ });
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  reducedMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !visible || reducedMotion.matches) return;

    const { clientX: x, clientY: y } = event;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height || x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      lastDrop = undefined;
      return;
    }

    const time = performance.now();
    const elapsed = lastDrop ? time - lastDrop.time : 0;
    const distance = lastDrop ? Math.hypot(x - lastDrop.x, y - lastDrop.y) : 0;
    if (lastDrop && (elapsed < 75 || distance < 10)) return;

    lastDrop = { x, y, time };
    const speed = elapsed ? distance / elapsed : 0;
    waves.push({
      x: (x - bounds.left) / bounds.width,
      y: (bounds.bottom - y) / bounds.height,
      created: time,
      strength: Math.min(1.15, 0.48 + speed * 0.95),
    });
    if (waves.length > maxWaves) waves.shift();
    sync();
  }, { passive: true });
}
