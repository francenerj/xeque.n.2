/**
 * Gera payload EMVCo BR Code (PIX Copia e Cola) válido com CRC16-CCITT.
 * Usado para o modo mock realista e como base de preview em desenvolvimento.
 */
function emvField(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function sanitizeAscii(text: string, maxLen: number): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function buildPixBrCode(params: {
  pixKey: string;
  merchantName?: string;
  merchantCity?: string;
  amountCents: number;
  txId: string;
}): string {
  const merchantAccount =
    emvField("00", "br.gov.bcb.pix") + emvField("01", params.pixKey.trim());

  const amount = (params.amountCents / 100).toFixed(2);
  const safeName = sanitizeAscii(params.merchantName ?? "XEQUE2 XADREZ", 25) || "XEQUE2";
  const safeCity = sanitizeAscii(params.merchantCity ?? "SAO PAULO", 15) || "SAO PAULO";
  const safeTxId = params.txId.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "XEQUE2MOCK";

  const payloadWithoutCrc =
    emvField("00", "01") + // Payload Format Indicator
    emvField("01", "12") + // Point of Initiation Method (dinâmico)
    emvField("26", merchantAccount) +
    emvField("52", "0000") + // MCC
    emvField("53", "986") + // Moeda BRL
    emvField("54", amount) +
    emvField("58", "BR") +
    emvField("59", safeName) +
    emvField("60", safeCity) +
    emvField("62", emvField("05", safeTxId)) +
    "6304";

  return payloadWithoutCrc + crc16Ccitt(payloadWithoutCrc);
}
