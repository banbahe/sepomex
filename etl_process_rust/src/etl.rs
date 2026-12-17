//! Orquestación del ETL (equivalente a `src/etl.js`).
//!
//! Lee el archivo fuente en streaming, inserta lotes en PostgreSQL
//! (transacción BEGIN/INSERT/COMMIT por lote) y los almacena como JSON
//! en Redis con TTL de 30 días.

use std::time::Instant;

use tokio_postgres::Client;
use tracing::{info, warn};

use crate::config::Config;
use crate::encoding::normalize_text;
use crate::error::Result;
use crate::parser::{open_row_stream, Row};
use crate::redis::connect as redis_connect;
use crate::redis_store::{store_batch, RECORD_TTL_SEC};
use crate::db::connect as pg_connect;

pub const COLUMNS: [&str; 15] = crate::redis_store::COLUMNS;
pub const PROGRESS_KEY: &str = "etl:cpdescarga:progress";
pub const STATUS_KEY: &str = "etl:cpdescarga:status";
pub const TTL_META: i64 = RECORD_TTL_SEC;

/// Estadísticas finales del ETL (equivalente al objeto retornado por `run()`).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct EtlStats {
    pub processed: usize,
    pub inserted: usize,
    pub redis_keys: usize,
    pub skipped: usize,
    pub duration_ms: u128,
}

/// Construye el INSERT parametrizado para un lote.
///
/// Devuelve `(sql, params)` o `None` si el lote está vacío.
/// Cada valor se normaliza (BOM, ń/Ń → ñ/Ñ) igual que `sanitizeRow` en JS.
pub fn build_insert_sql(rows: &[Row]) -> Option<(String, Vec<Option<String>>)> {
    if rows.is_empty() {
        return None;
    }
    let mut values: Vec<Option<String>> = Vec::with_capacity(rows.len() * 15);
    let mut placeholders: Vec<String> = Vec::with_capacity(rows.len());
    let mut idx = 1usize;
    for row in rows {
        let mut ph = Vec::with_capacity(15);
        for i in 0..15 {
            ph.push(format!("${idx}"));
            idx += 1;
            values.push(row[i].as_deref().map(normalize_text).map(|c| c.into_owned()));
        }
        placeholders.push(format!("({})", ph.join(",")));
    }
    let sql = format!(
        "INSERT INTO postal_codes ({}) VALUES {}",
        COLUMNS.join(","),
        placeholders.join(",")
    );
    Some((sql, values))
}

/// Inserta un lote en PostgreSQL dentro de la conexión/transaction dada.
///
/// No hace nada si el lote está vacío (equivalente a `insertBatch` en JS).
pub async fn insert_batch<Q>(client: &Q, rows: &[Row]) -> Result<()>
where
    Q: tokio_postgres::GenericClient,
{
    let Some((sql, values)) = build_insert_sql(rows) else {
        return Ok(());
    };
    let stmt = client.prepare(&sql).await?;
    // Option<String> implementa ToSql: None se envía como NULL.
    let refs: Vec<&(dyn tokio_postgres::types::ToSql + Sync)> = values
        .iter()
        .map(|v| v as &(dyn tokio_postgres::types::ToSql + Sync))
        .collect();
    client.query(&stmt, &refs).await?;
    Ok(())
}


/// SET con TTL (equivalente a `redis.set(key, value, "EX", TTL)`).
async fn set_with_ttl(
    conn: &mut redis::aio::MultiplexedConnection,
    key: &str,
    value: &str,
) -> Result<()> {
    redis::cmd("SET")
        .arg(key)
        .arg(value)
        .arg("EX")
        .arg(TTL_META)
        .query_async::<()>(conn)
        .await?;
    Ok(())
}

/// Ejecuta el ETL completo.
pub async fn run(config: &Config) -> Result<EtlStats> {
    let started = Instant::now();
    info!(
        file = %config.input_file.display(),
        batch_size = config.batch_size,
        redis_ttl_sec = TTL_META,
        "ETL start"
    );

    let mut redis_conn = redis_connect(&config.redis_url).await?;
    set_with_ttl(&mut redis_conn, STATUS_KEY, "running").await?;
    set_with_ttl(&mut redis_conn, PROGRESS_KEY, "0").await?;

    let mut client = pg_connect(&config.pg).await?;

    let result = run_inner(config, &mut client, &mut redis_conn, started).await;
    match result {
        Ok(stats) => Ok(stats),
        Err(e) => {
            let _ = set_with_ttl(&mut redis_conn, STATUS_KEY, "error").await;
            Err(e)
        }
    }
}

async fn run_inner(
    config: &Config,
    client: &mut Client,
    redis_conn: &mut redis::aio::MultiplexedConnection,
    started: Instant,
) -> Result<EtlStats> {
    // Garantiza UTF-8 en la sesión de Postgres
    client.simple_query("SET client_encoding TO 'UTF8'").await?;

    let mut stats = EtlStats::default();
    let mut batch: Vec<Row> = Vec::new();
    let mut detected = false;

    // Limpia datos previos (equivalente a TRUNCATE ... RESTART IDENTITY)
    client
        .batch_execute("TRUNCATE TABLE postal_codes RESTART IDENTITY")
        .await?;

    let mut stream = open_row_stream(&config.input_file).await?;
    while let Some(event) = stream.next_event().await {
        let event = event?;
        if !detected {
            detected = true;
            info!(detected_encoding = event.encoding.as_str(), "source file encoding detected");
        }
        batch.push(event.row);

        if batch.len() >= config.batch_size {
            flush(client, redis_conn, &mut batch, &mut stats).await?;
            if stats.processed % (config.batch_size * 10) == 0 {
                info!(
                    processed = stats.processed,
                    inserted = stats.inserted,
                    redis_keys = stats.redis_keys,
                    "progress"
                );
            }
        }
    }
    flush(client, redis_conn, &mut batch, &mut stats).await?;

    // Advertencia si quedaron registros con U+FFFD
    let row = client
        .query_one(
            "SELECT COUNT(*)::int AS n FROM postal_codes \
             WHERE d_asenta LIKE '%\u{FFFD}%' \
                OR D_mnpio LIKE '%\u{FFFD}%' \
                OR d_estado LIKE '%\u{FFFD}%' \
                OR d_ciudad LIKE '%\u{FFFD}%'",
            &[],
        )
        .await?;
    let bad: i32 = row.get("n");
    if bad > 0 {
        warn!(rows_with_replacement_char = bad, "U+FFFD detected in Postgres");
    }

    stats.duration_ms = started.elapsed().as_millis();
    set_with_ttl(redis_conn, STATUS_KEY, "done").await?;
    info!(
        processed = stats.processed,
        inserted = stats.inserted,
        redis_keys = stats.redis_keys,
        skipped = stats.skipped,
        duration_ms = stats.duration_ms,
        "ETL complete"
    );
    Ok(stats)
}

/// Un flush: INSERT transaccional en Postgres + store en Redis + progreso.
async fn flush(
    client: &mut Client,
    redis_conn: &mut redis::aio::MultiplexedConnection,
    batch: &mut Vec<Row>,
    stats: &mut EtlStats,
) -> Result<()> {
    if batch.is_empty() {
        return Ok(());
    }

    // 1) PostgreSQL (fuente de verdad)
    let tx = client.transaction().await?;
    insert_batch(&tx, batch).await?;
    tx.commit().await?;
    stats.inserted += batch.len();

    // 2) Redis (JSON + TTL 30 días)
    store_batch(redis_conn, batch).await?;
    stats.redis_keys += batch.len();

    stats.processed += batch.len();
    set_with_ttl(redis_conn, PROGRESS_KEY, &stats.processed.to_string()).await?;
    batch.clear();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_row(codigo: &str) -> Row {
        let mut row: Row = Default::default();
        row[0] = Some(codigo.into());
        row[1] = Some("A".into());
        row[2] = Some("Colonia".into());
        row[3] = Some("M".into());
        row[4] = Some("E".into());
        row[5] = Some("C".into());
        row[6] = Some("01001".into());
        row[7] = Some("09".into());
        row[8] = Some("01001".into());
        row[9] = None;
        row[10] = Some("09".into());
        row[11] = Some("010".into());
        row[12] = Some("0001".into());
        row[13] = Some("Urbano".into());
        row[14] = Some("01".into());
        row
    }

    #[test]
    fn insert_sql_has_15n_params() {
        let rows = vec![sample_row("01000"), sample_row("01010")];
        let (sql, params) = build_insert_sql(&rows).unwrap();
        assert!(sql.contains("INSERT INTO postal_codes"));
        assert!(sql.contains("($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)"));
        assert!(sql.contains("($16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)"));
        assert_eq!(params.len(), 15 * rows.len());
        assert_eq!(params[0].as_deref(), Some("01000"));
        assert_eq!(params[15].as_deref(), Some("01010"));
        assert_eq!(params[9], None); // c_CP null
        assert_eq!(COLUMNS.len(), 15);
    }

    #[test]
    fn empty_batch_builds_nothing() {
        assert!(build_insert_sql(&[]).is_none());
    }

    #[test]
    fn values_are_normalized() {
        let mut row = sample_row("01000");
        row[1] = Some("\u{FEFF}A\u{0144}".into()); // BOM + ń
        let (_, params) = build_insert_sql(&[row]).unwrap();
        assert_eq!(params[1].as_deref(), Some("A\u{00f1}"));
    }

    #[test]
    fn single_row_sql_uses_first_fifteen_placeholders() {
        let (sql, _) = build_insert_sql(&[sample_row("01000")]).unwrap();
        assert!(sql.ends_with("($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)"));
    }
}