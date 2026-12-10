/* Murmur: the console's life. Optional effects that sit on top of the game:
   a WebGL "glass" layer over the dial (phosphor bloom, colour fringe, grain and static),
   drifting dust in the lamplight, a matchbox that tilts in your hands, and pad press rings.
   Everything here can fail or be switched off and the game plays the same. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- glass: a half-resolution shader that adds light over the 2D dial ---------- */
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
  const FS = [
    'precision mediump float;varying vec2 v;',
    'uniform sampler2D t;uniform vec2 px,res;uniform float time,bloom,noise,sheen;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}',
    'void main(){',
    ' vec3 c=texture2D(t,v).rgb,b=vec3(0.);',
    ' for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 d=vec2(cos(a),sin(a))*px;',
    '  b+=texture2D(t,v+d*5.).rgb*.5+texture2D(t,v+d*13.).rgb*.35+texture2D(t,v+d*26.).rgb*.22;}',
    ' b=max(b/8.6-.03,0.)*bloom;',
    ' float ca=px.x*(3.+noise*9.);',
    ' vec3 f=vec3(max(texture2D(t,v+vec2(ca,0.)).r-c.r,0.),0.,max(texture2D(t,v-vec2(ca,0.)).b-c.b,0.))*.7;',
    ' vec2 g=floor(v*res);float n=h(g+fract(time*7.)*91.);',
    ' vec3 o=b+f+vec3(1.,.82,.55)*pow(n,18.)*.12;',
    ' o+=vec3(.81,.29,.24)*step(1.-.09*noise,h(g.yx+time))*noise*.9;',
    ' o+=vec3(.81,.29,.24)*noise*.05*step(.5,fract(v.y*res.y*.25+time*6.));',
    ' vec2 q=v-vec2(.32,.18);float r=abs(length(q*vec2(1.,1.25))-.42-sin(time*.21)*.015);',
    ' o+=vec3(.92,.87,.78)*exp(-r*r*2500.)*sheen*.09*smoothstep(.75,.1,v.y)*(.85+.15*sin(time*.7));',
    ' o*=.97+.03*sin(time*61.)*sin(time*3.1);',
    ' o=clamp(o,0.,1.);gl_FragColor=vec4(o,max(o.r,max(o.g,o.b)));',
    '}'
  ].join('\n');

  const glass = {
    on: false, cv: null, gl: null, src: null, prog: null, u: {}, frames: 0, slowT: 0,
    init(src) {
      if (this.cv) return !!this.gl && !this.gl.isContextLost();
      this.src = src;
      const cv = document.createElement('canvas'); cv.className = 'glass'; cv.setAttribute('aria-hidden', 'true');
      const gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' });
      if (!gl) return false;
      const sh = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
      const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return false;
      const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      ['t', 'px', 'res', 'time', 'bloom', 'noise', 'sheen'].forEach(k => (this.u[k] = gl.getUniformLocation(pr, k)));
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.stop(); });
      src.after(cv); this.cv = cv; this.gl = gl; this.prog = pr;
      return true;
    },
    start(src) { if (!this.init(src)) return false; this.on = true; this.cv.hidden = false; this.frames = 0; this.slowT = 0; return true; },
    stop() { this.on = false; if (this.cv) this.cv.hidden = true; },
    // s: { bloom, noise, sheen, dt }. Returns false if it gave up because the phone is struggling.
    render(s) {
      if (!this.on) return true;
      const gl = this.gl, src = this.src, cv = this.cv;
      if (!src.width || !src.height) return true;
      const w = Math.max(2, Math.round(src.width / 2)), h = Math.max(2, Math.round(src.height / 2));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { this.stop(); return false; }
      const u = this.u;
      gl.uniform1i(u.t, 0); gl.uniform2f(u.px, 1 / src.width, 1 / src.height); gl.uniform2f(u.res, w, h);
      gl.uniform1f(u.time, (performance.now() / 1000) % 1000); gl.uniform1f(u.bloom, s.bloom); gl.uniform1f(u.noise, s.noise); gl.uniform1f(u.sheen, s.sheen);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Watch the frame rate for the first few seconds. Below about 40 fps, drop the glass.
      if (this.frames < 240 && s.dt > 0) {
        this.frames++; this.slowT += s.dt > 0.025 ? 1 : 0;
        if (this.frames === 240 && this.slowT > 120) { this.stop(); return false; }
      }
      return true;
    }
  };

  /* ---------- dust drifting through the lamplight ---------- */
  const dust = {
    on: false, cv: null, x: null, motes: [], acc: 0, kickV: 0,
    start() {
      if (calm.matches) return;
      if (!this.cv) {
        const cv = document.createElement('canvas'); cv.id = 'dust'; cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv); this.cv = cv; this.x = cv.getContext('2d');
        // One soft mote sprite, so nothing is blurred at run time.
        const s = document.createElement('canvas'); s.width = s.height = 16; const sx = s.getContext('2d');
        const g = sx.createRadialGradient(8, 8, 0, 8, 8, 8); g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(0.35, 'rgba(232,163,61,.45)'); g.addColorStop(1, 'rgba(232,163,61,0)');
        sx.fillStyle = g; sx.fillRect(0, 0, 16, 16); this.sprite = s;
      }
      this.on = true; this.cv.hidden = false;
    },
    stop() { this.on = false; if (this.cv) this.cv.hidden = true; },
    kick(k) { this.kickV = Math.min(1.5, this.kickV + (k || 0.5)); },
    frame(dt, warm) {
      if (!this.on) return;
      this.acc += dt; if (this.acc < 1 / 30) return; dt = this.acc; this.acc = 0;
      const cv = this.cv, W = innerWidth, H = innerHeight;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const want = Math.min(55, Math.round((W * H) / 11000));
      while (this.motes.length < want) this.motes.push(this.mote(W, H, true));
      if (this.motes.length > want) this.motes.length = want;
      const x = this.x, t = performance.now() / 1000, kick = this.kickV; this.kickV = Math.max(0, kick - dt * 2.5);
      x.clearRect(0, 0, W, H);
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.y -= (m.vy + kick * 30 * m.z) * dt; m.x += (Math.sin(t * m.f + m.ph) * 6 + m.vx) * dt;
        if (m.y < -10 || m.x < -10 || m.x > W + 10) { this.motes[i] = this.mote(W, H, false); continue; }
        const tw = 0.55 + 0.45 * Math.sin(t * m.tw + m.ph), a = m.a * tw * (0.7 + 0.5 * warm);
        x.globalAlpha = Math.min(1, a); const z = m.r * 2;
        x.drawImage(this.sprite, m.x - z, m.y - z, z * 2, z * 2);
      }
      x.globalAlpha = 1;
    },
    mote(W, H, anywhere) {
      const z = Math.random();
      return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 8, z, r: 0.6 + z * z * 2.6, a: 0.08 + z * 0.28,
        vy: 3 + z * 9, vx: (Math.random() - 0.5) * 3, f: 0.2 + Math.random() * 0.5, tw: 0.6 + Math.random() * 2, ph: Math.random() * 7 };
    }
  };

  /* ---------- the matchbox tilts in your hands ---------- */
  const tilt = {
    el: null, rx: 0, ry: 0, tx: 0, ty: 0, gyro: false, ptr: false,
    init(el) {
      this.el = el;
      addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; this.ptr = true; this.ty = (e.clientX / innerWidth - 0.5) * 12; this.tx = -(e.clientY / innerHeight - 0.5) * 9; }, { passive: true });
      // Android sends tilt without asking. iPhones need a permission prompt, so they get the idle sway instead.
      addEventListener('deviceorientation', e => {
        if (e.beta == null) return; this.gyro = true;
        this.tx = Math.max(-8, Math.min(8, (e.beta - 40) * 0.35)); this.ty = Math.max(-10, Math.min(10, e.gamma * 0.4));
      }, { passive: true });
    },
    frame(dt, active) {
      const el = this.el; if (!el) return;
      if (!active || calm.matches) { if (this.set) { el.style.transform = ''; el.style.removeProperty('--sheen'); this.set = false; } return; }
      const t = performance.now() / 1000;
      const gx = this.gyro || this.ptr ? this.tx : Math.sin(t * 0.43) * 2.2, gy = this.gyro || this.ptr ? this.ty : Math.sin(t * 0.31 + 1) * 3.2;
      const k = Math.min(1, dt * 5); this.rx += (gx - this.rx) * k; this.ry += (gy - this.ry) * k;
      el.style.transform = 'perspective(1100px) rotateX(' + this.rx.toFixed(2) + 'deg) rotateY(' + this.ry.toFixed(2) + 'deg)';
      el.style.setProperty('--sheen', (50 - this.ry * 4).toFixed(1) + '%');
      this.set = true;
    }
  };

  /* ---------- a ring that spreads from the pad under your thumb ---------- */
  function press(el) {
    let r = el.querySelector('.ring');
    if (!r) { r = document.createElement('i'); r.className = 'ring'; r.setAttribute('aria-hidden', 'true'); el.appendChild(r); }
    if (!r.animate || calm.matches) return;
    r.animate([{ transform: 'scale(.6)', opacity: 0.85 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }

  DT.fx = { glass, dust, tilt, press, calm };
})(window.DT);
