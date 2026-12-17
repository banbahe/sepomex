//! Conexión a Redis (equivalente a `src/redis.js`).

use redis::aio::MultiplexedConnection;
use redis::Client as RedisClient;

use crate::error::Result;

/// Abre una conexión multiplexada a Redis.
pub async fn connect(url: &str) -> Result<MultiplexedConnection> {
    let client = RedisClient::open(url)?;
    let conn = client.get_multiplexed_tokio_connection().await?;
    Ok(conn)
}