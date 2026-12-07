/**
 * Tarifario PathLab Pro — planes de licencia y servicios.
 * Fuente: propuesta comercial 6–7 dic 2026 (montos en RD$).
 */

export const PATHLAB_MONEDA = "DOP";
export const PATHLAB_MONEDA_ETIQUETA = "RD$";

/** Soporte con pago único: RD$4,000 por usuario / mes. */
export const PATHLAB_SOPORTE_POR_USUARIO = 4000;

/** Suscripción con todo incluido: RD$7,000 por usuario / mes. */
export const PATHLAB_SUSCRIPCION_POR_USUARIO = 7000;

/** Plan Inicial: RD$6,500 por usuario / mes. */
export const PATHLAB_INICIAL_POR_USUARIO = 6500;

/** Usuario adicional (pago único). */
export const PATHLAB_USUARIO_ADICIONAL = {
  pagoUnico: 112_500,
  soporteMes: 4000,
  suscripcionMes: 7000,
};

export const PATHLAB_SERVICIOS_COMUNES = [
  "Sistema PathLab Pro (LIS de patología)",
  "Actualizaciones del producto",
  "Trazabilidad de estudios",
  "Agenda y gestión operativa del laboratorio",
];

export const PATHLAB_PLANES = [
  {
    slug: "demo",
    nombre: "Demo",
    usuarios: 2,
    sucursales: 1,
    pagoUnico: 0,
    soporteMes: null,
    suscripcionMes: 0,
    isDemo: true,
    resumen: "Para evaluar PathLab en un entorno controlado, sin costo.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "1 sucursal",
      "Hasta 2 usuarios",
    ],
    noIncluye: [
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Soporte comercial continuo",
    ],
  },
  {
    slug: "inicial",
    nombre: "Inicial",
    usuarios: 3,
    sucursales: 1,
    pagoUnico: null,
    soporteMes: null,
    suscripcionMes: 19_500,
    soloSuscripcion: true,
    resumen: "Entrada por suscripción. Pasa a Básico al llegar a 5 usuarios.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "1 sucursal",
      "Hasta 3 usuarios",
      "Soporte incluido en la suscripción",
    ],
    noIncluye: [
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Opción de pago único",
    ],
  },
  {
    slug: "basico",
    nombre: "Básico",
    usuarios: 5,
    sucursales: 2,
    pagoUnico: 450_000,
    soporteMes: 20_000,
    suscripcionMes: 35_000,
    featured: true,
    resumen: "Plan base comercial: 5 usuarios y 2 sucursales.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "2 sucursales",
      "Hasta 5 usuarios",
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Soporte (pago único) o todo incluido (suscripción)",
    ],
    noIncluye: [],
  },
  {
    slug: "profesional",
    nombre: "Profesional",
    usuarios: 10,
    sucursales: 3,
    pagoUnico: 900_000,
    soporteMes: 40_000,
    suscripcionMes: 70_000,
    resumen: "Para laboratorios con más equipo y varias sedes.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "3 sucursales",
      "Hasta 10 usuarios",
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Soporte (pago único) o todo incluido (suscripción)",
    ],
    noIncluye: [],
  },
  {
    slug: "avanzado",
    nombre: "Avanzado",
    usuarios: 15,
    sucursales: 4,
    pagoUnico: 1_350_000,
    soporteMes: 60_000,
    suscripcionMes: 105_000,
    resumen: "Mayor capacidad operativa y cobertura multi-sede.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "4 sucursales",
      "Hasta 15 usuarios",
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Soporte (pago único) o todo incluido (suscripción)",
    ],
    noIncluye: [],
  },
  {
    slug: "empresarial",
    nombre: "Empresarial",
    usuarios: 20,
    sucursales: 5,
    pagoUnico: 1_800_000,
    soporteMes: 80_000,
    suscripcionMes: 140_000,
    resumen: "Escala para redes de laboratorios con alto volumen.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "5 sucursales",
      "Hasta 20 usuarios",
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Soporte (pago único) o todo incluido (suscripción)",
    ],
    noIncluye: [],
  },
  {
    slug: "ilimitado",
    nombre: "Ilimitado",
    usuarios: null,
    sucursales: null,
    pagoUnico: 2_500_000,
    soporteMes: null,
    suscripcionMes: null,
    customPricing: true,
    resumen:
      "Sin límite de usuarios ni sucursales. Soporte y suscripción se cotizan caso por caso.",
    incluye: [
      ...PATHLAB_SERVICIOS_COMUNES,
      "Usuarios sin límite",
      "Sucursales sin límite",
      "Facturación electrónica (e-CF)",
      "Conexiones por API",
      "Integración ARS",
      "Soporte y suscripción a medida",
    ],
    noIncluye: [],
  },
];

/** Formato de montos PathLab: RD$ 19,500 */
export function formatPathlabRD(valor) {
  if (valor == null || !Number.isFinite(valor)) return "—";
  if (valor === 0) return "Gratis";
  const conMiles = Math.round(valor)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${PATHLAB_MONEDA_ETIQUETA} ${conMiles}`;
}

export function formatUsuariosPathlab(usuarios) {
  if (usuarios == null) return "Sin límite";
  return String(usuarios);
}

export function formatSucursalesPathlab(sucursales) {
  if (sucursales == null) return "Sin límite";
  return String(sucursales);
}

export function getPathlabPlanBySlug(slug) {
  if (!slug) return null;
  return PATHLAB_PLANES.find((plan) => plan.slug === String(slug).trim()) ?? null;
}

export function hrefContactoPathlab(slug) {
  const plan = getPathlabPlanBySlug(slug);
  if (!plan) return "/contacto";
  return `/contacto?pathlab=${encodeURIComponent(plan.slug)}`;
}

export function mensajeInteresPathlab(plan) {
  if (!plan) return "";
  const usuarios = formatUsuariosPathlab(plan.usuarios);
  const sucursales = formatSucursalesPathlab(plan.sucursales);
  const suscripcion =
    plan.customPricing && plan.suscripcionMes == null
      ? "suscripción a cotizar"
      : plan.suscripcionMes === 0
        ? "suscripción gratis"
        : `suscripción ${formatPathlabRD(plan.suscripcionMes)}/mes`;
  const licencia =
    plan.soloSuscripcion
      ? "solo suscripción"
      : plan.pagoUnico === 0
        ? "sin costo de licencia"
        : `pago único ${formatPathlabRD(plan.pagoUnico)}`;
  return `Hola, estoy interesado en PathLab Pro — plan ${plan.nombre} (${usuarios} usuarios, ${sucursales} sucursales, ${licencia}, ${suscripcion}).`;
}
