//! Parser del archivo pipe-delimited (equivalente a `src/parser.js`).
//!
//! Lee el archivo en streaming, detecta el encoding con una muestra de
//! 64KB y emite filas de exactamente 15 columnas, omitiendo encabezados
//! y líneas inválidas.

use std::path::Path;
use tokio::fs::File;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, BufReader};

use crate::encoding::{decode_line, detect_encoding, normalize_text, Encoding};
use crate::error::Result;

pub const EXPECTED_COLUMNS: usize = 15;
pub const SAMPLE_SIZE: usize = 64 * 1024;

/// Fila parseada: 15 campos; `c_cp` (índice 9) es `None` cuando viene vacío.
pub type Row = [Option<String>; EXPECTED_COLUMNS];

/// Evento emitido por el stream de filas.
#[derive(Debug, Clone)]
pub struct RowEvent {
    pub line_number: u64,
    pub row: Row,
    pub encoding: Encoding,
}

/// Determina si una línea es encabezado o está vacía (debe omitirse).
pub fn is_header_line(line: &str) -> bool {
    if line.is_empty() {
        return true;
    }
    let s = line.strip_prefix('\u{FEFF}').unwrap_or(line).trim();
    if s.is_empty() {
        return true;
    }
    if s.starts_with("d_codigo|") {
        return true;
    }
    if s.starts_with("El Catálogo Nacional") {
        return true;
    }
    false
}

/// Parsea una línea; devuelve `None` si es encabezado, vacía o inválida.
pub fn parse_line(line: &str) -> Option<Row> {
    let clean = line.strip_suffix('\r').unwrap_or(line);
    if is_header_line(clean) {
        return None;
    }
    let p: Vec<&str> = clean.split('|').collect();
    if p.len() != EXPECTED_COLUMNS {
        return None;
    }
    let norm = |i: usize| Some(normalize_text(p[i]).into_owned());
    Some([
        norm(0),
        norm(1),
        norm(2),
        norm(3),
        norm(4),
        norm(5),
        norm(6),
        norm(7),
        norm(8),
        // c_CP: cadena vacía → null (equivalente a `p[9] ? ... : null` en JS)
        if p[9].is_empty() {
            None
        } else {
            norm(9)
        },
        norm(10),
        norm(11),
        norm(12),
        norm(13),
        norm(14),
    ])
}

async fn handle_line(
    tx: &tokio::sync::mpsc::Sender<Result<RowEvent>>,
    bytes: &[u8],
    line_number: u64,
    encoding: Encoding,
) {
    let bytes = bytes.strip_suffix(b"\n").unwrap_or(bytes);
    let text = decode_line(bytes, encoding);
    if let Some(row) = parse_line(&text) {
        let _ = tx
            .send(Ok(RowEvent {
                line_number,
                row,
                encoding,
            }))
            .await;
    }
}

/// Abre el archivo, detecta el encoding con una muestra de 64KB y devuelve
/// un stream de filas decodificadas.
pub async fn open_row_stream(path: &Path) -> Result<RowStream> {
    let file = File::open(path).await?;
    let mut head = file.try_clone().await?;

    let mut sample = vec![0u8; SAMPLE_SIZE];
    let mut filled = 0;
    while filled < SAMPLE_SIZE {
        let n = head.read(&mut sample[filled..]).await?;
        if n == 0 {
            break;
        }
        filled += n;
    }
    let encoding = detect_encoding(&sample[..filled]);

    let (tx, rx) = tokio::sync::mpsc::channel(256);
    tokio::spawn(async move {
        let mut reader = BufReader::with_capacity(SAMPLE_SIZE, file);
        let mut buf: Vec<u8> = Vec::new();
        let mut line_number: u64 = 0;
        loop {
            buf.clear();
            let _n = match reader.read_until(b'\n', &mut buf).await {
                Ok(0) => {
                    // EOF: procesa la última línea si no termina en \n.
                    if !buf.is_empty() {
                        line_number += 1;
                        handle_line(&tx, &buf, line_number, encoding).await;
                    }
                    break;
                }
                Ok(n) => n,
                Err(e) => {
                    let _ = tx.send(Err(crate::error::EtlError::Io(e))).await;
                    break;
                }
            };
            line_number += 1;
            handle_line(&tx, &buf, line_number, encoding).await;
        }
    });

    Ok(RowStream { encoding, rx })
}

/// Stream de filas decodificadas.
pub struct RowStream {
    pub encoding: Encoding,
    rx: tokio::sync::mpsc::Receiver<Result<RowEvent>>,
}

impl RowStream {
    /// Siguiente evento; `None` al terminar el archivo.
    pub async fn next_event(&mut self) -> Option<Result<RowEvent>> {
        self.rx.recv().await
    }
}

/// Helper de prueba/uso simple: drena el stream y devuelve todas las filas.
pub async fn collect_rows(path: &Path) -> Result<(Encoding, Vec<RowEvent>)> {
    let mut stream = open_row_stream(path).await?;
    let encoding = stream.encoding;
    let mut rows = Vec::new();
    while let Some(event) = stream.next_event().await {
        rows.push(event?);
    }
    Ok((encoding, rows))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn valid_line() -> String {
        // 15 columnas: d_codigo|d_asenta|d_tipo_asenta|D_mnpio|d_estado|d_ciudad|
        // d_CP|c_estado|c_oficina|c_CP|c_tipo_asenta|c_mnpio|id_asenta_cpcons|d_zona|c_cve_ciudad
        "01000|LOMBARDIA|COLONIA|ALVARO OBREGON|CIUDAD DE MEXICO|CIUDAD DE MEXICO|01001|09|01001||09|010|0001|Urbano|01".to_string()
    }

    #[test]
    fn parses_valid_line() {
        let row = parse_line(&valid_line()).expect("debe parsear");
        assert_eq!(row[0].as_deref(), Some("01000"));
        assert_eq!(row[1].as_deref(), Some("LOMBARDIA"));
        assert_eq!(row[12].as_deref(), Some("001"));
        assert_eq!(row[14].as_deref(), Some("001"));
    }

    #[test]
    fn empty_cp_becomes_null() {
        let row = parse_line(&valid_line()).unwrap();
        assert_eq!(row[9], None); // c_CP vacío → null
    }

    #[test]
    fn non_empty_cp_is_kept() {
        // c_CP (índice 9) con valor en lugar de vacío.
        let line = valid_line().replacen("|01001||09|", "|01001|090|09|", 1);
        let row = parse_line(&line).unwrap();
        assert_eq!(row[9].as_deref(), Some("090"));
    }

    #[test]
    fn rejects_wrong_column_counts() {
        assert!(parse_line("a|b|c").is_none());
        assert!(parse_line("").is_none());
        let too_many = valid_line() + "|extra";
        assert!(parse_line(&too_many).is_none());
    }

    #[test]
    fn skips_header_lines() {
        assert!(parse_line("d_codigo|d_asenta|...").is_none());
        assert!(parse_line("El Catálogo Nacional de Códigos Postales").is_none());
        assert!(parse_line("").is_none());
        assert!(parse_line("   ").is_none());
        assert!(is_header_line("\u{FEFF}d_codigo|x"));
    }

    #[test]
    fn handles_crlf() {
        let row = parse_line(&(valid_line() + "\r")).unwrap();
        assert_eq!(row[0].as_deref(), Some("01000"));
        assert_eq!(row[14].as_deref(), Some("001"));
    }

    #[test]
    fn normalizes_first_field_bom() {
        let line = valid_line().replacen("01000", "\u{FEFF}01000", 1);
        let row = parse_line(&line).unwrap();
        assert_eq!(row[0].as_deref(), Some("01000"));
    }

    #[tokio::test]
    async fn streams_utf8_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.txt");
        let content = format!(
            "El Catálogo Nacional de Códigos Postales\n\nd_codigo|d_asenta\n{}\n{}\n",
            valid_line(),
            valid_line().replacen("01000", "02000", 1)
        );
        std::fs::write(&path, content).unwrap();

        let (encoding, rows) = collect_rows(&path).await.unwrap();
        assert_eq!(encoding, Encoding::Utf8);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].line_number, 3);
        assert_eq!(rows[0].row[0].as_deref(), Some("01000"));
        assert_eq!(rows[1].row[0].as_deref(), Some("02000"));
    }

    #[tokio::test]
    async fn streams_windows_1252_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.txt");
        // "San Ángel" codificado en windows-1252 (0xC1 = Á).
        let line = b"01000|San \xc1ngel|COLONIA|ALVARO OBREGON|CDMX|CDMX|01001|09|01001||09|010|0001|Urbano|01\n";
        std::fs::write(&path, line).unwrap();

        let (encoding, rows) = collect_rows(&path).await.unwrap();
        assert_eq!(encoding, Encoding::Windows1252);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].row[1].as_deref(), Some("San Ángel"));
    }

    #[tokio::test]
    async fn streams_file_without_trailing_newline() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.txt");
        std::fs::write(&path, valid_line()).unwrap();

        let (_, rows) = collect_rows(&path).await.unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].row[0].as_deref(), Some("01000"));
    }
}