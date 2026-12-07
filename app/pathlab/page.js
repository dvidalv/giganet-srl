import Link from "next/link";
import {
  FaCheck,
  FaFlask,
  FaHospital,
  FaHeadset,
  FaTimes,
} from "react-icons/fa";
import {
  PATHLAB_PLANES,
  PATHLAB_USUARIO_ADICIONAL,
  formatPathlabRD,
  formatSucursalesPathlab,
  formatUsuariosPathlab,
  hrefContactoPathlab,
} from "@/lib/pathlab/planesCatalogo";
import styles from "./page.module.css";

const blocks = [
  {
    icon: FaFlask,
    title: "LIS de patología listo para operar",
    problem: "Estudios, muestras y reportes repartidos en hojas y sistemas sueltos.",
    solution:
      "PathLab Pro concentra trazabilidad, agenda y operación del laboratorio en un solo sistema.",
  },
  {
    icon: FaHospital,
    title: "Licencia según el tamaño de tu red",
    problem: "Un plan fijo no encaja cuando crecen usuarios o sucursales.",
    solution:
      "Elige cupo de usuarios y sedes, o escala con usuarios adicionales y el plan Ilimitado.",
  },
  {
    icon: FaHeadset,
    title: "Dos formas de contratar",
    problem: "Algunos laboratorios prefieren pagar la licencia; otros quieren cuota mensual.",
    solution:
      "Pago único con soporte mensual, o suscripción con sistema, actualizaciones y soporte incluidos.",
  },
];

export const metadata = {
  title: "PathLab Pro — Planes y licencias",
  description:
    "Planes de licencia y suscripción de PathLab Pro para laboratorios de patología en República Dominicana. Demo, Inicial, Básico, Profesional, Avanzado, Empresarial e Ilimitado.",
  keywords: [
    "PathLab Pro",
    "software laboratorio patología",
    "LIS patología",
    "planes PathLab",
    "licencia PathLab",
    "laboratorio República Dominicana",
  ],
  alternates: { canonical: "/pathlab" },
  openGraph: {
    title: "PathLab Pro — Planes y licencias | Giganet",
    description:
      "Licencias y suscripciones de PathLab Pro: cupos de usuarios, sucursales, soporte y e-CF según el plan.",
    url: "/pathlab",
  },
};

export default function PathlabPlanesPage() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroGrid}>
          <div>
            <p className={styles.kicker}>PathLab Pro · Laboratorio de patología</p>
            <h1 className={styles.title}>
              Planes y licencias{" "}
              <span className={styles.accent}>claros para tu laboratorio.</span>
            </h1>
            <p className={styles.lead}>
              Contrata PathLab Pro por pago único con soporte, o por suscripción mensual
              con el sistema, las actualizaciones y el soporte incluidos. Montos en RD$.
            </p>
            <Link href="/contacto?pathlab=demo" className={styles.demo}>
              Solicitar demo
            </Link>
          </div>
          <div className={styles.blocks} aria-label="Qué resuelve PathLab">
            {blocks.map((block) => {
              const Icon = block.icon;
              return (
                <article key={block.title} className={styles.block}>
                  <h2>
                    <Icon className={styles.blockIcon} aria-hidden />
                    <span>{block.title}</span>
                  </h2>
                  <p className={styles.problem}>{block.problem}</p>
                  <p className={styles.solution}>{block.solution}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles.models} aria-labelledby="modelos-titulo">
        <div className={styles.inner}>
          <h2 id="modelos-titulo" className={styles.srOnly}>
            Modelos de contratación
          </h2>
          <div className={styles.modelGrid}>
            <article className={styles.modelCard}>
              <h3>Pago único + soporte</h3>
              <p>
                Compras la licencia una vez. El soporte mensual es opcional y se calcula
                a RD$4,000 por usuario.
              </p>
              <p className={styles.modelMeta}>
                Disponible desde Básico. El Plan Inicial no ofrece pago único.
              </p>
            </article>
            <article className={styles.modelCard}>
              <h3>Suscripción mensual</h3>
              <p>
                Incluye el sistema, actualizaciones y soporte. Contrato mínimo de 12
                meses. Base: RD$7,000 por usuario (Inicial: RD$6,500).
              </p>
              <p className={styles.modelMeta}>
                Hacia el mes 30, la suscripción cubre el costo de la licencia más el
                soporte.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className={styles.plans} id="planes" aria-labelledby="planes-titulo">
        <div className={styles.inner}>
          <h2 id="planes-titulo">Planes</h2>
          <p className={styles.note}>
            Precios en pesos dominicanos (RD$). Cada tarjeta muestra usuarios,
            sucursales, qué incluye y las dos formas de pago cuando aplican.
          </p>
          <p className={styles.srOnly}>
            Planes Demo, Inicial, Básico, Profesional, Avanzado, Empresarial e Ilimitado
          </p>

          <div className={styles.planGrid}>
            {PATHLAB_PLANES.map((plan) => (
              <article
                key={plan.slug}
                className={
                  plan.featured ? `${styles.planCard} ${styles.featured}` : styles.planCard
                }
              >
                <h3>{plan.nombre}</h3>
                <p className={styles.tagline}>{plan.resumen}</p>
                {plan.featured ? <p className={styles.badge}>Recomendado</p> : null}
                {plan.soloSuscripcion ? (
                  <p className={styles.badge}>Solo suscripción</p>
                ) : null}
                {plan.isDemo ? <p className={styles.badge}>Sin costo</p> : null}

                <p className={styles.limits}>
                  {formatUsuariosPathlab(plan.usuarios)} usuarios ·{" "}
                  {formatSucursalesPathlab(plan.sucursales)} sucursales
                </p>

                <div className={styles.pricingBlock}>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Pago único</span>
                    <span className={styles.priceValue}>
                      {plan.soloSuscripcion
                        ? "No aplica"
                        : formatPathlabRD(plan.pagoUnico)}
                    </span>
                    {plan.soporteMes != null ? (
                      <span className={styles.priceHint}>
                        Soporte: {formatPathlabRD(plan.soporteMes)}/mes
                      </span>
                    ) : plan.customPricing && !plan.soloSuscripcion ? (
                      <span className={styles.priceHint}>
                        Soporte mensual: cotización caso por caso
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Suscripción</span>
                    <span className={styles.priceValue}>
                      {plan.customPricing && plan.suscripcionMes == null
                        ? "A cotizar"
                        : plan.suscripcionMes === 0
                          ? "Gratis"
                          : `${formatPathlabRD(plan.suscripcionMes)}/mes`}
                    </span>
                    {plan.customPricing && plan.suscripcionMes == null ? (
                      <span className={styles.priceHint}>
                        Precio de suscripción según el alcance del laboratorio
                      </span>
                    ) : null}
                  </div>
                </div>

                <Link href={hrefContactoPathlab(plan.slug)} className={styles.start}>
                  Solicitar este plan
                </Link>

                <p className={styles.includesLabel}>Incluye</p>
                <ul className={styles.featureList}>
                  {plan.incluye.map((item) => (
                    <li key={item}>
                      <FaCheck className={styles.featureIcon} aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>

                {plan.noIncluye?.length ? (
                  <>
                    <p className={styles.excludesLabel}>No incluye</p>
                    <ul className={styles.featureList}>
                      {plan.noIncluye.map((item) => (
                        <li key={item} className={styles.mutedFeature}>
                          <FaTimes className={styles.excludeIcon} aria-hidden />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </article>
            ))}
          </div>

          <aside className={styles.addon} aria-label="Usuario adicional">
            <h3>Usuario adicional</h3>
            <p>
              Suma asientos sin cambiar de plan. Los adicionales no suman sucursales.
            </p>
            <div className={styles.addonGrid}>
              <div className={styles.addonItem}>
                <strong>Pago único</strong>
                <span>{formatPathlabRD(PATHLAB_USUARIO_ADICIONAL.pagoUnico)}</span>
              </div>
              <div className={styles.addonItem}>
                <strong>Soporte / mes</strong>
                <span>{formatPathlabRD(PATHLAB_USUARIO_ADICIONAL.soporteMes)}</span>
              </div>
              <div className={styles.addonItem}>
                <strong>Suscripción / mes</strong>
                <span>{formatPathlabRD(PATHLAB_USUARIO_ADICIONAL.suscripcionMes)}</span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className={styles.conditions} aria-labelledby="condiciones-titulo">
        <div className={styles.inner}>
          <h2 id="condiciones-titulo">Condiciones de la suscripción</h2>
          <ul className={styles.conditionList}>
            <li>
              <strong>Contrato mínimo de 12 meses</strong>
              <p>
                La suscripción incluye el sistema, las actualizaciones y el soporte
                durante el período contratado.
              </p>
            </li>
            <li>
              <strong>Plan Inicial solo por suscripción</strong>
              <p>
                No tiene pago único. Al llegar a 5 usuarios pasa al plan Básico. No
                incluye e-CF, conexiones por API ni ARS.
              </p>
            </li>
            <li>
              <strong>Crédito del 50% al comprar la licencia</strong>
              <p>
                Si en los primeros 12 meses compras la licencia de pago único, se
                acredita el 50% de lo ya pagado en suscripción.
              </p>
            </li>
            <li>
              <strong>Pago anual adelantado</strong>
              <p>
                Hay descuento opcional por pagar el año por adelantado. El porcentaje
                se define en la cotización.
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section className={styles.close} aria-label="Contacto PathLab">
        <div className={styles.inner}>
          <div className={styles.closeBox}>
            <div>
              <h2>¿Listo para ver PathLab en tu laboratorio?</h2>
              <p>
                Te ayudamos a elegir entre Demo, suscripción o licencia de pago único
                según usuarios, sucursales y necesidades de e-CF.
              </p>
            </div>
            <div className={styles.closeActions}>
              <Link href="/contacto?pathlab=basico" className={styles.demo}>
                Hablar con Giganet
              </Link>
              <Link href="/#aplicaciones" className={styles.ghostCta}>
                Volver a aplicaciones
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
