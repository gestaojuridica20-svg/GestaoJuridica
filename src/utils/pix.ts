/**
 * Utility to generate a Static PIX QR Code (BRCode)
 * Reference: https://www.bcb.gov.br/estabilidadefinanceira/pix
 */

function crc16(data: string): string {
  let crc = 0xFFFF;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc <<= 1;
      }
    }
  }
  return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
}

function formatField(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

export function generatePixPayload(key: string, name: string, city: string, amount: number): string {
  const gui = "br.gov.bcb.pix";
  
  // Merchant Account Information
  const merchantAccountInfo = 
    formatField("00", gui) + 
    formatField("01", key);

  const payload = [
    formatField("00", "01"), // Payload Indicator
    formatField("26", merchantAccountInfo),
    formatField("52", "0000"), // Merchant Category Code
    formatField("53", "986"),  // Currency (BRL)
    formatField("54", amount.toFixed(2)), // Amount
    formatField("58", "BR"),   // Country Code
    formatField("59", name.substring(0, 25)), // Merchant Name
    formatField("60", city.substring(0, 15)), // Merchant City
    formatField("62", formatField("05", "***")), // TXID
  ].join("");

  const finalPayload = payload + "6304";
  return finalPayload + crc16(finalPayload);
}
