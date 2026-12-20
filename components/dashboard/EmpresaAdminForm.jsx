"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { formatPhoneNumber, formatPhoneNumberRealtime } from "@/utils/phoneUtils";
import { crearEncuesta } from "@/actions/crearEncuesta-action";
import styles from "@/app/dashboard/empresa/page.module.css";
import adminStyles from "./EmpresaAdminForm.module.css";
import EmpresaAdminComprobantes from "./EmpresaAdminComprobantes";
import EmpresaAdminImportarDgii from "./EmpresaAdminImportarDgii";
import EmpresaAdminApiKey from "./EmpresaAdminApiKey";
import EmpresaFoliosPanel from "./EmpresaFoliosPanel";
import EmpresaIgualaPanel from "./EmpresaIgualaPanel";
import { ModalidadBadge } from "./foliosUi";
import { empresasListHref } from "@/lib/empresasListSearch";

const EMPRESA_DEFAULTS = {
  nombre: "",
  logo: "",
  rnc: "",
  razonSocial: "",
  direccion: "",
  ciudad: "",
  telefono: "",
  email: "",
  theFactoryUsuarioDemo: "",
  theFactoryUsuarioProduction: "",
  theFactoryClaveDemoConfigured: false,
  theFactoryClaveProductionConfigured: false,
  theFactoryAmbiente: "production",
};

const IconBuilding = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M2 21V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v14M2 21h20M7 10v11M17 10v11" />
  </svg>
);
const IconDocument = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);
const IconBadge = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
  </svg>
);
const IconPhone = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
  </svg>
);
const IconMail = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);
const IconMapPin = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);
const IconLocation = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
);
const IconLink = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
);
const IconCheck = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);
const IconX = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
);
const IconShieldCheck = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
  </svg>
);
const IconBuildingHeader = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
);
const IconArrowLeft = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
  </svg>
);
const IconKey = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.028-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.169.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z"
    />
  </svg>
);
const IconChevronDown = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
  </svg>
);

const ALLOWED_LOGO_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_LOGO_SIZE = 5 * 1024 * 1024; // 5 MB

/** true si la URL es http(s) y next/image puede optimizarla; false para blob/data. */
function isRemoteLogoUrl(src) {
  return typeof src === "string" && (src.startsWith("http://") || src.startsWith("https://"));
}

export default function EmpresaAdminForm({ userId }) {
  const router = useRouter();
  const [empresa, setEmpresa] = useState(EMPRESA_DEFAULTS);
  const [cuentaEmail, setCuentaEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [errors, setErrors] = useState({});
  const [telefonoDisplay, setTelefonoDisplay] = useState("");
  const [logoPreview, setLogoPreview] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [theFactoryClaveDemoDraft, setTheFactoryClaveDemoDraft] = useState("");
  const [theFactoryClaveProductionDraft, setTheFactoryClaveProductionDraft] = useState("");
  const [clearingTfClave, setClearingTfClave] = useState(false);
  const [tfCheck, setTfCheck] = useState({
    demo: { loading: false, result: null },
    production: { loading: false, result: null },
  });
  const tfCheckRequests = useRef({ demo: null, production: null });
  const tfClaveInputs = useRef({ demo: null, production: null });
  const [surveySending, setSurveySending] = useState(false);
  const [comprobantesReloadToken, setComprobantesReloadToken] = useState(0);
  const [modalidadFolios, setModalidadFolios] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (userId) fetchEmpresa();
  }, [userId]);

  useEffect(() => {
    const raw = empresa.telefono || "";
    setTelefonoDisplay(raw ? formatPhoneNumber(raw) : "");
  }, [empresa.telefono]);

  useEffect(() => {
    setLogoPreview(empresa.logo || "");
  }, [empresa.logo]);

  const fetchEmpresa = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/users/${userId}/empresa`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMessage({ type: "error", text: data.error || "Error al cargar datos" });
        return;
      }
      const data = await res.json();
      setEmpresa({ ...EMPRESA_DEFAULTS, ...data.empresa });
      setCuentaEmail(data.cuentaEmail || "");
      setTheFactoryClaveDemoDraft("");
      setTheFactoryClaveProductionDraft("");
    } catch (err) {
      setMessage({ type: "error", text: "Error de conexión" });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setEmpresa((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
    if (field === "theFactoryUsuarioDemo") resetTfCheck("demo");
    if (field === "theFactoryUsuarioProduction") resetTfCheck("production");
    if (field === "rnc") {
      resetTfCheck("demo");
      resetTfCheck("production");
    }
  };

  const resetTfCheck = (ambiente) => {
    const pending = tfCheckRequests.current[ambiente];
    if (pending) {
      pending.abort();
      tfCheckRequests.current[ambiente] = null;
    }
    setTfCheck((prev) =>
      prev[ambiente].result || prev[ambiente].loading
        ? { ...prev, [ambiente]: { loading: false, result: null } }
        : prev,
    );
  };

  const handleVerificarTheFactory = async (ambiente, clave) => {
    const isDemo = ambiente === "demo";
    tfCheckRequests.current[ambiente]?.abort();
    const controller = new AbortController();
    tfCheckRequests.current[ambiente] = controller;
    setTfCheck((prev) => ({ ...prev, [ambiente]: { loading: true, result: null } }));
    let result;
    try {
      const res = await fetch(`/api/users/${userId}/empresa/verificar-thefactory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          ambiente,
          usuario: (isDemo ? empresa.theFactoryUsuarioDemo : empresa.theFactoryUsuarioProduction) || "",
          clave,
          rnc: (empresa.rnc || "").replace(/\D/g, ""),
        }),
      });
      const data = await res.json().catch(() => ({}));
      result = res.ok
        ? data
        : { valido: false, mensaje: data.error || `Error ${res.status} al verificar` };
    } catch (err) {
      if (err?.name === "AbortError") return;
      result = { valido: false, mensaje: "Error de conexión al verificar" };
    }
    if (tfCheckRequests.current[ambiente] !== controller) return;
    tfCheckRequests.current[ambiente] = null;
    setTfCheck((prev) => ({ ...prev, [ambiente]: { loading: false, result } }));
  };

  const handlePhoneChange = (e) => {
    const formatted = formatPhoneNumberRealtime(e.target.value);
    setTelefonoDisplay(formatted);
    const digits = formatted.replace(/\D/g, "");
    handleChange("telefono", digits.length <= 10 ? formatted : empresa.telefono);
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setMessage({ type: "error", text: "Formato no permitido. Use JPEG, PNG, GIF o WebP." });
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      setMessage({ type: "error", text: "La imagen no puede superar 5 MB." });
      return;
    }
    setMessage(null);
    const objectUrl = URL.createObjectURL(file);
    setLogoPreview(objectUrl);
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/logo", { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));
      URL.revokeObjectURL(objectUrl);
      if (!res.ok) {
        setLogoPreview(empresa.logo || "");
        setMessage({ type: "error", text: data.error || "Error al subir la imagen" });
        return;
      }
      handleChange("logo", data.url);
      setLogoPreview(data.url);
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      setLogoPreview(empresa.logo || "");
      setMessage({ type: "error", text: "Error de conexión al subir" });
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleRemoveLogo = () => {
    handleChange("logo", "");
    setLogoPreview("");
  };

  const handleClearTheFactoryClave = async (ambienteKey) => {
    if (
      !window.confirm(
        "¿Eliminar la clave de The Factory guardada? No podrá emitir comprobantes hasta que configure una clave de nuevo.",
      )
    ) {
      return;
    }
    setMessage(null);
    setClearingTfClave(true);
    try {
      const isDemo = ambienteKey === "demo";
      const res = await fetch(`/api/users/${userId}/empresa`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isDemo ? { theFactoryClaveDemo: "" } : { theFactoryClaveProduction: "" }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Error al eliminar la clave" });
        return;
      }
      setEmpresa({ ...EMPRESA_DEFAULTS, ...data.empresa });
      if (isDemo) {
        setTheFactoryClaveDemoDraft("");
      } else {
        setTheFactoryClaveProductionDraft("");
      }
      setMessage({
        type: "success",
        text: `Clave de The Factory ${
          isDemo ? "demo" : "producción"
        } eliminada`,
      });
    } catch {
      setMessage({ type: "error", text: "Error de conexión" });
    } finally {
      setClearingTfClave(false);
    }
  };

  const handleSendSurvey = async () => {
    if (!userId) return;
    setSurveySending(true);
    setMessage(null);
    try {
      const res = await crearEncuesta(userId);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error || "No se pudo enviar la encuesta." });
        return;
      }
      let copied = false;
      try {
        if (res.surveyUrl && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(res.surveyUrl);
          copied = true;
        }
      } catch {
        /* ignore */
      }
      setMessage({
        type: "success",
        text: copied
          ? `${res.message} El enlace se copió al portapapeles.`
          : `${res.message} Enlace: ${res.surveyUrl}`,
      });
    } catch {
      setMessage({ type: "error", text: "Error al enviar la encuesta." });
    } finally {
      setSurveySending(false);
    }
  };

  /**
   * Misma validación + PATCH que el botón "Actualizar empresa".
   * @param {{ theFactoryAmbiente?: string, successMessage?: string }} [overrides]
   * @returns {Promise<boolean>}
   */
  const saveEmpresa = async (overrides = {}) => {
    setMessage(null);
    setErrors({});

    const newErrors = {};
    if (empresa.email && !/^\S+@\S+\.\S+$/.test(empresa.email)) {
      newErrors.email = "Email inválido";
    }
    if (empresa.rnc && empresa.rnc.length > 11) {
      newErrors.rnc = "El RNC/cédula no puede exceder 11 caracteres";
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return false;
    }

    setSaving(true);
    try {
      const payload = {
        nombre: empresa.nombre || "",
        logo: empresa.logo || "",
        rnc: (empresa.rnc || "").replace(/\D/g, "").slice(0, 11),
        razonSocial: empresa.razonSocial || "",
        direccion: empresa.direccion || "",
        ciudad: empresa.ciudad || "",
        telefono: (empresa.telefono || "").replace(/\D/g, "").slice(0, 10),
        email: empresa.email || "",
        theFactoryUsuarioDemo: (empresa.theFactoryUsuarioDemo || "").trim().slice(0, 100),
        theFactoryUsuarioProduction: (empresa.theFactoryUsuarioProduction || "")
          .trim()
          .slice(0, 100),
        theFactoryAmbiente:
          overrides.theFactoryAmbiente ??
          empresa.theFactoryAmbiente ??
          "production",
      };
      if (theFactoryClaveDemoDraft.trim()) {
        payload.theFactoryClaveDemo = theFactoryClaveDemoDraft;
      }
      if (theFactoryClaveProductionDraft.trim()) {
        payload.theFactoryClaveProduction = theFactoryClaveProductionDraft;
      }
      const res = await fetch(`/api/users/${userId}/empresa`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detailText = Array.isArray(data.details)
          ? data.details.filter(Boolean).join(" ")
          : "";
        setMessage({
          type: "error",
          text: detailText
            ? `${data.error || "Error al actualizar"}: ${detailText}`
            : data.error || "Error al actualizar",
        });
        if (data.details) setErrors((prev) => ({ ...prev, _form: data.details }));
        return false;
      }
      setEmpresa({ ...EMPRESA_DEFAULTS, ...data.empresa });
      setTheFactoryClaveDemoDraft("");
      setTheFactoryClaveProductionDraft("");
      setComprobantesReloadToken((n) => n + 1);
      setMessage({
        type: "success",
        text: overrides.successMessage || "Empresa actualizada correctamente",
      });
      return true;
    } catch (err) {
      setMessage({ type: "error", text: "Error de conexión" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await saveEmpresa();
  };

  /** Guarda el ambiente al cambiar el selector (sin esperar "Actualizar empresa"). */
  const handleAmbienteChange = async (value) => {
    const next = value === "demo" ? "demo" : "production";
    const previous = empresa.theFactoryAmbiente || "production";
    if (next === previous || saving) return;

    handleChange("theFactoryAmbiente", next);
    const label = next === "demo" ? "Pruebas (demo)" : "Producción";
    const ok = await saveEmpresa({
      theFactoryAmbiente: next,
      successMessage: `Ambiente actualizado a ${label}`,
    });
    if (!ok) {
      handleChange("theFactoryAmbiente", previous);
    }
  };

  const handleDeleteEmpresa = async () => {
    const frase = (cuentaEmail.trim() || "ELIMINAR").toLowerCase();
    if (deleteConfirm.trim().toLowerCase() !== frase) {
      setDeleteError(`Escriba ${cuentaEmail.trim() || "ELIMINAR"} para confirmar.`);
      return;
    }
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(`/api/users/${userId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error || "No se pudo eliminar la empresa.");
        setDeleting(false);
        return;
      }
      router.push(empresasListHref());
      router.refresh();
    } catch {
      setDeleteError("Error de conexión.");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.loading}>Cargando datos de la empresa...</div>
      </div>
    );
  }

  return (
    <>
      <div
        className={adminStyles.surveyFixedBar}
        role="region"
        aria-label="Enviar encuesta de satisfacción"
      >
        <button
          type="button"
          className={adminStyles.surveyFixedBtn}
          onClick={handleSendSurvey}
          disabled={surveySending}
        >
          {surveySending
            ? "Enviando encuesta…"
            : "Enviar encuesta de satisfacción"}
        </button>
        <p className={adminStyles.surveyFixedHint}>
          Correo con enlace único (requiere RNC y email de empresa o del usuario).
        </p>
      </div>

      <div className={adminStyles.pageWrap}>
      <Link
        href="/dashboard/empresas"
        className={adminStyles.backToList}
        onClick={(e) => {
          e.preventDefault();
          router.push(empresasListHref());
        }}
      >
        <IconArrowLeft />
        Volver al listado
      </Link>
      <div className={styles.card}>
        <header className={styles.header}>
          <div className={styles.headerIcon}>
            <IconBuildingHeader />
          </div>
          <div className={styles.headerText}>
            <h1>Editar empresa</h1>
            <p>Revisa y actualiza la información de la empresa si tiene errores.</p>
          </div>
        </header>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formBody}>
            <div className={styles.grid}>
              <div className={styles.fieldWrapper}>
                <label className={styles.label}>Nombre de la empresa</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconBuilding /></span>
                  <input
                    type="text"
                    value={empresa.nombre}
                    onChange={(e) => handleChange("nombre", e.target.value)}
                    placeholder="Ej: Mi Negocio SRL"
                    className={styles.input}
                    maxLength={100}
                  />
                </div>
              </div>

              <div className={styles.fieldWrapper}>
                <label className={styles.label}>Razón social</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconDocument /></span>
                  <input
                    type="text"
                    value={empresa.razonSocial}
                    onChange={(e) => handleChange("razonSocial", e.target.value)}
                    placeholder="Razón social"
                    className={styles.input}
                    maxLength={100}
                  />
                </div>
              </div>
            </div>

            <div className={styles.fieldWrapper}>
              <label className={styles.label}>Dirección</label>
              <div className={styles.inputWrap}>
                <span className={styles.inputIcon}><IconMapPin /></span>
                <input
                  type="text"
                  value={empresa.direccion}
                  onChange={(e) => handleChange("direccion", e.target.value)}
                  placeholder="Calle, ciudad, provincia, código postal"
                  className={styles.input}
                />
              </div>
            </div>

            <div className={styles.grid}>
              <div className={styles.fieldWrapper}>
                <label className={styles.label}>Teléfono</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconPhone /></span>
                  <input
                    type="tel"
                    value={telefonoDisplay}
                    onChange={handlePhoneChange}
                    placeholder="(809) 555-1234"
                    className={styles.input}
                  />
                </div>
              </div>

              <div className={styles.fieldWrapper}>
                <label className={styles.label}>Email de la empresa</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconMail /></span>
                  <input
                    type="email"
                    value={empresa.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="contacto@empresa.com"
                    className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
                  />
                </div>
                {errors.email && (
                  <p className={styles.fieldError}>{errors.email}</p>
                )}
              </div>
            </div>

            <div className={styles.grid}>
              <div className={styles.fieldWrapper}>
                <label className={styles.label}>Ciudad</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconLocation /></span>
                  <input
                    type="text"
                    value={empresa.ciudad}
                    onChange={(e) => handleChange("ciudad", e.target.value)}
                    placeholder="Ciudad"
                    className={styles.input}
                  />
                </div>
              </div>

              <div className={styles.fieldWrapper}>
                <label className={styles.label}>RNC</label>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconBadge /></span>
                  <input
                    type="text"
                    value={empresa.rnc}
                    onChange={(e) => handleChange("rnc", e.target.value.replace(/\D/g, "").slice(0, 11))}
                    placeholder="Ej: 12345678901"
                    className={`${styles.input} ${errors.rnc ? styles.inputError : ""}`}
                    maxLength={11}
                  />
                </div>
                {errors.rnc && (
                  <p className={styles.fieldError}>{errors.rnc}</p>
                )}
              </div>
            </div>

            <div className={styles.fieldWrapper}>
              <label className={styles.label}>Logo de la empresa</label>
              <div className={styles.logoSection}>
                <div className={styles.logoPreviewWrap}>
                  {logoPreview ? (
                    isRemoteLogoUrl(logoPreview) ? (
                      <Image
                        src={logoPreview}
                        alt="Vista previa del logo"
                        width={140}
                        height={140}
                        className={styles.logoPreview}
                        sizes="140px"
                        priority
                        loading="eager"
                        
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- blob/data URLs no soportados por next/image
                      <img
                        src={logoPreview}
                        alt="Vista previa del logo"
                        className={styles.logoPreview}
                      />
                    )
                  ) : (
                    <div className={styles.logoPlaceholder}>
                      <IconLink />
                      <span>Sin logo</span>
                    </div>
                  )}
                </div>
                <div className={styles.logoActions}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ALLOWED_LOGO_TYPES.join(",")}
                    onChange={handleLogoFileChange}
                    className={styles.logoFileInput}
                    disabled={uploadingLogo}
                  />
                  <button
                    type="button"
                    className={styles.logoButton}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingLogo}
                  >
                    {uploadingLogo ? "Subiendo..." : "Cargar imagen"}
                  </button>
                  {logoPreview && (
                    <button
                      type="button"
                      className={styles.logoButtonRemove}
                      onClick={handleRemoveLogo}
                      disabled={uploadingLogo}
                    >
                      Quitar logo
                    </button>
                  )}
                </div>
                <p className={styles.logoHint}>
                  JPEG, PNG, GIF o WebP. Máx. 5 MB. Se recortará y optimizará para logo.
                </p>
              </div>
            </div>

            <details
              className={adminStyles.configPanel}
              data-ambiente={
                empresa.theFactoryAmbiente === "demo" ? "demo" : "production"
              }
            >
              <summary className={adminStyles.configPanelSummary}>
                <span className={adminStyles.configPanelTitle}>
                  <span className={adminStyles.configPanelIcon} aria-hidden="true">
                    <IconDocument />
                  </span>
                  <span>The Factory HKA (e-CF)</span>
                </span>
                <span className={adminStyles.configPanelMeta}>
                  <span
                    className={
                      empresa.theFactoryAmbiente === "demo"
                        ? adminStyles.compBadgeDemo
                        : adminStyles.compBadgeProd
                    }
                  >
                    {empresa.theFactoryAmbiente === "demo"
                      ? "Pruebas (demo)"
                      : "Producción"}
                  </span>
                  {modalidadFolios && <ModalidadBadge modalidad={modalidadFolios} />}
                  <span className={adminStyles.configPanelChevron} aria-hidden="true">
                    <IconChevronDown />
                  </span>
                </span>
              </summary>
              <div className={adminStyles.configPanelBody}>
                <p className={styles.subsectionDesc}>
                  Credenciales para autenticar emisiones y consultas ante The Factory. La clave se
                  guarda cifrada; no se muestra de nuevo después de guardarla.
                </p>
                <p className={styles.hintText}>
                  Ambiente de API para e-CF:{" "}
                  <strong>
                    {empresa.theFactoryAmbiente === "demo"
                      ? "Pruebas (demo)"
                      : "Producción"}
                  </strong>
                  .
                </p>
                <div className={styles.badgeRow}>
                  {empresa.theFactoryClaveDemoConfigured ? (
                    <span className={styles.badgeConfigured}>Clave demo configurada</span>
                  ) : (
                    <span className={styles.badgeMissing}>Sin clave demo guardada</span>
                  )}
                  {empresa.theFactoryClaveDemoConfigured && (
                    <button
                      type="button"
                      className={styles.clearClaveButton}
                      onClick={() => handleClearTheFactoryClave("demo")}
                      disabled={clearingTfClave || saving}
                    >
                      {clearingTfClave ? "Eliminando..." : "Eliminar clave demo"}
                    </button>
                  )}
                  {empresa.theFactoryClaveProductionConfigured ? (
                    <span className={styles.badgeConfigured}>Clave producción configurada</span>
                  ) : (
                    <span className={styles.badgeMissing}>Sin clave producción guardada</span>
                  )}
                  {empresa.theFactoryClaveProductionConfigured && (
                    <button
                      type="button"
                      className={styles.clearClaveButton}
                      onClick={() => handleClearTheFactoryClave("production")}
                      disabled={clearingTfClave || saving}
                    >
                      {clearingTfClave ? "Eliminando..." : "Eliminar clave producción"}
                    </button>
                  )}
                </div>
                <div className={styles.grid}>
                  <div className={styles.fieldWrapper}>
                    <label className={styles.label}>Usuario demo</label>
                    <div className={styles.inputWrap}>
                      <span className={styles.inputIcon}><IconDocument /></span>
                      <input
                        type="text"
                        value={empresa.theFactoryUsuarioDemo}
                        onChange={(e) => handleChange("theFactoryUsuarioDemo", e.target.value)}
                        placeholder="Usuario demo en The Factory"
                        className={styles.input}
                        maxLength={100}
                        autoComplete="username"
                      />
                    </div>
                  </div>
                  <div className={styles.fieldWrapper}>
                    <label className={styles.label}>Password demo</label>
                    <div className={styles.inputWrap}>
                      <span className={styles.inputIcon}><IconKey /></span>
                      <input
                        type="password"
                        ref={(el) => {
                          tfClaveInputs.current.demo = el;
                        }}
                        value={theFactoryClaveDemoDraft}
                        onChange={(e) => {
                          setTheFactoryClaveDemoDraft(e.target.value);
                          resetTfCheck("demo");
                        }}
                        placeholder={
                          empresa.theFactoryClaveDemoConfigured
                            ? "Dejar vacío para no cambiar la clave demo"
                            : "Ingrese la clave demo de The Factory"
                        }
                        className={styles.input}
                        autoComplete="new-password"
                      />
                    </div>
                  </div>
                </div>
                <TheFactoryVerifyRow
                  label="demo"
                  state={tfCheck.demo}
                  usandoClaveGuardada={!theFactoryClaveDemoDraft.trim() && empresa.theFactoryClaveDemoConfigured}
                  onVerify={() =>
                    handleVerificarTheFactory(
                      "demo",
                      tfClaveInputs.current.demo?.value ?? theFactoryClaveDemoDraft,
                    )
                  }
                />
                <div className={styles.grid}>
                  <div className={styles.fieldWrapper}>
                    <label className={styles.label}>Usuario producción</label>
                    <div className={styles.inputWrap}>
                      <span className={styles.inputIcon}><IconDocument /></span>
                      <input
                        type="text"
                        value={empresa.theFactoryUsuarioProduction}
                        onChange={(e) => handleChange("theFactoryUsuarioProduction", e.target.value)}
                        placeholder="Usuario producción en The Factory"
                        className={styles.input}
                        maxLength={100}
                        autoComplete="username"
                      />
                    </div>
                  </div>
                  <div className={styles.fieldWrapper}>
                    <label className={styles.label}>Password producción</label>
                    <div className={styles.inputWrap}>
                      <span className={styles.inputIcon}><IconKey /></span>
                      <input
                        type="password"
                        ref={(el) => {
                          tfClaveInputs.current.production = el;
                        }}
                        value={theFactoryClaveProductionDraft}
                        onChange={(e) => {
                          setTheFactoryClaveProductionDraft(e.target.value);
                          resetTfCheck("production");
                        }}
                        placeholder={
                          empresa.theFactoryClaveProductionConfigured
                            ? "Dejar vacío para no cambiar la clave producción"
                            : "Ingrese la clave producción de The Factory"
                        }
                        className={styles.input}
                        autoComplete="new-password"
                      />
                    </div>
                  </div>
                </div>
                <TheFactoryVerifyRow
                  label="producción"
                  state={tfCheck.production}
                  usandoClaveGuardada={
                    !theFactoryClaveProductionDraft.trim() && empresa.theFactoryClaveProductionConfigured
                  }
                  onVerify={() =>
                    handleVerificarTheFactory(
                      "production",
                      tfClaveInputs.current.production?.value ?? theFactoryClaveProductionDraft,
                    )
                  }
                />
                <p className={styles.logoHint} style={{ marginBottom: "0.5rem" }}>
                  Producción usa <code>THEFACTORY_BASE_URL</code>; pruebas usa{" "}
                  <code>THEFACTORY_BASE_URL_DEMO</code>. Las credenciales deben coincidir con el
                  ambiente elegido.
                </p>
                <p className={styles.hintText}>
                  Requiere la variable de entorno{" "}
                  <code style={{ fontSize: "0.7rem" }}>THEFACTORY_CREDENTIALS_ENCRYPTION_KEY</code>{" "}
                  en el servidor (32 bytes). Si cambia esa clave, deberá volver a guardar la clave de
                  The Factory aquí.
                </p>
                <div className={styles.inputWrap}>
                  <span className={styles.inputIcon}><IconDocument /></span>
                  <select
                    className={styles.input}
                    value={empresa.theFactoryAmbiente || "production"}
                    disabled={saving}
                    aria-label="Ambiente The Factory"
                    onChange={(e) => handleAmbienteChange(e.target.value)}
                  >
                    <option value="production">Producción</option>
                    <option value="demo">Pruebas (demo)</option>
                  </select>
                </div>
              </div>
            </details>
          </div>

          {message && (
            <div className={styles.messageWrap}>
              <p
                className={
                  message.type === "success" ? styles.messageSuccess : styles.messageError
                }
              >
                {message.text}
              </p>
            </div>
          )}

          <div className={styles.formFooter}>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={saving}
            >
              <IconCheck />
              {saving ? "Guardando..." : "Actualizar empresa"}
            </button>
          </div>
        </form>
      </div>
      <EmpresaAdminApiKey userId={userId} />
      <EmpresaFoliosPanel userId={userId} onModalidadChange={setModalidadFolios} />
      <EmpresaIgualaPanel userId={userId} />
      <EmpresaAdminImportarDgii
        userId={userId}
        empresa={{
          rnc: empresa.rnc,
          razonSocial: empresa.razonSocial,
          nombre: empresa.nombre,
        }}
        onCreated={() => setComprobantesReloadToken((n) => n + 1)}
      />
      <EmpresaAdminComprobantes
        userId={userId}
        ambiente={empresa.theFactoryAmbiente}
        reloadToken={comprobantesReloadToken}
        empresa={{
          rnc: empresa.rnc,
          razonSocial: empresa.razonSocial,
        }}
      />
      <section className={adminStyles.dangerZone} aria-labelledby="eliminar-empresa-titulo">
        <div>
          <h2 id="eliminar-empresa-titulo" className={adminStyles.dangerTitle}>
            Eliminar empresa
          </h2>
          <p className={adminStyles.dangerText}>
            Borra la cuenta, las secuencias de comprobantes, los folios, los envíos y las encuestas. Esta acción no se puede deshacer.
          </p>
        </div>
        <button
          type="button"
          className={adminStyles.dangerBtn}
          onClick={() => {
            setDeleteConfirm("");
            setDeleteError("");
            setDeleteOpen(true);
          }}
        >
          Eliminar empresa
        </button>
      </section>
    </div>
    {deleteOpen && (
      <DeleteEmpresaModal
        nombre={empresa.razonSocial || empresa.nombre || cuentaEmail || "esta empresa"}
        frase={cuentaEmail.trim() || "ELIMINAR"}
        valor={deleteConfirm}
        error={deleteError}
        deleting={deleting}
        onChange={setDeleteConfirm}
        onClose={() => {
          if (deleting) return;
          setDeleteOpen(false);
        }}
        onConfirm={handleDeleteEmpresa}
      />
    )}
    </>
  );
}

function TheFactoryVerifyRow({ label, state, usandoClaveGuardada, onVerify }) {
  const { loading, result } = state;
  return (
    <div className={adminStyles.tfVerifyRow}>
      <div className={adminStyles.tfVerifyActions}>
        <button
          type="button"
          className={adminStyles.tfVerifyBtn}
          onClick={onVerify}
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? (
            <span className={adminStyles.tfVerifySpinner} aria-hidden="true" />
          ) : (
            <IconShieldCheck />
          )}
          {loading ? "Verificando…" : `Verificar credenciales ${label}`}
        </button>
        {!result && !loading && (
          <span className={adminStyles.tfVerifyHint}>
            {usandoClaveGuardada
              ? "Se usará la clave guardada."
              : "Prueba el usuario y la clave ingresados contra The Factory."}
          </span>
        )}
      </div>
      <div aria-live="polite">
        {result && (
          <div
            className={`${adminStyles.tfVerifyResult} ${
              result.valido ? adminStyles.tfVerifyOk : adminStyles.tfVerifyFail
            }`}
            role="status"
          >
            <span className={adminStyles.tfVerifyResultIcon} aria-hidden="true">
              {result.valido ? <IconCheck /> : <IconX />}
            </span>
            <div>
              <strong>
                {result.valido
                  ? "Credenciales válidas"
                  : result.respondio
                    ? "Credenciales no válidas"
                    : "No se pudo verificar"}
              </strong>
              {result.mensaje && (
                <span className={adminStyles.tfVerifyMsg}>
                  {result.respondio && !result.valido ? "The Factory: " : ""}
                  {result.mensaje}
                  {result.codigo != null && !result.valido ? ` (código ${result.codigo})` : ""}
                </span>
              )}
              {result.fuenteClave && (
                <span className={adminStyles.tfVerifyMeta}>
                  {result.fuenteClave === "guardada" ? "Clave guardada" : "Clave del formulario"}
                  {result.rnc ? ` · RNC ${result.rnc}` : ""}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DeleteEmpresaModal({
  nombre,
  frase,
  valor,
  error,
  deleting,
  onChange,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={adminStyles.compModalOverlay} onClick={onClose} role="presentation">
      <div
        className={adminStyles.compModalContent}
        role="dialog"
        aria-modal="true"
        aria-labelledby="eliminar-empresa-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="eliminar-empresa-modal" className={adminStyles.compModalTitle}>
          Eliminar empresa
        </h2>
        <p className={adminStyles.compModalMessage}>
          Se eliminará <strong>{nombre}</strong> junto con sus secuencias, folios, envíos y encuestas.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm();
          }}
        >
          <label className={adminStyles.confirmField}>
            <span>Escriba {frase} para confirmar</span>
            <input
              className={adminStyles.confirmInput}
              value={valor}
              onChange={(event) => onChange(event.target.value)}
              autoComplete="off"
              autoFocus
              disabled={deleting}
            />
          </label>
          {error ? <p className={adminStyles.confirmError}>{error}</p> : null}
          <div className={adminStyles.compModalActions}>
            <button
              type="button"
              className={adminStyles.compBtn}
              onClick={onClose}
              disabled={deleting}
            >
              Cancelar
            </button>
            <button type="submit" className={adminStyles.dangerBtn} disabled={deleting}>
              {deleting ? "Eliminando…" : "Eliminar empresa"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
