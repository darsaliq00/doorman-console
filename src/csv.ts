// Spreadsheet downloads (CSV): made in the browser from what the page shows.

type Cell = string | number | null | undefined;

const cell = (v: Cell) => {
  if (v == null) return '';
  const s = String(v);
  // Quote when needed, and keep spreadsheets from running text as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
};

export function downloadCsv(name: string, head: string[], rows: Cell[][]) {
  const text = [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  // A byte-order mark so Excel reads the names' accents right.
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const isoDay = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);
