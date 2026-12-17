'use client';
import { useState } from 'react';

interface Props {
  onSearch: (codigo: string) => void;
  onListAll: () => void;
  onCreate: () => void;
  loading: boolean;
}

export function SearchBar({ onSearch, onListAll, onCreate, loading }: Props) {
  const [codigo, setCodigo] = useState('');

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label className="mb-1 block text-xs text-neutral-400">
          Buscar por código postal
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={codigo}
            onChange={(e) =>
              setCodigo(e.target.value.replace(/\D/g, '').slice(0, 5))
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' && codigo.length === 5) onSearch(codigo);
            }}
            placeholder="01000"
            maxLength={5}
            className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 font-mono text-sm text-neutral-100 placeholder-neutral-600 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
          <button
            onClick={() => codigo.length === 5 && onSearch(codigo)}
            disabled={codigo.length !== 5 || loading}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Buscar
          </button>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onListAll}
          disabled={loading}
          className="rounded-lg bg-neutral-800 px-4 py-2 text-sm text-neutral-200 transition hover:bg-neutral-700 disabled:opacity-50"
        >
          Listar todo
        </button>
        <button
          onClick={onCreate}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
        >
          + Nuevo
        </button>
      </div>
    </div>
  );
}