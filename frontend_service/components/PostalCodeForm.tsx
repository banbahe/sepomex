'use client';
import { useState } from 'react';
import type { PostalCode, PostalCodeInput } from '@/lib/types';

interface Props {
  initial: PostalCode | null;
  onSubmit: (data: PostalCodeInput) => Promise<void>;
  onCancel: () => void;
}

const FORM_FIELDS: (keyof PostalCodeInput)[] = [
  'd_codigo',
  'd_asenta',
  'd_tipo_asenta',
  'D_mnpio',
  'd_estado',
  'd_ciudad',
  'd_CP',
  'c_estado',
  'c_oficina',
  'c_CP',
  'c_tipo_asenta',
  'c_mnpio',
  'id_asenta_cpcons',
  'd_zona',
  'c_cve_ciudad',
];

type FormState = Record<keyof PostalCodeInput, string>;

function emptyForm(): FormState {
  return Object.fromEntries(FORM_FIELDS.map((f) => [f, ''])) as FormState;
}

function fromPostalCode(p: PostalCode): FormState {
  const s = emptyForm();
  for (const f of FORM_FIELDS) {
    const v = (p as unknown as Record<string, unknown>)[f];
    s[f] = v == null ? '' : String(v);
  }
  return s;
}

export function PostalCodeForm({ initial, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<FormState>(() =>
    initial ? fromPostalCode(initial) : emptyForm()
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const set =
    (k: keyof PostalCodeInput) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!/^\d{5}$/.test(form.d_codigo)) {
      setErr('d_codigo debe tener 5 dígitos');
      return;
    }
    if (!form.d_asenta.trim()) {
      setErr('d_asenta es requerido');
      return;
    }

    setBusy(true);
    try {
      const payload: Record<string, string | null> = {};
      for (const f of FORM_FIELDS) {
        const v = form[f];
        payload[f] = v === '' ? null : v;
      }
      await onSubmit(payload as unknown as PostalCodeInput);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <Section title="Obligatorios">
        <Field
          label="Código postal *"
          value={form.d_codigo}
          onChange={set('d_codigo')}
          placeholder="01000"
          maxLength={5}
          mono
        />
        <Field
          label="Asentamiento *"
          value={form.d_asenta}
          onChange={set('d_asenta')}
          placeholder="San Ángel"
        />
      </Section>

      <Section title="Clasificación">
        <Field
          label="Tipo de asentamiento"
          value={form.d_tipo_asenta}
          onChange={set('d_tipo_asenta')}
          placeholder="Colonia"
        />
        <Field
          label="Zona"
          value={form.d_zona}
          onChange={set('d_zona')}
          placeholder="Urbano"
        />
        <Field
          label="c_tipo_asenta"
          value={form.c_tipo_asenta}
          onChange={set('c_tipo_asenta')}
          placeholder="09"
        />
      </Section>

      <Section title="Ubicación">
        <Field
          label="Municipio"
          value={form.D_mnpio}
          onChange={set('D_mnpio')}
          placeholder="Álvaro Obregón"
        />
        <Field
          label="Estado"
          value={form.d_estado}
          onChange={set('d_estado')}
          placeholder="Ciudad de México"
        />
        <Field
          label="Ciudad"
          value={form.d_ciudad}
          onChange={set('d_ciudad')}
          placeholder="Ciudad de México"
        />
        <Field
          label="c_mnpio"
          value={form.c_mnpio}
          onChange={set('c_mnpio')}
          placeholder="010"
        />
        <Field
          label="c_estado"
          value={form.c_estado}
          onChange={set('c_estado')}
          placeholder="09"
        />
      </Section>

      <Section title="Códigos internos">
        <Field
          label="d_CP"
          value={form.d_CP}
          onChange={set('d_CP')}
          placeholder="01001"
        />
        <Field
          label="c_oficina"
          value={form.c_oficina}
          onChange={set('c_oficina')}
          placeholder="01001"
        />
        <Field
          label="c_CP"
          value={form.c_CP}
          onChange={set('c_CP')}
          placeholder="(opcional)"
        />
        <Field
          label="id_asenta_cpcons"
          value={form.id_asenta_cpcons}
          onChange={set('id_asenta_cpcons')}
          placeholder="0001"
        />
        <Field
          label="c_cve_ciudad"
          value={form.c_cve_ciudad}
          onChange={set('c_cve_ciudad')}
          placeholder="01"
        />
      </Section>

      {err && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-400">
          {err}
        </div>
      )}

      <div className="flex justify-end gap-2 border-t border-neutral-800 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg bg-neutral-800 px-4 py-2 text-sm text-neutral-200 transition hover:bg-neutral-700"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Guardando…' : initial ? 'Actualizar' : 'Crear'}
        </button>
      </div>
    </form>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
        {title}
      </legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  mono,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  maxLength?: number;
  mono?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-neutral-400">{label}</span>
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        className={`w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 placeholder-neutral-600 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
          mono ? 'font-mono' : ''
        }`}
      />
    </label>
  );
}