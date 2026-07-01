'use client';

import { useEffect, useRef } from 'react';

const VERT = `attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;
uniform float u_light;
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash21(i),b=hash21(i+vec2(1.0,0.0)),c=hash21(i+vec2(0.0,1.0)),d=hash21(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 p){ float s=0.0,a=0.55; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return s; }
vec2 toView(vec2 nrm){ return (nrm*u_res - 0.5*u_res)/u_res.y; }
vec3 ramp(float t){
  t=clamp(t,0.0,1.0);
  vec3 deep =vec3(0.035,0.07,0.18);
  vec3 blue =vec3(0.10,0.22,0.62);
  vec3 azure=vec3(0.20,0.40,0.95);
  vec3 sky  =vec3(0.55,0.76,1.0);
  vec3 c=mix(deep,blue,smoothstep(0.0,0.40,t));
  c=mix(c,azure,smoothstep(0.38,0.72,t));
  c=mix(c,sky,smoothstep(0.74,1.0,t));
  return c;
}
void main(){
  vec2 p=toView(gl_FragCoord.xy/u_res);
  vec2 m=toView(u_mouse);
  float t=u_time*0.08;
  vec2 q=p*1.25;
  vec2 w=vec2(fbm(q+vec2(0.0,t)), fbm(q+vec2(5.2,-t)));
  q+=0.65*(w-0.5);
  vec2 rel=p-m; float md=length(rel);
  float ang=0.9*exp(-md*1.25);
  float ca=cos(ang), sa=sin(ang);
  q+=(mat2(ca,-sa,sa,ca)*rel - rel);
  float n=fbm(q*1.55+vec2(0.0,u_time*0.11));
  float n2=fbm(q*3.1-vec2(u_time*0.07,0.0));
  float curtain=exp(-abs(p.y + 0.42*sin(p.x*1.4+n*3.2) - (n2-0.5)*1.25)*1.6);
  float glow=pow(n,2.0)*1.25 + curtain*0.85;
  vec3 dark=ramp(0.28+n*0.55+p.y*0.18)*glow;
  dark+=ramp(0.52)*0.40*exp(-md*2.1);
  dark+=vec3(0.018,0.035,0.058)*(1.0-p.y);
  dark=dark/(1.0+dark);
  dark=pow(dark, vec3(0.86));
  dark*=0.66;
  dark=max(dark, vec3(0.03,0.055,0.12));
  vec3 base=vec3(0.80,0.86,0.985);
  vec3 wash=mix(vec3(0.40,0.55,0.92), vec3(0.66,0.80,1.0), n);
  float amt=clamp(glow*0.60+0.34, 0.0, 0.82);
  vec3 light=mix(base, wash, amt);
  light+=vec3(0.10,0.18,0.34)*exp(-md*2.0)*0.16;
  gl_FragColor=vec4(mix(dark, light, u_light), 1.0);
}`;

export default function FluxField({ light = false }: { light?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', {
      antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power',
    }) as WebGLRenderingContext | null;
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime  = gl.getUniformLocation(prog, 'u_time');
    const uRes   = gl.getUniformLocation(prog, 'u_res');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uLight = gl.getUniformLocation(prog, 'u_light');
    gl.uniform1f(uLight, light ? 1.0 : 0.0);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = { tx: 0.5, ty: 0.6, x: 0.5, y: 0.6 };
    let lastMove = -1e9;
    let raf = 0;
    const start = performance.now();

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(r.width * dpr));
      const h = Math.max(1, Math.floor(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      mouse.tx = (e.clientX - r.left) / r.width;
      mouse.ty = 1.0 - (e.clientY - r.top) / r.height;
      lastMove = performance.now() / 1000;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const draw = (tSec: number, mx: number, my: number) => {
      gl.uniform1f(uLight, light ? 1.0 : 0.0);
      gl.uniform1f(uTime, tSec);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uMouse, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const idle = (t: number): [number, number] => [
      0.5 + 0.30 * Math.sin(t * 0.16) + 0.12 * Math.sin(t * 0.37),
      0.55 + 0.22 * Math.cos(t * 0.13),
    ];
    const frame = () => {
      const t = (performance.now() - start) / 1000;
      if (t - lastMove > 2.6) { const [ix, iy] = idle(t); mouse.tx += (ix - mouse.tx) * 0.012; mouse.ty += (iy - mouse.ty) * 0.012; }
      mouse.x += (mouse.tx - mouse.x) * 0.10;
      mouse.y += (mouse.ty - mouse.y) * 0.10;
      draw(t, mouse.x, mouse.y);
      raf = requestAnimationFrame(frame);
    };
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reduce) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVis);

    if (reduce) draw(0.0, 0.5, 0.6);
    else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [light]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
    />
  );
}
