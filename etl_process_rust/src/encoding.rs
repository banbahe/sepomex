//! Detección y decodificación de encoding (equivalente a `src/encoding.js`).
//!
//! El catálogo SEPOMEX puede venir en UTF-8 (con o sin BOM) o en
//! Windows-1252/Latin-1. Además se corrigen caracteres mal decodificados
//! típicos de ISO-8859-2 (ń/Ń → ñ/Ñ).

use std::borrow::Cow;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Encoding {
    Utf8,
    Windows1252,
}

impl Encoding {
    pub fn as_str(&self) -> &'static str {
        match self {
            Encoding::Utf8 => "utf-8",
            Encoding::Windows1252 => "windows-1252",
        }
    }
}

/// Recorta una secuencia UTF-8 multibyte incompleta al final del buffer.
///
/// Equivalente a `trimIncompleteUtf8` del ETL original: cuando se muestrea
/// un bloque de 64KB, el último carácter puede quedar partido; se elimina
/// para poder validar el resto. Si la secuencia es inválida se devuelve el
/// buffer completo para que la validación falle (y se detecte windows-1252).
pub fn trim_incomplete_utf8(buf: &[u8]) -> &[u8] {
    let len = buf.len();
    if len == 0 {
        return buf;
    }
    let mut i = len;
    let mut cont = 0;
    while i > 0 && cont < 3 && (buf[i - 1] & 0xc0) == 0x80 {
        i -= 1;
        cont += 1;
    }
    if i == 0 {
        return buf;
    }
    let b = buf[i - 1];
    let expected = if b & 0x80 == 0 {
        1
    } else if b & 0xe0 == 0xc0 {
        2
    } else if b & 0xf0 == 0xe0 {
        3
    } else if b & 0xf8 == 0xf0 {
        4
    } else {
        1
    };
    if cont + 1 > expected {
        buf
    } else if cont + 1 < expected {
        &buf[..i - 1]
    } else {
        buf
    }
}

/// Detecta el encoding de una muestra de bytes.
///
/// - BOM UTF-8 (EF BB BF) → utf-8
/// - decodificación UTF-8 estricta válida → utf-8
/// - cualquier otro caso → windows-1252
pub fn detect_encoding(sample: &[u8]) -> Encoding {
    if sample.starts_with(&[0xef, 0xbb, 0xbf]) {
        return Encoding::Utf8;
    }
    let test = trim_incomplete_utf8(sample);
    if std::str::from_utf8(test).is_ok() {
        Encoding::Utf8
    } else {
        Encoding::Windows1252
    }
}

/// Decodifica una línea completa con el encoding detectado.
///
/// UTF-8 usa reemplazo U+FFFD (como `buffer.toString('utf8')` en Node);
/// windows-1252 usa la tabla de `encoding_rs` (equivalente al fallback
/// manual byte-a-byte del ETL original, incluidos los caracteres 0x80–0x9F).
pub fn decode_line(bytes: &[u8], encoding: Encoding) -> String {
    match encoding {
        Encoding::Utf8 => String::from_utf8_lossy(bytes).into_owned(),
        Encoding::Windows1252 => encoding_rs::WINDOWS_1252.decode(bytes).0.into_owned(),
    }
}

/// Normaliza texto: elimina BOM inicial y corrige ń/Ń mal decodificados.
///
/// Equivalente a `normalizeText` del ETL original.
pub fn normalize_text(s: &str) -> Cow<'_, str> {
    let s = s.strip_prefix('\u{FEFF}').unwrap_or(s);
    if s.contains('\u{0144}') || s.contains('\u{0143}') {
        Cow::Owned(
            s.replace('\u{0144}', "\u{00f1}")
                .replace('\u{0143}', "\u{00d1}"),
        )
    } else {
        Cow::Borrowed(s)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_utf8_bom() {
        let sample = b"\xef\xbb\xbfd_codigo|d_asenta";
        assert_eq!(detect_encoding(sample), Encoding::Utf8);
    }

    #[test]
    fn detects_plain_utf8() {
        let sample = "San Ángel ío ú ñ".as_bytes();
        assert_eq!(detect_encoding(sample), Encoding::Utf8);
    }

    #[test]
    fn detects_windows_1252() {
        // 0xC1 0x20 es "Á " en windows-1252 pero 0xC1 sola es UTF-8 inválido.
        let sample = b"Alvaro \xc1ngel\xfd";
        assert_eq!(detect_encoding(sample), Encoding::Windows1252);
    }

    #[test]
    fn detects_ascii_as_utf8() {
        assert_eq!(detect_encoding(b"01000|LOMBARDIA"), Encoding::Utf8);
    }

    #[test]
    fn trims_incomplete_trailing_sequence() {
        // 'A' + byte inicial de un carácter de 2 bytes sin continuation.
        assert_eq!(trim_incomplete_utf8(b"A\xC3"), b"A");
        // Secuencia completa intacta.
        assert_eq!(trim_incomplete_utf8(b"A\xC3\xA9"), b"A\xC3\xA9");
        // Carácter de 3 bytes partido a la mitad.
        assert_eq!(trim_incomplete_utf8(b"AB\xE4\xB8"), b"AB");
        // Solo continuation bytes → buffer intacto (inválido).
        assert_eq!(trim_incomplete_utf8(b"\x80\x80"), b"\x80\x80");
        assert_eq!(trim_incomplete_utf8(b""), b"");
    }

    #[test]
    fn decodes_windows_1252_special_chars() {
        // 0x92 = ' (apóstrofo tipográfico), 0x96 = –, 0x80 = €
        let bytes = [0x92u8, 0x96, 0x80];
        let decoded = decode_line(&bytes, Encoding::Windows1252);
        assert_eq!(decoded, "\u{2019}\u{2013}\u{20AC}");
    }

    #[test]
    fn decodes_windows_1252_accented() {
        let bytes = b"\xc1ngel"; // Á ngel
        assert_eq!(decode_line(bytes, Encoding::Windows1252), "Ángel");
    }

    #[test]
    fn utf8_lossy_replaces_invalid() {
        let bytes = [b'A', 0xff];
        assert_eq!(decode_line(&bytes, Encoding::Utf8), "A\u{FFFD}");
    }

    #[test]
    fn normalize_strips_bom() {
        assert_eq!(normalize_text("\u{FEFF}hola"), "hola");
        assert_eq!(normalize_text("hola"), "hola");
    }

    #[test]
    fn normalize_fixes_iso_8859_2_chars() {
        assert_eq!(normalize_text("ESpa\u{00f1}a"), "ESpaña");
        assert_eq!(normalize_text("\u{0143}ule"), "Ñule");
        assert_eq!(normalize_text("a\u{0144}b"), "añb");
    }
}