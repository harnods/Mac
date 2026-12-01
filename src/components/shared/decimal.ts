/** Keep only digits and one "." or "," separator (digits only when `integer`). */
export function cleanDecimal(raw: string, integer = false): string {
  let v = integer ? raw.replace(/[^\d]/g, "") : raw.replace(/[^\d.,]/g, "");
  if (!integer) {
    // Collapse to a single decimal separator (first one wins)
    const firstSep = v.search(/[.,]/);
    if (firstSep !== -1) {
      const head = v.slice(0, firstSep + 1);
      const tail = v.slice(firstSep + 1).replace(/[.,]/g, "");
      v = head + tail;
    }
  }
  return v;
}

