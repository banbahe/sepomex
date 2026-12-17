//! Logger JSON estructurado (equivalente a `src/logger.js` con pino).

use tracing_subscriber::{fmt, prelude::*, EnvFilter};

/// Inicializa el subscriber global con formato JSON y nivel configurable.
pub fn init(log_level: &str) {
    let filter = EnvFilter::try_new(log_level).unwrap_or_else(|_| EnvFilter::new("info"));
    tracing_subscriber::registry()
        .with(fmt::layer().json().with_target(false))
        .with(filter)
        .init();
}