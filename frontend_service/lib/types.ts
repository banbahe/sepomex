export interface PostalCode {
  id: number;
  d_codigo: string;
  d_asenta: string;
  d_tipo_asenta: string | null;
  D_mnpio: string | null;
  d_estado: string | null;
  d_ciudad: string | null;
  d_CP: string | null;
  c_estado: string | null;
  c_oficina: string | null;
  c_CP: string | null;
  c_tipo_asenta: string | null;
  c_mnpio: string | null;
  id_asenta_cpcons: string | null;
  d_zona: string | null;
  c_cve_ciudad: string | null;
  created_at?: string;
}

export interface PostalCodeInput {
  d_codigo: string;
  d_asenta: string;
  d_tipo_asenta?: string | null;
  D_mnpio?: string | null;
  d_estado?: string | null;
  d_ciudad?: string | null;
  d_CP?: string | null;
  c_estado?: string | null;
  c_oficina?: string | null;
  c_CP?: string | null;
  c_tipo_asenta?: string | null;
  c_mnpio?: string | null;
  id_asenta_cpcons?: string | null;
  d_zona?: string | null;
  c_cve_ciudad?: string | null;
}

export interface CodigoResponse {
  codigo: string;
  total: number;
  source: "cache" | "db";
  data: PostalCode[];
}

export interface ListResponse {
  total: number;
  limit: number;
  offset: number;
  data: PostalCode[];
}
