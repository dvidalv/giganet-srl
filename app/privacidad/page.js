import Link from "next/link";
import styles from "./page.module.css";

const ULTIMA_ACTUALIZACION = "4 de diciembre de 2026";
const CORREO_CONTACTO = "dvidalv@giganet-srl.com";

export const metadata = {
  title: "Política de privacidad",
  description:
    "Política de privacidad de Giganet S.R.L.: qué datos recopilamos, para qué los usamos y cómo contactarnos.",
  alternates: {
    canonical: "/privacidad",
  },
};

export default function PrivacidadPage() {
  return (
    <main className={styles.privacidad}>
      <article className={styles.documento}>
        <header className={styles.encabezado}>
          <h1 className={styles.titulo}>Política de privacidad</h1>
          <p className={styles.actualizacion}>
            Última actualización: {ULTIMA_ACTUALIZACION}
          </p>
        </header>

        <section className={styles.seccion}>
          <p>
            En Giganet S.R.L. (“Giganet”, “nosotros”) respetamos la privacidad de
            nuestros clientes y usuarios. Esta política explica qué datos
            personales recopilamos, para qué los usamos y cómo puede
            contactarnos.
          </p>
        </section>

        <section className={styles.seccion}>
          <h2>Datos que recopilamos</h2>
          <ul>
            <li>Nombre.</li>
            <li>Dirección de correo electrónico.</li>
            <li>
              Los mensajes de correo relacionados con pagos, facturación y
              soporte que intercambiamos con usted.
            </li>
          </ul>
        </section>

        <section className={styles.seccion}>
          <h2>Para qué usamos los datos</h2>
          <ul>
            <li>Gestionar pagos, cobros y facturación de nuestros servicios.</li>
            <li>Brindar soporte técnico y responder sus solicitudes.</li>
          </ul>
          <p>No usamos sus datos para publicidad ni para crear perfiles.</p>
        </section>

        <section className={styles.seccion}>
          <h2>Datos de cuentas de Google</h2>
          <p>
            Nuestras herramientas internas pueden acceder a cuentas de Gmail
            propias de Giganet, con autorización expresa, únicamente para leer y
            responder correos de pagos y soporte. El uso de la información
            recibida de las API de Google cumple con la{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Política de datos de usuario de los servicios de API de Google
            </a>
            , incluidos los requisitos de uso limitado.
          </p>
        </section>

        <section className={styles.seccion}>
          <h2>No compartimos sus datos</h2>
          <p>
            No vendemos, alquilamos ni compartimos sus datos personales con
            terceros. Solo los divulgaríamos si una ley o una autoridad
            competente de la República Dominicana nos lo exige.
          </p>
        </section>

        <section className={styles.seccion}>
          <h2>Conservación y seguridad</h2>
          <p>
            Conservamos los datos solo el tiempo necesario para los fines
            descritos y los protegemos con medidas técnicas razonables. Puede
            pedirnos en cualquier momento que los consultemos, corrijamos o
            eliminemos.
          </p>
        </section>

        <section className={styles.seccion}>
          <h2>Contacto</h2>
          <p>
            Para cualquier pregunta sobre esta política o sobre sus datos,
            escríbanos a{" "}
            <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a> o use
            nuestro <Link href="/contacto">formulario de contacto</Link>.
          </p>
          <p className={styles.direccion}>
            Giganet S.R.L. · Calle 4 N. 16, Las Carolinas, La Vega, República
            Dominicana
          </p>
        </section>
      </article>
    </main>
  );
}
