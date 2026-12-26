export type GiftNote = {
  from: string;
  message: string;
};

export type ParsedOrderNote = {
  gift: GiftNote | null;
  note: string;
};

const MAX_ORDER_NOTE_LENGTH = 300;
const GIFT_PREFIX_RE = /^\[KADO\|Dari:([^\]]*)\]\s*(.*)$/;

function cleanInline(value: string, maxLength: number): string {
  return value
    .replace(/[\r\n|[\]]+/g, " ")
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

// Serializes an optional gift greeting card into the existing 300-char orders.customer_note column.
export function encodeGiftNote(
  gift: GiftNote | null | undefined,
  extraNote = "",
): string {
  const cleanExtra = cleanInline(extraNote, 200);
  const cleanMessage = gift ? cleanInline(gift.message, 180) : "";
  if (!cleanMessage) {
    return cleanExtra.slice(0, MAX_ORDER_NOTE_LENGTH);
  }
  const cleanFrom = cleanInline(gift?.from || "", 50) || "Pengirim";
  const prefix = `[KADO|Dari:${cleanFrom}] `;
  const extraBlock = cleanExtra ? ` | Catatan: ${cleanExtra}` : "";
  const maxMessageSpace = Math.max(
    1,
    MAX_ORDER_NOTE_LENGTH - prefix.length - extraBlock.length,
  );
  const fittedMessage = cleanMessage.slice(0, maxMessageSpace).trim();
  const combined = `${prefix}${fittedMessage}${extraBlock}`;
  return combined.slice(0, MAX_ORDER_NOTE_LENGTH);
}

export function parseOrderNote(raw?: string | null): ParsedOrderNote {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { gift: null, note: "" };
  const match = trimmed.match(GIFT_PREFIX_RE);
  if (!match) {
    return { gift: null, note: trimmed };
  }
  const from = match[1].trim() || "Pengirim";
  const rest = match[2].trim();
  const sepIndex = rest.indexOf(" | Catatan: ");
  if (sepIndex >= 0) {
    const message = rest.slice(0, sepIndex).trim();
    const note = rest.slice(sepIndex + " | Catatan: ".length).trim();
    return {
      gift: message ? { from, message } : null,
      note,
    };
  }
  return {
    gift: rest ? { from, message: rest } : null,
    note: "",
  };
}
