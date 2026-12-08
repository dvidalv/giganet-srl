/** Contactos públicos de Giganet (República Dominicana, NANP +1). */

export const CORREO_CONTACTO = "dvidalv@giganet-srl.com";

export const WHATSAPP_CONTACTOS = [
  {
    display: "682-560-2093",
    digits: "16825602093",
  },
  {
    display: "809-752-2747",
    digits: "18097522747",
  },
];

export const WHATSAPP_PRINCIPAL = WHATSAPP_CONTACTOS[0];

export function hrefWhatsapp(digits = WHATSAPP_PRINCIPAL.digits) {
  return `https://wa.me/${digits}`;
}
