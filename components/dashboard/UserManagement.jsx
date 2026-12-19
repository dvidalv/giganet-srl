"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { FaEllipsisV, FaEye, FaPencilAlt, FaTrash } from "react-icons/fa";
import styles from "./UserManagement.module.css";
import {
  buildWhatsappIntakeLink,
  formatWhatsappPhoneRealtime,
  isValidWhatsappPhone,
  normalizeWhatsappPhone,
  toLocalDisplay,
} from "@/utils/whatsappPhone";

const STATUS_OPTIONS = [
  { value: "all", label: "Todos los estados" },
  { value: "active", label: "Activo" },
  { value: "inactive", label: "Inactivo" },
  { value: "pending", label: "Pendiente verificación" },
];

const PAGE_SIZE = 10;

function UserAvatar({ user }) {
  const logo = typeof user?.empresa?.logo === "string" ? user.empresa.logo.trim() : "";
  const [failed, setFailed] = useState(false);
  const remote = logo.startsWith("https://") || logo.startsWith("http://");

  if (logo && remote && !failed) {
    return (
      <span className={styles.userIcon}>
        <Image
          src={logo}
          alt=""
          width={40}
          height={40}
          className={styles.userLogo}
          sizes="40px"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span className={styles.userIcon} aria-hidden="true">
      👤
    </span>
  );
}

function RowActionsMenu({ onView, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open || !btnRef.current) return;

    const place = () => {
      const rect = btnRef.current.getBoundingClientRect();
      const menuWidth = 196;
      const menuHeight = menuRef.current?.offsetHeight || 148;
      let top = rect.bottom + 6;
      let left = rect.right - menuWidth;
      if (left < 8) left = 8;
      if (left + menuWidth > window.innerWidth - 8) {
        left = window.innerWidth - menuWidth - 8;
      }
      if (top + menuHeight > window.innerHeight - 8) {
        top = Math.max(8, rect.top - menuHeight - 6);
      }
      setPos({ top, left });
    };

    place();
    const close = () => setOpen(false);
    const onKey = (event) => {
      if (event.key === "Escape") close();
    };
    const onPointer = (event) => {
      if (btnRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      close();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const run = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div className={styles.actions}>
      <button
        ref={btnRef}
        type="button"
        className={styles.menuBtn}
        aria-label="Acciones"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <FaEllipsisV />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className={styles.menu}
            role="menu"
            style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden" }}
          >
            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => run(onView)}>
              <FaEye aria-hidden="true" />
              Ver detalles
            </button>
            <button type="button" role="menuitem" className={styles.menuItem} onClick={() => run(onEdit)}>
              <FaPencilAlt aria-hidden="true" />
              Editar
            </button>
            <button type="button" role="menuitem" className={styles.menuItemDanger} onClick={() => run(onDelete)}>
              <FaTrash aria-hidden="true" />
              Eliminar
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

function Tag({ children, variant = "default" }) {
  return (
    <span className={`${styles.tag} ${styles[`tag_${variant}`]}`}>
      {children}
    </span>
  );
}

function UserModal({ user, onClose, onSave, mode = "view" }) {
  const isEdit = mode === "edit";
  const isCreate = mode === "create";
  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    rnc: String(user?.empresa?.rnc ?? "").replace(/\D/g, "").slice(0, 11),
    whatsappPhone: toLocalDisplay(user?.whatsappPhone ?? ""),
    password: "",
    role: user?.role ?? "user",
    isActive: user?.isActive ?? true,
    isVerified: user?.isVerified ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [dgiiIntakeInfo, setDgiiIntakeInfo] = useState(null);
  const [dgiiBusy, setDgiiBusy] = useState(false);
  const [linkCopied, setLinkCopied] = useState(null);

  useEffect(() => {
    setDgiiIntakeInfo(null);
    if (user) {
      setForm({
        name: user.name ?? "",
        email: user.email ?? "",
        rnc: String(user?.empresa?.rnc ?? "").replace(/\D/g, "").slice(0, 11),
        whatsappPhone: toLocalDisplay(user.whatsappPhone ?? ""),
        password: "",
        role: user.role ?? "user",
        isActive: user.isActive ?? true,
        isVerified: user.isVerified ?? false,
      });
      if (mode === "view" && user.role !== "admin") {
        const userId = user.id || user._id;
        fetch(`/api/dgii-intake/admin?userId=${encodeURIComponent(userId)}`)
          .then((r) => r.json())
          .then((data) => {
            if (data.intake) setDgiiIntakeInfo(data.intake);
          })
          .catch(() => {});
      }
    } else if (isCreate) {
      setForm({
        name: "",
        email: "",
        rnc: "",
        whatsappPhone: "",
        password: "",
        role: "user",
        isActive: true,
        isVerified: false,
      });
    }
  }, [user, isCreate, mode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResetMessage("");
    setSaving(true);
    try {
      const url = isCreate ? "/api/users" : `/api/users/${user.id}`;
      const whatsappNorm = normalizeWhatsappPhone(form.whatsappPhone);
      if (form.whatsappPhone.trim() && !isValidWhatsappPhone(whatsappNorm)) {
        setError(
          "Teléfono WhatsApp inválido. Ingrese 10 dígitos (ej. 8095551234)."
        );
        setSaving(false);
        return;
      }
      const rncNorm = String(form.rnc || "").replace(/\D/g, "").slice(0, 11);
      if (isCreate || form.role !== "admin") {
        if (!rncNorm || (rncNorm.length !== 9 && rncNorm.length !== 11)) {
          setError("El RNC es obligatorio y debe tener 9 u 11 dígitos.");
          setSaving(false);
          return;
        }
      } else if (rncNorm && rncNorm.length !== 9 && rncNorm.length !== 11) {
        setError("El RNC debe tener 9 u 11 dígitos.");
        setSaving(false);
        return;
      }
      const body = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        rnc: rncNorm,
        whatsappPhone: whatsappNorm,
        role: form.role,
        isActive: form.isActive,
        isVerified: form.isVerified,
      };
      if (isCreate) {
        if (!form.password || form.password.length < 8) {
          setError("La contraseña debe tener al menos 8 caracteres");
          setSaving(false);
          return;
        }
        body.password = form.password;
      } else if (form.password) {
        body.password = form.password;
      }

      const method = isCreate ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Error al guardar");
        setSaving(false);
        return;
      }
      if (isCreate && data.dgiiIntake?.url) {
        setDgiiIntakeInfo(data.dgiiIntake);
        setResetMessage(
          "Usuario creado. Copie el enlace DGII e-CF para el cliente."
        );
        onSave?.(data.user);
        setSaving(false);
        return;
      }
      onSave?.(data.user);
      onClose();
    } catch (err) {
      setError("Error de conexión");
    } finally {
      setSaving(false);
    }
  };

  const handleDgiiLink = async (regenerate = false) => {
    const userId = user?.id || user?._id;
    if (!userId) return;
    setDgiiBusy(true);
    setError("");
    try {
      const res = await fetch("/api/dgii-intake/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, regenerate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo generar el enlace DGII");
        return;
      }
      setDgiiIntakeInfo({
        url: data.url,
        expiresAt: data.expiresAt,
        status: data.status,
        completion: data.completion,
      });
      try {
        await navigator.clipboard.writeText(data.url);
        setResetMessage("Enlace DGII generado y copiado al portapapeles");
      } catch {
        setResetMessage("Enlace DGII generado");
      }
    } catch {
      setError("Error de conexión");
    } finally {
      setDgiiBusy(false);
    }
  };

  const handleResendPassword = async () => {
    const userId = user?.id || user?._id;
    if (!userId) return;
    setError("");
    setResetMessage("");
    setResettingPassword(true);
    try {
      const res = await fetch(`/api/users/${userId}/reset-password`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Error al reenviar la contraseña");
        return;
      }
      setResetMessage(
        data.message || "Se envió el enlace de restablecimiento",
      );
    } catch {
      setError("Error de conexión");
    } finally {
      setResettingPassword(false);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        className={isCreate ? `${styles.modal} ${styles.modalCreate}` : styles.modal}
        onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>
            {isCreate
              ? "Agregar usuario"
              : isEdit
                ? "Editar usuario"
                : "Detalles del usuario"}
          </h2>
          <button
            type="button"
            className={styles.modalClose}
            onClick={onClose}
            aria-label="Cerrar">
            ×
          </button>
        </div>

        {mode === "view" ? (
          <div className={styles.viewContent}>
            <div className={styles.viewRow}>
              <span className={styles.viewLabel}>Nombre</span>
              <span className={styles.viewValue}>{user?.name ?? "—"}</span>
            </div>
            <div className={styles.viewRow}>
              <span className={styles.viewLabel}>Email</span>
              <span className={styles.viewValue}>{user?.email ?? "—"}</span>
            </div>
            <div className={styles.viewRow}>
              <span className={styles.viewLabel}>RNC</span>
              <span className={styles.viewValue}>
                {user?.empresa?.rnc
                  ? String(user.empresa.rnc).replace(/\D/g, "")
                  : "—"}
              </span>
            </div>
            <div className={styles.viewRow}>
              <span className={styles.viewLabel}>WhatsApp</span>
              <span className={styles.viewValue}>
                {user?.whatsappPhone ? (
                  <div>
                    {user.whatsappPhone}
                    <span style={{ color: "#64748b", marginLeft: "0.35rem" }}>
                      ({toLocalDisplay(user.whatsappPhone)})
                    </span>
                  </div>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className={styles.viewRow}>
              <span className={styles.viewLabel}>Rol</span>
              <Tag variant={user?.role === "admin" ? "admin" : "user"}>
                {user?.role === "admin" ? "Admin" : "Usuario"}
              </Tag>
            </div>
            <div className={styles.viewRow}>
              <span className={styles.viewLabel}>Estado</span>
              <span className={styles.viewValue}>
                {!user?.isVerified && (
                  <Tag variant="pending">Pendiente verificación</Tag>
                )}
                {user?.isVerified && (
                  <Tag variant={user?.isActive ? "active" : "inactive"}>
                    {user?.isActive ? "Activo" : "Inactivo"}
                  </Tag>
                )}
              </span>
            </div>
            {user?.createdAt && (
              <div className={styles.viewRow}>
                <span className={styles.viewLabel}>Fecha de registro</span>
                <span className={styles.viewValue}>
                  {new Date(user.createdAt).toLocaleDateString("es-ES")}
                </span>
              </div>
            )}
            {user?.role !== "admin" ? (
              <div className={styles.viewRow}>
                <span className={styles.viewLabel}>Formulario DGII</span>
                <span className={styles.viewValue}>
                  {dgiiIntakeInfo?.url ? (
                    <>
                      <a
                        href={dgiiIntakeInfo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ wordBreak: "break-all" }}
                      >
                        {dgiiIntakeInfo.url}
                      </a>
                      {dgiiIntakeInfo.expiresAt ? (
                        <div style={{ marginTop: "0.35rem", fontSize: "0.85em" }}>
                          Vence:{" "}
                          {new Date(dgiiIntakeInfo.expiresAt).toLocaleString(
                            "es-DO"
                          )}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    "Sin enlace todavía"
                  )}
                  <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={styles.btnResend}
                      disabled={dgiiBusy}
                      onClick={() => handleDgiiLink(Boolean(dgiiIntakeInfo?.url))}
                    >
                      {dgiiBusy
                        ? "Generando…"
                        : dgiiIntakeInfo?.url
                          ? "Regenerar enlace"
                          : "Generar enlace DGII"}
                    </button>
                    {dgiiIntakeInfo?.url ? (
                      <button
                        type="button"
                        className={styles.btnResend}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(dgiiIntakeInfo.url);
                            setLinkCopied("ok");
                          } catch {
                            setLinkCopied("error");
                          }
                          setTimeout(() => setLinkCopied(null), 2000);
                        }}
                      >
                        {linkCopied === "ok"
                          ? "¡Copiado!"
                          : linkCopied === "error"
                            ? "No se pudo copiar"
                            : "Copiar enlace"}
                      </button>
                    ) : null}
                    {user?.whatsappPhone && dgiiIntakeInfo?.url ? (
                      <a
                        className={styles.btnResend}
                        href={buildWhatsappIntakeLink(
                          user.whatsappPhone,
                          dgiiIntakeInfo.url,
                          user?.name || ""
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ textDecoration: "none" }}
                      >
                        enviar link
                      </a>
                    ) : null}
                  </div>
                </span>
              </div>
            ) : null}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className={styles.form}
            autoComplete="off"
          >
            {error && <div className={styles.formError}>{error}</div>}
            {resetMessage && (
              <div className={styles.formSuccess}>{resetMessage}</div>
            )}
            {dgiiIntakeInfo?.url ? (
              <div className={styles.formSuccess}>
                Enlace DGII e-CF (30 días):
                <div style={{ wordBreak: "break-all", marginTop: "0.35rem" }}>
                  <a
                    href={dgiiIntakeInfo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {dgiiIntakeInfo.url}
                  </a>
                </div>
                <button
                  type="button"
                  className={styles.btnResend}
                  style={{ marginTop: "0.5rem" }}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(dgiiIntakeInfo.url);
                      setResetMessage("Enlace copiado");
                    } catch {
                      setResetMessage("Copie el enlace manualmente");
                    }
                  }}
                >
                  Copiar enlace
                </button>
              </div>
            ) : null}
            <div className={styles.formGroup}>
              <label htmlFor="um-name">Nombre</label>
              <input
                id="um-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                required
                minLength={3}
                maxLength={50}
                placeholder="Nombre completo"
                autoComplete="off"
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="um-email">Email</label>
              <input
                id="um-email"
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                required
                placeholder="correo@ejemplo.com"
                autoComplete="off"
              />
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="um-rnc">
                RNC{" "}
                <span aria-hidden="true" style={{ color: "#dc2626" }}>
                  *
                </span>
              </label>
              <input
                id="um-rnc"
                value={form.rnc}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    rnc: e.target.value.replace(/\D/g, "").slice(0, 11),
                  }))
                }
                required
                inputMode="numeric"
                minLength={9}
                maxLength={11}
                placeholder="9 u 11 dígitos"
                autoComplete="off"
              />
              <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                Obligatorio. Se guarda en los datos de empresa del usuario.
              </span>
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="um-whatsapp">Teléfono WhatsApp</label>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <span
                  style={{
                    flexShrink: 0,
                    fontWeight: 600,
                    color: "#475569",
                    fontSize: "0.9rem",
                  }}
                  aria-hidden
                >
                  +1
                </span>
                <input
                  id="um-whatsapp"
                  type="tel"
                  value={form.whatsappPhone}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      whatsappPhone: formatWhatsappPhoneRealtime(e.target.value),
                    }))
                  }
                  placeholder="8095551234"
                  autoComplete="tel"
                  inputMode="numeric"
                  style={{ flex: 1 }}
                />
              </div>
              <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                Solo 10 dígitos. Se guarda como +1… (ej. 8095551234 → +18095551234)
              </span>
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="um-password">
                Contraseña {isEdit && "(dejar en blanco para no cambiar)"}
              </label>
              <input
                id="um-password"
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm((f) => ({ ...f, password: e.target.value }))
                }
                required={isCreate}
                minLength={isCreate ? 8 : undefined}
                placeholder={isCreate ? "Mínimo 8 caracteres" : "••••••••"}
                autoComplete="new-password"
              />
              {isEdit && (
                <button
                  type="button"
                  className={styles.btnResend}
                  onClick={handleResendPassword}
                  disabled={resettingPassword || saving}>
                  {resettingPassword
                    ? "Enviando…"
                    : "Reenviar contraseña"}
                </button>
              )}
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="um-role">Rol</label>
              <select
                id="um-role"
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value }))
                }>
                <option value="user">Usuario</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className={styles.formRow}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, isActive: e.target.checked }))
                  }
                />
                Usuario activo
              </label>
            </div>
            {!isCreate && (
              <div className={styles.formRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={form.isVerified}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, isVerified: e.target.checked }))
                    }
                  />
                  Email verificado
                </label>
              </div>
            )}
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={onClose}>
                Cancelar
              </button>
              <button
                type="submit"
                className={styles.btnPrimary}
                disabled={saving}>
                {saving
                  ? "Guardando…"
                  : isCreate
                    ? "Crear usuario"
                    : "Guardar cambios"}
              </button>
            </div>
          </form>
        )}

        {mode === "view" && (
          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onClose}>
              Cerrar
            </button>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => onSave?.("edit", user)}>
              Editar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function DeleteConfirmModal({ user, onClose, onConfirm }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setError("");
    setDeleting(true);
    try {
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Error al eliminar");
        setDeleting(false);
        return;
      }
      onConfirm?.();
      onClose();
    } catch {
      setError("Error de conexión");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>Eliminar usuario</h2>
          <button
            type="button"
            className={styles.modalClose}
            onClick={onClose}
            aria-label="Cerrar">
            ×
          </button>
        </div>
        <p className={styles.deleteText}>
          ¿Estás seguro de que quieres eliminar a <strong>{user?.name}</strong>{" "}
          ({user?.email})? Esta acción no se puede deshacer.
        </p>
        {error && <div className={styles.formError}>{error}</div>}
        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className={styles.btnDanger}
            onClick={handleDelete}
            disabled={deleting}>
            {deleting ? "Eliminando…" : "Eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [modal, setModal] = useState(null); // { type: 'view'|'edit'|'create'|'delete', user?: {} }

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (status !== "all") params.set("status", status);
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      const res = await fetch(`/api/users?${params}`);
      if (!res.ok) throw new Error("Error al cargar usuarios");
      const data = await res.json();
      setUsers(data.users || []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch (err) {
      setUsers([]);
      setTotal(0);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleStatusChange = (e) => {
    setStatus(e.target.value);
    setPage(1);
  };

  const handleModalSave = (payload) => {
    if (payload === "edit" && modal?.user) {
      setModal({ type: "edit", user: modal.user });
      return;
    }
    setModal(null);
    fetchUsers();
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Usuarios</h1>
          <p className={styles.subtitle}>Gestiona los usuarios registrados</p>
        </div>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setModal({ type: "create", user: null })}>
          <span className={styles.addIcon}>+</span>
          Agregar usuario
        </button>
      </header>

      <div className={styles.toolbar}>
        <form onSubmit={handleSearchSubmit} className={styles.searchForm}>
          <span className={styles.searchIcon} aria-hidden>
            🔍
          </span>
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Buscar usuarios..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </form>
        <select
          className={styles.filterSelect}
          value={status}
          onChange={handleStatusChange}
          aria-label="Filtrar por estado">
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.tableWrap}>
        {loading ? (
          <div className={styles.loading}>Cargando usuarios…</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>USUARIO</th>
                <th>EMAIL</th>
                <th>ROL</th>
                <th>ESTADO</th>
                <th className={styles.actionsHead}>ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>
                    No hay usuarios que coincidan con los filtros.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr
                    key={u.id || u._id}
                    className={`${styles.tableRow} ${styles.tableRowClickable}`}
                    tabIndex={0}
                    aria-label={`Ver detalles de ${u.name}`}
                    onClick={() => setModal({ type: "view", user: u })}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setModal({ type: "view", user: u });
                      }
                    }}
                  >
                    <td data-label="Usuario">
                      <div className={styles.userCell}>
                        <UserAvatar user={u} />
                        <div>
                          <span className={styles.userName}>{u.name}</span>
                          <span className={styles.userEmailSmall}>
                            {u.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td data-label="Email">{u.email}</td>
                    <td data-label="Rol">
                      <Tag variant={u.role === "admin" ? "admin" : "user"}>
                        {u.role === "admin" ? "Admin" : "Usuario"}
                      </Tag>
                    </td>
                    <td data-label="Estado">
                      {!u.isVerified && <Tag variant="pending">Pendiente</Tag>}
                      {u.isVerified && (
                        <Tag variant={u.isActive ? "active" : "inactive"}>
                          {u.isActive ? "Activo" : "Inactivo"}
                        </Tag>
                      )}
                    </td>
                    <td
                      data-label="Acciones"
                      className={styles.actionsCell}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowActionsMenu
                        onView={() => setModal({ type: "view", user: u })}
                        onEdit={() => setModal({ type: "edit", user: u })}
                        onDelete={() => setModal({ type: "delete", user: u })}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {!loading && total > 0 && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            Mostrando {users.length} de {total} usuarios
          </span>
          <div className={styles.paginationControls}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Página anterior">
              ←
            </button>
            <span className={styles.pageNum}>
              Página {page} de {totalPages}
            </span>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Página siguiente">
              →
            </button>
          </div>
        </div>
      )}

      {modal?.type === "delete" && modal.user && (
        <DeleteConfirmModal
          user={modal.user}
          onClose={() => setModal(null)}
          onConfirm={fetchUsers}
        />
      )}

      {modal?.type === "view" && modal.user && (
        <UserModal
          user={modal.user}
          mode="view"
          onClose={() => setModal(null)}
          onSave={(action, u) =>
            action === "edit" &&
            setModal({ type: "edit", user: u || modal.user })
          }
        />
      )}

      {modal?.type === "edit" && modal.user && (
        <UserModal
          user={modal.user}
          mode="edit"
          onClose={() => setModal(null)}
          onSave={handleModalSave}
        />
      )}

      {modal?.type === "create" && (
        <UserModal
          user={null}
          mode="create"
          onClose={() => setModal(null)}
          onSave={handleModalSave}
        />
      )}
    </div>
  );
}
