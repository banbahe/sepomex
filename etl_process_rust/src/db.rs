//! Conexión a PostgreSQL (equivalente a `src/db.js`).

use tokio_postgres::{Client, NoTls};
use tracing::warn;

use crate::config::PgConfig;
use crate::error::Result;

/// Conecta a PostgreSQL y devuelve un `Client` listo para usar.
///
/// El manejo de la conexión subyacente se delega a una tarea de fondo
/// (equivalente al Pool de `pg` con `max: 5`).
pub async fn connect(pg: &PgConfig) -> Result<Client> {
    let mut opts = tokio_postgres::config::Config::new();
    opts.host(&pg.host)
        .port(pg.port)
        .user(&pg.user)
        .password(&pg.password)
        .dbname(&pg.database);

    let (client, connection) = opts.connect(NoTls).await?;
    tokio::spawn(async move {
        if let Err(e) = connection.await {
            warn!(err = %e, "conexión de PostgreSQL finalizada");
        }
    });
    Ok(client)
}