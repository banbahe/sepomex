//! Tipos de error compartidos del ETL.

#[derive(Debug, thiserror::Error)]
pub enum EtlError {
    #[error("error de E/S: {0}")]
    Io(#[from] std::io::Error),

    #[error("error de PostgreSQL: {0}")]
    Pg(#[from] tokio_postgres::Error),

    #[error("error de Redis: {0}")]
    Redis(#[from] redis::RedisError),

    #[error("{0}")]
    Other(String),
}

pub type Result<T> = std::result::Result<T, EtlError>;