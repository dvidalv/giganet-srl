"use client";
import styles from "./page.module.css";
import { useActionState, useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Turnstile } from "@marsidev/react-turnstile";
import { enviarFormularioContacto } from "@/actions/enviarFormularioContacto-action";
import { formatPhoneNumber, formatPhoneNumberRealtime } from "@/utils/phoneUtils";
import {
  formatPrecioRD,
  formatTransacciones,
  getPlanBySlug,
  mensajeInteresPlan,
} from "@/lib/folios/planesCatalogo";
import {
  formatPathlabRD,
  formatSucursalesPathlab,
  formatUsuariosPathlab,
  getPathlabPlanBySlug,
  mensajeInteresPathlab,
} from "@/lib/pathlab/planesCatalogo";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

function ContactoForm() {
  const searchParams = useSearchParams();
  const plan = getPlanBySlug(searchParams.get("plan"));
  const pathlabPlan = getPathlabPlanBySlug(searchParams.get("pathlab"));
  const mensajePlan = pathlabPlan
    ? mensajeInteresPathlab(pathlabPlan)
    : mensajeInteresPlan(plan);

  const [state, action, isPending] = useActionState(
    enviarFormularioContacto,
    {
      errors: null,
      success: null,
      values: { nombre: "", email: "", telefono: "", mensaje: "" },
    }
  );

  // Estado local para el teléfono formateado
  const [telefono, setTelefono] = useState("");
  const turnstileRef = useRef(null);
  const wasPending = useRef(false);

  // Al terminar un envío: reset Turnstile; vaciar teléfono si hubo éxito; si hubo error, sincronizar desde state.values.
  // No basta con depender de state.values.telefono: antes del primer envío suele ser "" y tras éxito sigue "", así que el efecto no dispararía.
  useEffect(() => {
    if (wasPending.current && !isPending) {
      if (turnstileRef.current) {
        turnstileRef.current.reset();
      }
      if (state.success) {
        setTelefono("");
      } else if (state.values?.telefono !== undefined) {
        setTelefono(formatPhoneNumber(state.values.telefono));
      }
    }
    wasPending.current = isPending;
  }, [isPending, state.success, state.values?.telefono]);

  const handlePhoneChange = (e) => {
    const formatted = formatPhoneNumberRealtime(e.target.value);
    setTelefono(formatted);
  };

  return (
    <div className={styles.contacto}>
      <div className={styles.formContainer}>
        <h1 className={styles.title}>Contacto</h1>
        <p className={styles.subtitle}>
          {pathlabPlan
            ? `Solicite PathLab Pro (${pathlabPlan.nombre}) o cuéntenos cómo podemos ayudarle.`
            : plan
              ? `Solicite el ${plan.nombre} o cuéntenos cómo podemos ayudarle.`
              : "Contáctanos para cualquier consulta o solicitud de servicio"}
        </p>
        {pathlabPlan ? (
          <p className={styles.planBanner} role="status">
            PathLab Pro: <strong>{pathlabPlan.nombre}</strong>
            {" · "}
            {formatUsuariosPathlab(pathlabPlan.usuarios)} usuarios
            {" · "}
            {formatSucursalesPathlab(pathlabPlan.sucursales)} sucursales
            {pathlabPlan.suscripcionMes != null
              ? ` · ${
                  pathlabPlan.suscripcionMes === 0
                    ? "Gratis"
                    : `${formatPathlabRD(pathlabPlan.suscripcionMes)}/mes`
                }`
              : " · suscripción a cotizar"}
          </p>
        ) : plan ? (
          <p className={styles.planBanner} role="status">
            Plan seleccionado: <strong>{plan.nombre}</strong>
            {" · "}
            {formatTransacciones(plan.transacciones)} transacciones
            {" · "}
            {formatPrecioRD(plan.precioAnual)} anual
          </p>
        ) : null}
        <form className={styles.form} action={action}>
          {/* Honeypot: no quitar name="website" — debe coincidir con la server action */}
          <div className={styles.hpField} aria-hidden="true">
            <label htmlFor="contact-website-hp">Sitio web</label>
            <input
              id="contact-website-hp"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          {/* Campo Nombre */}
          <div className={styles.fieldWrapper}>
            <input
              type="text"
              name="nombre"
              placeholder="Tu nombre completo"
              defaultValue={state.values?.nombre || ""}
              className={`${styles.input} ${state.errors?.nombre ? styles.inputError : ''}`}
            />
            {state.errors?.nombre && (
              <p className={styles.fieldError}>{state.errors.nombre}</p>
            )}
          </div>

          {/* Campo Teléfono */}
          <div className={styles.fieldWrapper}>
            <input
              type="tel"
              name="telefono"
              placeholder="ejemplo: (123) 456-7890"
              value={telefono}
              onChange={handlePhoneChange}
              className={`${styles.input} ${state.errors?.telefono ? styles.inputError : ''}`}
            />
            {state.errors?.telefono && (
              <p className={styles.fieldError}>{state.errors.telefono}</p>
            )}
          </div>

          {/* Campo Email */}
          <div className={styles.fieldWrapper}>
            <input
              type="email"
              name="email"
              placeholder="Tu email"
              defaultValue={state.values?.email || ""}
              className={`${styles.input} ${state.errors?.email ? styles.inputError : ''}`}
            />
            {state.errors?.email && (
              <p className={styles.fieldError}>{state.errors.email}</p>
            )}
          </div>

          {/* Campo Mensaje */}
          <div className={styles.fieldWrapper}>
            <textarea
              name="mensaje"
              placeholder="Tu mensaje"
              defaultValue={state.success ? "" : state.values?.mensaje || mensajePlan}
              className={`${styles.textarea} ${state.errors?.mensaje ? styles.inputError : ''}`}
              rows="5"
            />
            {state.errors?.mensaje && (
              <p className={styles.fieldError}>{state.errors.mensaje}</p>
            )}
          </div>

          {TURNSTILE_SITE_KEY ? (
            <div className={styles.turnstileWrap}>
              <Turnstile
                ref={turnstileRef}
                siteKey={TURNSTILE_SITE_KEY}
                options={{ language: "es" }}
              />
            </div>
          ) : (
            <p className={styles.fieldError} role="alert">
              Falta configurar NEXT_PUBLIC_TURNSTILE_SITE_KEY en el entorno.
              El formulario no se puede enviar hasta que un administrador añada
              las claves de Turnstile.
            </p>
          )}

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isPending || !TURNSTILE_SITE_KEY}
          >
            {isPending ? "Enviando..." : "Enviar Mensaje"}
          </button>

          {state.errors?.general && (
            <p className={styles.fieldError}>{state.errors.general}</p>
          )}
        </form>

        {/* Mensaje de éxito */}
        {state.success && (
          <div className={styles.messages}>
            <p className={styles.success}>{state.success}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Contacto() {
  return (
    <Suspense
      fallback={
        <div className={styles.contacto}>
          <div className={styles.formContainer}>
            <h1 className={styles.title}>Cargando...</h1>
          </div>
        </div>
      }
    >
      <ContactoForm />
    </Suspense>
  );
}