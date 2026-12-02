/** A wa.me chat link for an Indonesian phone number (a leading 0 becomes 62). */
export function waLink(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}`;
}
