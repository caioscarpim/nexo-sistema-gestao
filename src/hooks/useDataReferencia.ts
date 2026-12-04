import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * Data de referência do app, carregada uma única vez (módulo compartilha o valor).
 * Para voltar a usar a data real do sistema com dados reais, basta trocar
 * fetchReferencia para retornar new Date().
 */

let cached: string | null = null;
let inflight: Promise<string | null> | null = null;

async function fetchReferencia(): Promise<string | null> {
  if (cached) return cached;
  if (!inflight) {
    inflight = supabase
      .from('vw_data_referencia')
      .select('hoje')
      .limit(1)
      .then(({ data, error }) => {
        if (error || !data || data.length === 0) {
          console.error('Erro ao buscar data de referência:', error?.message ?? 'view vazia');
          return null;
        }
        const v = data[0]?.hoje;
        cached = typeof v === 'string' ? v.slice(0, 10) : null;
        return cached;
      })
      .catch(() => {
        return null as string | null;
      });
  }
  return inflight;
}

export function useDataReferencia(): { dataReferencia: string | null; loading: boolean } {
  const [dataReferencia, setDataReferencia] = useState<string | null>(cached);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let alive = true;
    fetchReferencia().then((v) => {
      if (!alive) return;
      setDataReferencia(v);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  return { dataReferencia, loading };
}

/** Fallback: data de hoje (America/Sao_Paulo) quando a view não responder. */
export function hojeSaoPaulo(): string {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit', hour12: false,
  });
  const parts = fmt.formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Retorna a data de referência como YYYY-MM-DD; cai para hoje se a view falhar. */
export function resolveDataReferencia(v: string | null): string {
  return v ?? hojeSaoPaulo();
}
