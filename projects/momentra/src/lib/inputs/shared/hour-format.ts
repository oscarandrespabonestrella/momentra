/** Input transform for `hourFormat`, so the plain attribute (`hourFormat="24"`) works like the binding. */
export function hourFormatAttribute(value: 12 | 24 | '12' | '24' | null | undefined): 12 | 24 | undefined {
  const hours = Number(value);
  return hours === 12 || hours === 24 ? hours : undefined;
}
