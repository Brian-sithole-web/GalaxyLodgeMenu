/**
 * Helper in src/components/auth.
 * The browser can place an email or password into the box without updating React.
 * The submit handler reads the input itself so that filled-in address is the one that is checked.
 */
export function readSubmittedField(form: HTMLFormElement, fieldName: string, fallbackValue: string): string {
  const field = form.elements.namedItem(fieldName);
  if (field instanceof HTMLInputElement && field.value) {
    return field.value;
  }
  return fallbackValue;
}
