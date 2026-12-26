// Last month through eleven months ahead, as YYYYMM.
export function months(now = new Date()) {
  return Array.from({ length: 13 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 + i, 1));
    return d.toISOString().slice(0, 7).replace('-', '');
  });
}
