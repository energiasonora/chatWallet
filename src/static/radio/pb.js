// Protobuf mínimo para hablar con un nodo Meshtastic (sin depender de sus librerías GPL).
// Decodifica a una lista de campos que conserva todo (también lo que no conocemos), así un
// set_config puede devolver la configuración completa cambiando sólo lo que tocamos.
//
//   campos = leer(bytes)            → [{n, w, v}]  v: BigInt (varint/fixed64) | Uint8Array (LEN, fixed32 crudo)
//   bytes  = armar([[n, tipo, valor], …])   tipo: 'v' varint · 'f32' fixed32 · 'flt' float · 'b' bytes · 's' texto
//   bytes  = rearmar(campos)        → vuelve a codificar lo leído, tal cual

const te = new TextEncoder(), td = new TextDecoder();

function varint(buf, i) {
    let r = 0n, s = 0n;
    for (;;) {
        if (i >= buf.length) throw new Error('varint cortado');
        const b = buf[i++];
        r |= BigInt(b & 0x7f) << s;
        if (!(b & 0x80)) return [r, i];
        s += 7n;
    }
}

export function leer(buf) {
    if (!(buf instanceof Uint8Array)) buf = new Uint8Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf);
    const out = [];
    let i = 0;
    while (i < buf.length) {
        let tag;
        [tag, i] = varint(buf, i);
        const n = Number(tag >> 3n), w = Number(tag & 7n);
        let v;
        if (w === 0) [v, i] = varint(buf, i);
        else if (w === 1) { v = buf.slice(i, i + 8); i += 8; }
        else if (w === 5) { v = buf.slice(i, i + 4); i += 4; }
        else if (w === 2) { let len; [len, i] = varint(buf, i); len = Number(len); v = buf.slice(i, i + len); i += len; }
        else throw new Error('tipo de cable ' + w);
        if (i > buf.length) throw new Error('mensaje cortado');
        out.push({ n, w, v });
    }
    return out;
}

// ---- lectura cómoda
const uno = (fs, n) => { let r; for (const f of fs) if (f.n === n) r = f; return r; };   // proto: gana el último
export const hay = (fs, n) => !!uno(fs, n);
export const u32 = (fs, n, d = 0) => { const f = uno(fs, n); if (!f) return d; return f.w === 5 ? new DataView(f.v.buffer).getUint32(0, true) : Number(BigInt.asUintN(32, f.v)); };
export const i32 = (fs, n, d = 0) => { const f = uno(fs, n); if (!f) return d; return f.w === 5 ? new DataView(f.v.buffer).getInt32(0, true) : Number(BigInt.asIntN(32, f.v)); };
export const bool = (fs, n) => { const f = uno(fs, n); return !!f && f.v !== 0n; };
export const flt = (fs, n, d = null) => { const f = uno(fs, n); return f && f.w === 5 ? new DataView(f.v.buffer).getFloat32(0, true) : d; };
export const bytes = (fs, n) => { const f = uno(fs, n); return f && f.w === 2 ? f.v : null; };
export const str = (fs, n, d = '') => { const b = bytes(fs, n); return b ? td.decode(b) : d; };
export const msg = (fs, n) => { const b = bytes(fs, n); return b ? leer(b) : null; };
// repetidos "packed" (proto3) o sueltos
export function fixed32s(fs, n) {
    const r = [];
    for (const f of fs) if (f.n === n) {
        if (f.w === 5) r.push(new DataView(f.v.buffer).getUint32(0, true));
        else if (f.w === 2) for (let i = 0; i + 4 <= f.v.length; i += 4) r.push(new DataView(f.v.buffer, f.v.byteOffset + i, 4).getUint32(0, true));
    }
    return r;
}
export function int32s(fs, n) {
    const r = [];
    for (const f of fs) if (f.n === n) {
        if (f.w === 0) r.push(Number(BigInt.asIntN(32, f.v)));
        else if (f.w === 2) { let i = 0, v; while (i < f.v.length) { [v, i] = varint(f.v, i); r.push(Number(BigInt.asIntN(32, v))); } }
    }
    return r;
}

// ---- escritura
function pv(out, v) {
    v = BigInt.asUintN(64, BigInt(v));
    do { let b = Number(v & 0x7fn); v >>= 7n; if (v) b |= 0x80; out.push(b); } while (v);
}
export function armar(campos) {
    const out = [];
    for (const c of campos) {
        if (!c) continue;
        const [n, t, x] = c;
        if (t === 'v') { pv(out, (n << 3) | 0); pv(out, typeof x === 'boolean' ? (x ? 1 : 0) : x); }
        else if (t === 'f32' || t === 'sf32') { pv(out, (n << 3) | 5); const d = new DataView(new ArrayBuffer(4)); t === 'f32' ? d.setUint32(0, x >>> 0, true) : d.setInt32(0, x | 0, true); out.push(...new Uint8Array(d.buffer)); }
        else if (t === 'flt') { pv(out, (n << 3) | 5); const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, x, true); out.push(...new Uint8Array(d.buffer)); }
        else if (t === 'b' || t === 's') { const b = t === 's' ? te.encode(x) : x; pv(out, (n << 3) | 2); pv(out, b.length); out.push(...b); }
        else throw new Error('tipo ' + t);
    }
    return new Uint8Array(out);
}
export function rearmar(fs) {
    const out = [];
    for (const { n, w, v } of fs) {
        pv(out, (n << 3) | w);
        if (w === 0) pv(out, v);
        else if (w === 2) { pv(out, v.length); out.push(...v); }
        else out.push(...v);
    }
    return new Uint8Array(out);
}
// cambia (o quita, con valor null) un campo de una lista leída, conservando el resto
export function poner(fs, n, tipo, valor) {
    const resto = fs.filter(f => f.n !== n);
    if (valor === null || valor === undefined) return resto;
    return resto.concat(leer(armar([[n, tipo, valor]])));
}
