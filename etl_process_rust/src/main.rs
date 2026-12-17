//! Punto de entrada del ETL (equivalente a `src/index.js`).

use etl_process_rust::{config::Config, etl, logger};

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();
    let config = Config::from_env();
    logger::init(&config.log_level);

    match etl::run(&config).await {
        Ok(_) => std::process::exit(0),
        Err(err) => {
            tracing::error!(err = %err, "fatal");
            std::process::exit(1);
        }
    }
}
