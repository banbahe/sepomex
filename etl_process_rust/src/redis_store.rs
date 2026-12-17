//! Almacén de registros en Redis (equivalente a `src/redis-store.js`).
//!
//! Cada fila se guarda como JSON con TTL de 30 días bajo la llave
//! `cp:record:{d_codigo}:{id_asenta_cpcons}` y se indexa en el set `cp:index`.

use redis::aio::MultiplexedConnection;
use serde_json::{Map, Value};
use tracing::error;

use crate::encoding::normalize_text;
use crate::error::Result;
use crate::parser::Row;

pub const RECORD_TTL_SEC: i64 = 30 * 24 * 60 * 60; // 30 días = 2_592_000 s
pub const RECORD_PREFIX: &str = "cp:record:";
pub const INDEX_KEY: &str = "cp:index";

pub const COLUMNS: [&str; 15] = [
    "d_codigo",
    "d_asenta",
    "d_tipo_asenta",
    "D_mnpio",
    "d_estado",
    "d_ciudad",
    "d_CP",
    "c_estado",
    "c_oficina",
    "c_CP",
    "c_tipo_asenta",
    "c_mnpio",
    "id_asenta_cpcons",
    "d_zona",
    "c_cve_ciudad",
];

/// Llave del registro: `cp:record:{d_codigo}:{id_asenta_cpcons}` (normalizados).
pub fn record_key(row: &Row) -> String {
    let d_codigo = row[0].as_deref().map(normalize_text).unwrap_or_default();
    let id_asenta = row[12].as_deref().map(normalize_text).unwrap_or_default();
    format!("{RECORD_PREFIX}{d_codigo}:{id_asenta}")
}

/// Serializa la fila a JSON con las 15 columnas en orden (como `JSON.stringify`).
pub fn row_to_json(row: &Row) -> String {
    let mut map = Map::new();
    for (i, col) in COLUMNS.iter().enumerate() {
        let value = match row[i].as_deref() {
            Some(v) => Value::String(normalize_text(v).into_owned()),
            None => Value::Null,
        };
        map.insert(col.to_string(), value);
    }
    serde_json::to_string(&Value::Object(map)).expect("JSON siempre serializable")
}

/// Guarda un lote en Redis: SET (con TTL) + SADD por fila, y EXPIRE del índice.
///
/// Devuelve el número de filas almacenadas. Si algún comando del pipeline
/// falla, registra los primeros 5 errores y propaga el primero.
pub async fn store_batch(conn: &mut MultiplexedConnection, rows: &[Row]) -> Result<usize> {
    if rows.is_empty() {
        return Ok(0);
    }

    let mut pipe = redis::pipe();
    for row in rows {
        let key = record_key(row);
        let json = row_to_json(row);
        pipe.cmd("SET")
            .arg(&key)
            .arg(&json)
            .arg("EX")
            .arg(RECORD_TTL_SEC);
        let mut sadd = redis::cmd("SADD");
        sadd.arg(INDEX_KEY).arg(&key);
        pipe.add_command(sadd);
    }
    let mut expire = redis::cmd("EXPIRE");
    expire.arg(INDEX_KEY).arg(RECORD_TTL_SEC);
    pipe.add_command(expire);

    // redis-rs propaga el primer error del pipeline (equivalente a lanzar
    // `errors[0]` en el pipeline de Node).
    let _: Vec<redis::Value> = pipe.query_async(conn).await.map_err(|e| {
        error!(error = %e, batch = rows.len(), "redis pipeline errors");
        e
    })?;
    Ok(rows.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_row() -> Row {
        let mut row: Row = Default::default();
        row[0] = Some("01000".into());
        row[1] = Some("LOMBARDIA".into());
        row[3] = Some("ALVARO OBREGON".into());
        row[9] = None; // c_CP vacío → null
        row[12] = Some("001".into());
        row
    }

    #[test]
    fn builds_record_key() {
        assert_eq!(record_key(&sample_row()), "cp:record:01000:001");
    }

    #[test]
    fn record_key_normalizes_values() {
        let mut row = sample_row();
        row[0] = Some("\u{FEFF}01000".into());
        row[12] = Some("00\u{0144}".into()); // ń → ñ
        assert_eq!(record_key(&row), "cp:record:01000:00\u{00f1}");
    }

    #[test]
    fn json_has_all_columns_in_order() {
        let json = row_to_json(&sample_row());
        let parsed: serde_json::Value = serde_json::from_str(&json).unwrap();
        let obj = parsed.as_object().unwrap();
        assert_eq!(obj.len(), 15);
        let keys: Vec<&str> = obj.keys().map(|k| k.as_str()).collect();
        assert_eq!(keys, COLUMNS);
        assert_eq!(obj["d_codigo"], "01000");
        assert_eq!(obj["c_CP"], Value::Null);
        assert_eq!(obj["id_asenta_cpcons"], "001");
    }

    #[test]
    fn ttl_is_30_days() {
        assert_eq!(RECORD_TTL_SEC, 2_592_000);
    }
}