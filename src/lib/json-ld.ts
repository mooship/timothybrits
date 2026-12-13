/**
Serialises a JSON-LD object for an inline `<script type="application/ld+json">`.
`JSON.stringify` leaves `<` alone, so a value containing `</script>` would end
the element early. Writing `<` as `\u003c` keeps the JSON equal when parsed.
*/
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
