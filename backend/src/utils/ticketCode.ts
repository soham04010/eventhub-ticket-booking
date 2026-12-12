import crypto from 'crypto';

/**
 * Unambiguous uppercase alphanumeric alphabet excluding easily confused characters (0, O, 1, I, L).
 */
export const TICKET_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export type TicketCodeGenerator = () => string;

function randomSegment(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const idx = crypto.randomInt(0, TICKET_CODE_ALPHABET.length);
    out += TICKET_CODE_ALPHABET[idx];
  }
  return out;
}

/**
 * Generates an unpredictable, human-readable ticket code formatted as EVT-XXXX-XXXX
 * using crypto.randomInt over an unambiguous character set.
 */
export function generateTicketCode(): string {
  return `EVT-${randomSegment(4)}-${randomSegment(4)}`;
}
