//! Configuración del ETL leída de variables de entorno (equivalente a `src/config.js`).

use std::env;
use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct PgConfig {
    pub host: String,
    pub port: u16,
    pub user: String,
    pub password: String,
    pub database: String,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub pg: PgConfig,
    pub redis_url: String,
    pub input_file: PathBuf,
    pub batch_size: usize,
    pub log_level: String,
}

fn env_or(key: &str, default: &str) -> String {
    match env::var(key) {
        Ok(v) if !v.is_empty() => v,
        _ => default.to_string(),
    }
}

impl Config {
    /// Construye la configuración desde el entorno con los mismos defaults
    /// que el ETL original en Node.js.
    pub fn from_env() -> Self {
        Self {
            pg: PgConfig {
                host: env_or("PGHOST", "localhost"),
                port: env_or("PGPORT", "5432").parse().unwrap_or(5432),
                user: env_or("PGUSER", "user_etl"),
                password: env_or("PGPASSWORD", ""),
                database: env_or("PGDATABASE", "cpzipcode"),
            },
            redis_url: env_or("REDIS_URL", "redis://localhost:6379"),
            input_file: PathBuf::from(env_or("INPUT_FILE", "./data/cpdescarga.txt")),
            batch_size: env_or("BATCH_SIZE", "500").parse().unwrap_or(500),
            log_level: env_or("LOG_LEVEL", "info"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Un solo test: las variables de entorno son estado global compartido
    // y los tests corren en paralelo.
    #[test]
    fn defaults_and_overrides() {
        const KEYS: [&str; 9] = [
            "PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "REDIS_URL", "INPUT_FILE",
            "BATCH_SIZE", "LOG_LEVEL",
        ];
        for k in KEYS {
            env::remove_var(k);
        }

        let cfg = Config::from_env();
        assert_eq!(cfg.pg.host, "localhost");
        assert_eq!(cfg.pg.port, 5432);
        assert_eq!(cfg.pg.user, "user_etl");
        assert_eq!(cfg.pg.password, "");
        assert_eq!(cfg.pg.database, "cpzipcode");
        assert_eq!(cfg.redis_url, "redis://localhost:6379");
        assert_eq!(cfg.input_file, PathBuf::from("./data/cpdescarga.txt"));
        assert_eq!(cfg.batch_size, 500);
        assert_eq!(cfg.log_level, "info");

        env::set_var("PGHOST", "db");
        env::set_var("PGPORT", "6543");
        env::set_var("BATCH_SIZE", "10");
        env::set_var("LOG_LEVEL", "debug");
        let cfg = Config::from_env();
        assert_eq!(cfg.pg.host, "db");
        assert_eq!(cfg.pg.port, 6543);
        assert_eq!(cfg.batch_size, 10);
        assert_eq!(cfg.log_level, "debug");

        for k in KEYS {
            env::remove_var(k);
        }
    }
}