/** A wa.me chat link for an Indonesian phone number: a leading 0 becomes 62,
 *  and a number typed without it ("812…") gets the 62 too. */
export function waLink(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "").replace(/^0/, "62").replace(/^8/, "628");
  return `https://wa.me/${digits}`;
}
