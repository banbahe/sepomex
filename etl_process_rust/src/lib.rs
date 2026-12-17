//! Migración a Rust del ETL del catálogo SEPOMEX (`etl_process` en Node.js).
//!
//! Pipeline: parseo en streaming de `cpdescarga.txt` (pipe-delimited,
//! UTF-8 o Windows-1252) → inserción por lotes en PostgreSQL →
//! almacenamiento de registros JSON en Redis con TTL de 30 días.

pub mod config;
pub mod db;
pub mod encoding;
pub mod error;
pub mod etl;
pub mod logger;
pub mod parser;
pub mod redis;
pub mod redis_store;

pub use config::Config;
pub use error::{EtlError, Result};