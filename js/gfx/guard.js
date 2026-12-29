// The last gate before the graphics card. Direct3D can refuse a shader that WebGL calls fine: the program says it is linked, only its log tells the truth, and the first draw with it costs the whole context.
// So every program is asked once before it is used, and nothing is ever drawn with a refused one. The renderer then takes a simpler shader for it (Pipeline.swap)
// It tries three times, each time with fewer demands. Only a third failure is a refusal: after an earlier one the shader can still be fine
const BAD = /failed with skip optimization|failed to create D3D/i;
// what was refused in this browser: the name of a surface and how far down it had to go (1 small with real light, 2 plain, 3 left out), or a pass of the picture. boot.js keeps it for the next start
export const down = new Map(); down.why = []; down.save = null;
export const lower = (n, d) => { down.set(n, d); down.save?.(); };
export function guard(gl) {
  if (!gl?.useProgram || gl.guard) return gl?.guard; const seen = new WeakMap(), use = gl.useProgram.bind(gl), G = (gl.guard = { list: [], count: 0 }); let off = false, armed = false;
  // '' when the program is fine, else what the compiler said. Some browsers hide these answers: nothing said counts as fine. Ask late, the answer waits for the compiler
  G.ask = (p) => {
    let q = seen.get(p); if (q !== undefined) return q; const ok = gl.getProgramParameter(p, gl.LINK_STATUS), log = String(gl.getProgramInfoLog(p) ?? ''); if (gl.isContextLost()) return ''; q = '';
    if (ok === false || BAD.test(log)) {
      const S = gl.getAttachedShaders(p) || [], n = S.map((s) => /SHADER_NAME (\S+)/.exec(gl.getShaderSource(s) || '')?.[1]).find(Boolean) || 'effect'; q = [log, ...S.map((s) => gl.getShaderInfoLog(s) || '')].join('\n').trim() || 'not linked'; G.count++;
      const say = `${n}: ${(/[^\n]*error[^\n]*/i.exec(q)?.[0] || q).replace(/\s+/g, ' ').trim().slice(0, 160)}`; if (down.why.length < 6) down.why.push(say); console.warn('shader refused', say);
      if (!armed) { armed = true; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = gl[k].bind(gl); gl[k] = (...a) => { if (!off) f(...a); }; } }
    } seen.set(p, q); return q;
  };
  gl.useProgram = (p) => { off = !!p && !!G.ask(p); if (off && !G.list.includes(p)) G.list.push(p); if (!off || gl.getProgramParameter(p, gl.LINK_STATUS)) use(p); };
  return G;
}
