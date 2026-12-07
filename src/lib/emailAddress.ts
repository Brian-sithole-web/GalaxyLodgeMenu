/**
 * Helper. A working address has a name, a domain, and a letter ending of at least two characters.
 * Incomplete addresses such as name@lodge or name@lodge.c stay out, so Yes can refuse them.
 */
export function isValidEmailAddress(emailAddress: string): boolean {
  const trimmedEmailAddress = emailAddress.trim();
  if (trimmedEmailAddress.length < 6 || trimmedEmailAddress.length > 254) {
    return false;
  }

  const addressMatch = /^([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)$/.exec(
    trimmedEmailAddress,
  );
  if (!addressMatch) {
    return false;
  }

  const localPart = addressMatch[1];
  const domain = addressMatch[2];
  if (localPart.startsWith(".") || localPart.endsWith(".") || localPart.includes("..")) {
    return false;
  }
  if (domain.includes("..")) {
    return false;
  }

  const ending = domain.slice(domain.lastIndexOf(".") + 1);
  return ending.length >= 2 && /^[a-zA-Z]+$/.test(ending);
}
