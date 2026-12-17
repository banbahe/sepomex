'use client';
import type { PostalCode } from '@/lib/types';

interface Props {
  rows: PostalCode[];
  loading: boolean;
  onEdit: (r: PostalCode) => void;
  onDelete: (r: PostalCode) => void;
}

export function ResultsTable({ rows, loading, onEdit, onDelete }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border border-neutral-800 p-12 text-center text-neutral-500">
        Cargando…
      </div>
    );
  }
  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-800 p-12 text-center text-neutral-500">
        Sin resultados. Busca un código postal o lista todos.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-800">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-neutral-800 bg-neutral-900">
            <tr className="text-left text-xs uppercase tracking-wider text-neutral-400">
              <th className="px-3 py-2.5 font-medium">#</th>
              <th className="px-3 py-2.5 font-medium">CP</th>
              <th className="px-3 py-2.5 font-medium">Asentamiento</th>
              <th className="px-3 py-2.5 font-medium">Tipo</th>
              <th className="px-3 py-2.5 font-medium">Municipio</th>
              <th className="px-3 py-2.5 font-medium">Estado</th>
              <th className="px-3 py-2.5 font-medium">Zona</th>
              <th className="px-3 py-2.5 text-right font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-b border-neutral-900 transition last:border-0 hover:bg-neutral-900/50"
              >
                <td className="px-3 py-2.5 font-mono text-neutral-500">{r.id}</td>
                <td className="px-3 py-2.5 font-mono text-emerald-400">
                  {r.d_codigo}
                </td>
                <td className="px-3 py-2.5 text-neutral-100">{r.d_asenta}</td>
                <td className="px-3 py-2.5 text-neutral-400">
                  {r.d_tipo_asenta}
                </td>
                <td className="px-3 py-2.5 text-neutral-300">{r.D_mnpio}</td>
                <td className="px-3 py-2.5 text-neutral-300">{r.d_estado}</td>
                <td className="px-3 py-2.5">
                  <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300">
                    {r.d_zona}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right">
                  <button
                    onClick={() => onEdit(r)}
                    className="mr-1.5 rounded bg-blue-600/20 px-2 py-1 text-xs text-blue-300 transition hover:bg-blue-600/40"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => onDelete(r)}
                    className="rounded bg-red-600/20 px-2 py-1 text-xs text-red-300 transition hover:bg-red-600/40"
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}