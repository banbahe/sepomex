SET client_encoding = 'UTF8';
CREATE TABLE IF NOT EXISTS postal_codes (
  id                SERIAL PRIMARY KEY,
  d_codigo          VARCHAR(5)   NOT NULL,
  d_asenta          VARCHAR(255) NOT NULL,
  d_tipo_asenta     VARCHAR(100),
  d_mnpio           VARCHAR(100),
  d_estado          VARCHAR(100),
  d_ciudad          VARCHAR(100),
  d_cp              VARCHAR(5),
  c_estado          VARCHAR(2),
  c_oficina         VARCHAR(5),
  c_cp              VARCHAR(5),
  c_tipo_asenta     VARCHAR(2),
  c_mnpio           VARCHAR(3),
  id_asenta_cpcons  VARCHAR(4),
  d_zona            VARCHAR(20),
  c_cve_ciudad      VARCHAR(2),
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pc_codigo       ON postal_codes (d_codigo);
CREATE INDEX IF NOT EXISTS idx_pc_mnpio        ON postal_codes (c_mnpio);
CREATE INDEX IF NOT EXISTS idx_pc_estado       ON postal_codes (c_estado);
CREATE INDEX IF NOT EXISTS idx_pc_asenta_cons  ON postal_codes (id_asenta_cpcons);