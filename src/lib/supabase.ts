import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://patmdzbmalujrssxtlhn.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhdG1kemJtYWx1anJzc3h0bGhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyNjIzMTIsImV4cCI6MjEwMDgzODMxMn0.WIkNXmkbF92qRgYXd74duvKcsLEPMPgLz5IJ64JDBgc';

// -------------------- Modo demo --------------------

export const DEMO_MODE_KEY = 'isDemoMode';

export function isDemoMode(): boolean {
  return localStorage.getItem(DEMO_MODE_KEY) === 'true';
}

export function enterDemoMode() {
  localStorage.setItem(DEMO_MODE_KEY, 'true');
}

export function exitDemoMode() {
  localStorage.removeItem(DEMO_MODE_KEY);
  demoOverlay.clear();
}

type Row = Record<string, unknown>;

interface TableOverlay {
  inserts: Row[];
  updates: Map<string, Row>;
  deleted: Set<string>;
}

const demoOverlay = new Map<string, TableOverlay>();

function getOverlay(table: string): TableOverlay {
  let t = demoOverlay.get(table);
  if (!t) {
    t = { inserts: [], updates: new Map(), deleted: new Set() };
    demoOverlay.set(table, t);
  }
  return t;
}

function rowId(row: Row): string | null {
  const v = (row as { id?: unknown })?.id;
  return v === undefined || v === null ? null : String(v);
}

function applyOverlay(table: string, rows: Row[]): Row[] {
  const t = demoOverlay.get(table);
  if (!t) return rows;
  let out = rows.filter((r) => !t.deleted.has(rowId(r) ?? ''));
  out = out.map((r) => {
    const id = rowId(r);
    return id !== null && t.updates.has(id) ? { ...r, ...t.updates.get(id) } : r;
  });
  return [...out, ...t.inserts];
}

async function resolveRows(table: string, query: string, headers: Record<string, string>): Promise<Row[]> {
  const res = await fetch(`${supabaseUrl}/rest/v1/${table}?${query}`, { headers });
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

// Interceptor: em modo demo, escritas não vão para o banco — ficam só em memória;
// leituras seguem normais com os dados do modo demo aplicados por cima.
const demoFetch: typeof fetch = async (input, init) => {
  const req = new Request(input as RequestInfo, init);
  const method = req.method.toUpperCase();
  const url = new URL(req.url);
  const restPath = url.pathname.split('/rest/v1/')[1] ?? '';

  if (!restPath || restPath.startsWith('rpc/')) return fetch(req);

  if (method === 'GET') {
    const res = await fetch(req);
    if (!isDemoMode()) return res;
    try {
      const rows: unknown = JSON.parse(await res.clone().text());
      if (!Array.isArray(rows)) return res;
      return jsonRes(applyOverlay(restPath, rows as Row[]));
    } catch {
      return res;
    }
  }

  if (!isDemoMode()) return fetch(req);

  const table = restPath;
  const headersObj = Object.fromEntries(req.headers.entries());
  const getHeaders: Record<string, string> = {};
  if (headersObj['apikey']) getHeaders.apikey = headersObj['apikey'];
  if (headersObj['authorization']) getHeaders.authorization = headersObj['authorization'];
  const query = url.search.startsWith('?') ? url.search.slice(1) : url.search;

  let bodyRows: Row[] = [];
  try {
    const parsed: unknown = JSON.parse(await req.text());
    bodyRows = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? [parsed] : [];
  } catch {
    bodyRows = [];
  }

  const t = getOverlay(table);

  if (method === 'POST') {
    const now = new Date().toISOString();
    const newRows = bodyRows.map((r, i) => ({ ...r, id: -(Date.now() + i), created_at: now }));
    t.inserts.push(...newRows);
    return jsonRes(newRows, 201);
  }

  const matched = await resolveRows(table, query, getHeaders);

  if (method === 'PATCH') {
    const patch = bodyRows[0] ?? {};
    matched.forEach((r) => {
      const id = rowId(r);
      if (id !== null) t.updates.set(id, { ...(t.updates.get(id) ?? {}), ...patch });
    });
    return jsonRes(matched.map((r) => ({ ...r, ...patch })));
  }

  if (method === 'DELETE') {
    matched.forEach((r) => {
      const id = rowId(r);
      if (id !== null) {
        t.deleted.add(id);
        t.inserts = t.inserts.filter((ins) => rowId(ins) !== id);
      }
    });
    return new Response(null, { status: 204 });
  }

  return jsonRes({ message: 'Operação não suportada no modo demo' }, 400);
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: demoFetch },
});
