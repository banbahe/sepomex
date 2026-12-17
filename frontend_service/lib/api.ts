import type {
  CodigoResponse,
  ListResponse,
  PostalCode,
  PostalCodeInput,
} from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const msg =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export interface ListParams {
  limit?: number;
  offset?: number;
  estado?: string;
  mnpio?: string;
  asenta?: string;
}

export const api = {
  getByCodigo: (codigo: string) =>
    request<CodigoResponse>(`/api/postal-codes/${codigo}`),

  list: (params: ListParams = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    }
    return request<ListResponse>(`/api/postal-codes?${qs.toString()}`);
  },

  create: (data: PostalCodeInput) =>
    request<PostalCode>("/api/postal-codes", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<PostalCodeInput>) =>
    request<PostalCode>(`/api/postal-codes/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  remove: (id: number) =>
    request<void>(`/api/postal-codes/${id}`, { method: "DELETE" }),
};
