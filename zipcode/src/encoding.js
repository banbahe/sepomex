// src/encoding.js

// Mapa Windows-1252 0x80-0x9F (fallback sin ICU)
const WIN1252_80_9F = {
  0x80: 0x20ac,
  0x82: 0x201a,
  0x83: 0x0192,
  0x84: 0x201e,
  0x85: 0x2026,
  0x86: 0x2020,
  0x87: 0x2021,
  0x88: 0x02c6,
  0x89: 0x2030,
  0x8a: 0x0160,
  0x8b: 0x2039,
  0x8c: 0x0152,
  0x8e: 0x017d,
  0x91: 0x2018,
  0x92: 0x2019,
  0x93: 0x201c,
  0x94: 0x201d,
  0x95: 0x2022,
  0x96: 0x2013,
  0x97: 0x2014,
  0x98: 0x02dc,
  0x99: 0x2122,
  0x9a: 0x0161,
  0x9b: 0x203a,
  0x9c: 0x0153,
  0x9e: 0x017e,
  0x9f: 0x0178,
};

function decodeWin1252Fallback(buf) {
  let out = "";
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i];
    if (b >= 0x80 && b <= 0x9f) {
      const cp = WIN1252_80_9F[b];
      out += cp ? String.fromCharCode(cp) : String.fromCharCode(b);
    } else {
      // 0x00-0x7F ASCII y 0xA0-0xFF coinciden con Latin1 / Unicode
      // á é í ó ú ñ ü Á É Í Ó Ú Ñ ¿ ¡ están en 0xA0-0xFF
      out += String.fromCharCode(b);
    }
  }
  return out;
}

// Evita falso negativo si el sample de 64KB corta un multibyte UTF-8
function trimIncompleteUtf8(buf) {
  const len = buf.length;
  if (len === 0) return buf;
  let i = len - 1;
  let cont = 0;
  while (i >= 0 && (buf[i] & 0xc0) === 0x80 && cont < 3) {
    i--;
    cont++;
  }
  if (i < 0) return buf;
  const b = buf[i];
  let expected = 1;
  if ((b & 0x80) === 0) expected = 1;
  else if ((b & 0xe0) === 0xc0) expected = 2;
  else if ((b & 0xf0) === 0xe0) expected = 3;
  else if ((b & 0xf8) === 0xf0) expected = 4;
  else expected = 1;

  if (cont + 1 > expected) return buf; // inválido: que falle fatal
  if (cont + 1 < expected) return buf.subarray(0, i); // cortar char incompleto
  return buf;
}

function detectEncoding(sample) {
  // BOM UTF-8
  if (
    sample.length >= 3 &&
    sample[0] === 0xef &&
    sample[1] === 0xbb &&
    sample[2] === 0xbf
  ) {
    return "utf-8";
  }
  try {
    const testBuf = trimIncompleteUtf8(sample);
    new TextDecoder("utf-8", { fatal: true }).decode(testBuf);
    return "utf-8";
  } catch {
    return "windows-1252";
  }
}

function createDecoder(encoding) {
  if (encoding === "utf-8") {
    const td = new TextDecoder("utf-8", { fatal: false });
    return {
      decode: (chunk, opts) => td.decode(chunk, opts),
    };
  }

  // Windows-1252 / Latin1
  try {
    const td = new TextDecoder("windows-1252", { fatal: false });
    return {
      decode: (chunk, opts) => td.decode(chunk, opts),
    };
  } catch {
    // Fallback si ICU no soporta windows-1252 (single-byte: seguro por chunk)
    return {
      decode: (chunk) =>
        chunk ? decodeWin1252Fallback(Buffer.from(chunk)) : "",
    };
  }
}

// Normaliza textos: quita BOM, corrige ń/Ń → ñ/Ñ (caso ISO-8859-2)
function normalizeText(str) {
  if (str == null) return null;
  let s = String(str);
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1); // BOM
  s = s.replace(/\u0144/g, "\u00f1").replace(/\u0143/g, "\u00d1");
  return s;
}

module.exports = {
  detectEncoding,
  createDecoder,
  normalizeText,
  decodeWin1252Fallback,
};
