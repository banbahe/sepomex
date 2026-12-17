'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { PostalCode, PostalCodeInput } from '@/lib/types';
import { Header } from './Header';
import { SearchBar } from './SearchBar';
import { ResultsTable } from './ResultsTable';
import { PostalCodeForm } from './PostalCodeForm';
import { Modal } from './Modal';
import { Toast, type ToastData } from './Toast';

type Mode = 'idle' | 'codigo' | 'list';

const PAGE_SIZE = 50;

export function PostalCodesManager() {
  const [rows, setRows] = useState<PostalCode[]>([]);
  const [mode, setMode] = useState<Mode>('idle');
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [source, setSource] = useState('');
  const [toast, setToast] = useState<ToastData | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PostalCode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PostalCode | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback(
    (kind: ToastData['kind'], msg: string) => setToast({ kind, msg }),
    []
  );

  const searchByCodigo = useCallback(
    async (codigo: string) => {
      setLoading(true);
      try {
        const res = await api.getByCodigo(codigo);
        setRows(res.data);
        setTotal(res.total);
        setSource(res.source);
        setMode('codigo');
      } catch (err: unknown) {
        setRows([]);
        setTotal(0);
        setMode('idle');
        notify('error', err instanceof Error ? err.message : 'Error al buscar');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  const loadList = useCallback(
    async (nextOffset = 0) => {
      setLoading(true);
      try {
        const res = await api.list({ limit: PAGE_SIZE, offset: nextOffset });
        setRows(res.data);
        setTotal(res.total);
        setOffset(nextOffset);
        setSource('db');
        setMode('list');
      } catch (err: unknown) {
        notify('error', err instanceof Error ? err.message : 'Error al listar');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  const onCreate = () => {
    setEditTarget(null);
    setFormOpen(true);
  };

  const onEdit = (row: PostalCode) => {
    setEditTarget(row);
    setFormOpen(true);
  };

  const handleSubmit = async (data: PostalCodeInput) => {
    if (editTarget) {
      await api.update(editTarget.id, data);
      notify('success', `Registro #${editTarget.id} actualizado`);
    } else {
      await api.create(data);
      notify('success', 'Registro creado');
    }
    setFormOpen(false);
    const targetCp = editTarget?.d_codigo ?? data.d_codigo;
    setEditTarget(null);
    if (mode === 'list') await loadList(offset);
    else if (mode === 'codigo') await searchByCodigo(targetCp);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.remove(deleteTarget.id);
      notify('success', `Registro #${deleteTarget.id} eliminado`);
      const cp = deleteTarget.d_codigo;
      setDeleteTarget(null);
      if (mode === 'list') await loadList(offset);
      else await searchByCodigo(cp);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <SearchBar
            onSearch={searchByCodigo}
            onListAll={() => loadList(0)}
            onCreate={onCreate}
            loading={loading}
          />

          {mode === 'codigo' && rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400">
              <span>
                Resultados para{' '}
                <span className="font-mono text-emerald-400">
                  {rows[0]?.d_codigo}
                </span>
              </span>
              <span>·</span>
              <span>
                {total} asentamiento{total !== 1 ? 's' : ''}
              </span>
              <span>·</span>
              <span
                className={`rounded px-1.5 py-0.5 text-xs ${
                  source === 'cache'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-blue-500/20 text-blue-400'
                }`}
              >
                {source === 'cache' ? '⚡ CACHÉ' : '🗄 DB'}
              </span>
            </div>
          )}

          {mode === 'list' && total > 0 && (
            <div className="text-sm text-neutral-400">
              Mostrando {offset + 1}–{Math.min(offset + rows.length, total)} de{' '}
              {total}
            </div>
          )}

          <ResultsTable
            rows={rows}
            loading={loading}
            onEdit={onEdit}
            onDelete={setDeleteTarget}
          />

          {mode === 'list' && total > PAGE_SIZE && (
            <Pagination
              total={total}
              limit={PAGE_SIZE}
              offset={offset}
              onChange={(o) => loadList(o)}
            />
          )}
        </div>
      </main>

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditTarget(null);
        }}
        title={editTarget ? `Editar registro #${editTarget.id}` : 'Nuevo registro'}
      >
        <PostalCodeForm
          initial={editTarget}
          onSubmit={handleSubmit}
          onCancel={() => {
            setFormOpen(false);
            setEditTarget(null);
          }}
        />
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Confirmar eliminación"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-neutral-300">
              ¿Eliminar el registro{' '}
              <span className="font-mono text-red-400">
                #{deleteTarget.id}
              </span>
              ?
            </p>
            <p className="text-sm text-neutral-500">
              {deleteTarget.d_asenta} · {deleteTarget.D_mnpio}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg bg-neutral-800 px-4 py-2 text-sm text-neutral-200 transition hover:bg-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={handleDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-500"
              >
                Eliminar
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} />
    </>
  );
}

function Pagination({
  total,
  limit,
  offset,
  onChange,
}: {
  total: number;
  limit: number;
  offset: number;
  onChange: (offset: number) => void;
}) {
  const page = Math.floor(offset / limit) + 1;
  const totalPages = Math.ceil(total / limit);
  return (
    <div className="flex items-center justify-between text-sm text-neutral-400">
      <div>
        Página {page} de {totalPages}
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onChange(Math.max(0, offset - limit))}
          disabled={offset === 0}
          className="rounded-lg bg-neutral-800 px-3 py-1.5 transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Anterior
        </button>
        <button
          onClick={() => onChange(offset + limit)}
          disabled={offset + limit >= total}
          className="rounded-lg bg-neutral-800 px-3 py-1.5 transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Siguiente →
        </button>
      </div>
    </div>
  );
}