"use client";

import { useCallback, useEffect, useState } from "react";
import compStyles from "./EmpresaAdminForm.module.css";
import styles from "./EmpresaFolios.module.css";
import CampoFecha from "./CampoFecha";
import MoneyInput from "./MoneyInput";
import { fetchJson, formatDia, formatFechaHora } from "./foliosUi";
import {
  BANCOS_IGUALA,
  METODOS_PAGO_IGUALA,
  METODO_TRANSFERENCIA,
  primerPeriodoCobrable,
} from "@/lib/folios/iguala";

const ETIQUETAS_ESTADO = {
  NO_APLICA: "Sin iguala",
  AL_DIA: "Al día",
  VENCIDO: "Pago vencido",
  BLOQUEADO: "Bloqueada",
};

const CLASE_ESTADO = {
  AL_DIA: "estado_VIGENTE",
  VENCIDO: "estado_POR_VENCER",
  BLOQUEADO: "estado_VENCIDO",
};

const ETIQUETAS_ACCION_IGUALA = {
  IGUALA_ACTIVADA: "Iguala activada",
  IGUALA_DESACTIVADA: "Iguala desactivada",
  IGUALA_CONFIGURADA: "Iguala modificada",
  IGUALA_PAGO_REGISTRADO: "Pago registrado",
  IGUALA_PAGO_ANULADO: "Pago anulado",
};

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-03" -> "marzo 2026" */
export function formatPeriodo(periodo) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(periodo ?? ""));
  return m ? `${MESES[Number(m[2]) - 1]} ${m[1]}` : "—";
}

function formatMonto(n) {
  if (n === null || n === undefined) return "—";
  return `RD$ ${Number(n).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function diaValido(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
}

function formConfig(cfg, hoy) {
  const diaVencimiento = cfg.diaVencimiento != null ? String(cfg.diaVencimiento) : "5";
  return {
    monto: cfg.monto != null ? String(cfg.monto) : "",
    diaVencimiento,
    diasGracia: String(cfg.diasGracia ?? 5),
    // Al activar: el primer mes cuyo pago todavía no vence (hoy 20 con vencimiento el 18 -> mes siguiente).
    periodoInicio: cfg.periodoInicio || primerPeriodoCobrable(diaValido(diaVencimiento), hoy),
    // Mientras el admin no elija el mes a mano, se recalcula al cambiar el día de vencimiento.
    inicioAutomatico: !cfg.activa,
  };
}

function formPago(iguala) {
  const sugerido = iguala.pendientes[0]?.periodo || iguala.proximoVencimiento?.periodo || iguala.hoy.slice(0, 7);
  return {
    periodo: sugerido,
    monto: iguala.configuracion.monto != null ? String(iguala.configuracion.monto) : "",
    fechaPago: iguala.hoy,
    metodo: "",
    banco: "",
    referencia: "",
    observaciones: "",
  };
}

/** Ejemplo con los valores del formulario: "Con vencimiento el día 5 y 5 días de gracia, ..." */
function textoEjemploGracia(config) {
  const dia = Number(config.diaVencimiento);
  const gracia = Number(config.diasGracia);
  if (!Number.isInteger(dia) || dia < 1 || dia > 31 || config.diasGracia === "" || !Number.isInteger(gracia) || gracia < 1) {
    return "";
  }
  const desde = dia + gracia;
  const cuando = desde <= 28 ? `desde el día ${desde} del mismo mes` : `${gracia} días después del vencimiento`;
  return `Con vencimiento el día ${dia} y ${gracia} día${gracia === 1 ? "" : "s"} de gracia, un mes sin pago bloquea la emisión ${cuando}.`;
}

function sumarDiasDia(dia, n) {
  const [y, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * Aviso si el primer mes cobrado ya venció: al activar, ese mes queda pendiente de inmediato
 * (y bloqueado si también pasaron los días de gracia) hasta que se registre su pago.
 */
function avisoPrimerMes(config, hoy) {
  const m = /^(\d{4})-(\d{2})$/.exec(config.periodoInicio || "");
  const dia = Number(config.diaVencimiento);
  const gracia = Number(config.diasGracia);
  if (!m || !Number.isInteger(dia) || dia < 1 || dia > 31 || !Number.isInteger(gracia) || gracia < 1) return null;
  const ultimo = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  const vence = `${config.periodoInicio}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
  if (vence >= hoy) return null;
  const bloqueo = sumarDiasDia(vence, gracia);
  const mes = formatPeriodo(config.periodoInicio);
  const consecuencia =
    bloqueo <= hoy
      ? `la empresa quedará bloqueada desde ya (el bloqueo era el ${formatDia(bloqueo)})`
      : `quedará como pago vencido y se bloqueará el ${formatDia(bloqueo)}`;
  return `El pago de ${mes} venció el ${formatDia(vence)}: al guardar, si no registras ese pago, ${consecuencia}. Si ${mes} no se cobra, elige el mes siguiente como primer mes cobrado.`;
}

export function EstadoIgualaBadge({ estado }) {
  return (
    <span className={`${compStyles.compEstado} ${styles[CLASE_ESTADO[estado]] ?? ""}`}>
      {ETIQUETAS_ESTADO[estado] ?? estado}
    </span>
  );
}

export default function EmpresaIgualaPanel({ userId }) {
  const [iguala, setIguala] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState(null);
  const [pago, setPago] = useState(null);
  const [anulando, setAnulando] = useState(null);

  const url = `/api/users/${userId}/folios/iguala`;

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIguala(await fetchJson(url));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function enviar(fn, exito) {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const data = await fn();
      setIguala(data.iguala ?? data);
      setMessage(exito);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function guardarConfig(e, activar) {
    e?.preventDefault();
    const body = activar === false
      ? { activa: false, motivo: config?.motivo || "" }
      : {
          activa: true,
          monto: config.monto,
          diaVencimiento: Number(config.diaVencimiento),
          diasGracia: config.diasGracia === "" ? null : Number(config.diasGracia),
          periodoInicio: config.periodoInicio,
        };
    const ok = await enviar(
      () => fetchJson(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      activar === false ? "Iguala desactivada." : "Iguala guardada.",
    );
    if (ok) setConfig(null);
  }

  async function registrarPago(e) {
    e.preventDefault();
    const ok = await enviar(
      () => fetchJson(`${url}/pagos`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pago) }),
      `Pago de ${formatPeriodo(pago.periodo)} registrado.`,
    );
    if (ok) setPago(null);
  }

  async function anularPago(e) {
    e.preventDefault();
    const ok = await enviar(
      () =>
        fetchJson(`${url}/pagos/${anulando.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ motivo: anulando.motivo }),
        }),
      `Pago de ${formatPeriodo(anulando.periodo)} anulado.`,
    );
    if (ok) setAnulando(null);
  }

  if (loading && !iguala) {
    return (
      <section className={compStyles.compSection}>
        <p className={compStyles.compEmpty}>Cargando iguala…</p>
      </section>
    );
  }

  if (!iguala) {
    return (
      <section className={compStyles.compSection}>
        <p className={compStyles.compMsgError} role="alert">{error || "No se pudo cargar la iguala."}</p>
        <button type="button" className={compStyles.compRefresh} onClick={cargar}>Reintentar</button>
      </section>
    );
  }

  const cfg = iguala.configuracion;
  const vencidos = iguala.pendientes.filter((p) => p.situacion !== "POR_VENCER");

  return (
    <section className={compStyles.compSection} aria-labelledby="iguala-heading">
      <div className={compStyles.compHeader}>
        <div>
          <h2 id="iguala-heading" className={compStyles.compTitle}>Iguala mensual</h2>
          <p className={compStyles.compSubtitle}>
            Para clientes que pagan una cuota mensual. Si un mes queda sin pago registrado, el
            cliente no puede emitir comprobantes al agotarse sus días de gracia después del
            vencimiento, sin importar la modalidad de folios.
          </p>
        </div>
        <div className={compStyles.compHeaderActions}>
          <EstadoIgualaBadge estado={iguala.estado} />
          <button type="button" className={compStyles.compRefresh} onClick={cargar} disabled={saving}>
            Actualizar
          </button>
        </div>
      </div>

      {message && <p className={compStyles.compMsgSuccess} role="status">{message}</p>}
      {error && <p className={compStyles.compMsgError} role="alert">{error}</p>}

      {iguala.empresa.ambiente === "demo" && cfg.activa && (
        <p className={`${styles.note} ${styles.noteWarn}`}>
          Esta empresa emite en el ambiente de pruebas (demo): el bloqueo por iguala solo se aplica en Producción.
        </p>
      )}

      {iguala.estado === "BLOQUEADO" && (
        <p className={compStyles.compMsgError} role="alert">
          <strong>Emisión bloqueada desde el {formatDia(iguala.bloqueaDesde)}</strong> por{" "}
          {vencidos.length === 1 ? "un mes" : `${vencidos.length} meses`} sin pago:{" "}
          {vencidos.map((p) => formatPeriodo(p.periodo)).join(", ")}.
        </p>
      )}
      {iguala.estado === "VENCIDO" && (
        <p className={compStyles.compMsgWarning} role="status">
          Pago de {formatPeriodo(vencidos[0].periodo)} vencido el {formatDia(vencidos[0].vencimiento)}.
          Si no se registra, la emisión se bloquea el {formatDia(vencidos[0].bloqueo)}.
        </p>
      )}

      {!cfg.activa && !config && (
        <div className={styles.toolbar}>
          <p className={styles.subtle}>Esta empresa no tiene iguala: no se le exigen pagos mensuales.</p>
          <button
            type="button"
            className={compStyles.compBtnPrimary}
            onClick={() => setConfig(formConfig(cfg, iguala.hoy))}
            disabled={saving}
          >
            Activar iguala
          </button>
        </div>
      )}

      {cfg.activa && !config && (
        <>
          <div className={styles.metrics}>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Cuota mensual</span>
              <span className={styles.metricValue}>{formatMonto(cfg.monto)}</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Vence cada mes</span>
              <span className={styles.metricValue}>Día {cfg.diaVencimiento}</span>
              <span className={styles.metricHint}>
                {`${iguala.diasGracia} día${iguala.diasGracia === 1 ? "" : "s"} de gracia`}
              </span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricLabel}>Cobrada desde</span>
              <span className={styles.metricValue}>{formatPeriodo(cfg.periodoInicio)}</span>
            </div>
            {vencidos.length > 0 ? (
              <div className={styles.metric}>
                <span className={styles.metricLabel}>
                  {vencidos.length === 1 ? "Pago pendiente" : `${vencidos.length} pagos pendientes`}
                </span>
                <span className={styles.metricValue}>{formatPeriodo(vencidos[0].periodo)}</span>
                <span className={styles.metricHint}>
                  Venció el {formatDia(vencidos[0].vencimiento)} ·{" "}
                  {iguala.estado === "BLOQUEADO"
                    ? `bloqueada desde el ${formatDia(iguala.bloqueaDesde)}`
                    : `se bloquea el ${formatDia(vencidos[0].bloqueo)}`}
                </span>
              </div>
            ) : (
              <div className={styles.metric}>
                <span className={styles.metricLabel}>Próximo pago</span>
                <span className={styles.metricValue}>{formatPeriodo(iguala.proximoVencimiento?.periodo)}</span>
                <span className={styles.metricHint}>
                  Vence el {formatDia(iguala.proximoVencimiento?.vencimiento)} · bloqueo el{" "}
                  {formatDia(iguala.proximoVencimiento?.bloqueo)} si no se registra
                </span>
              </div>
            )}
          </div>
          <div className={styles.toolbar}>
            {!pago && (
              <button type="button" className={compStyles.compBtnPrimary} onClick={() => setPago(formPago(iguala))} disabled={saving}>
                Registrar pago
              </button>
            )}
            <button type="button" className={compStyles.compBtn} onClick={() => setConfig(formConfig(cfg, iguala.hoy))} disabled={saving}>
              Modificar iguala
            </button>
          </div>
        </>
      )}

      {config && (
        <form className={compStyles.compCreate} onSubmit={(e) => guardarConfig(e, true)}>
          <h3 className={compStyles.compCreateTitle}>{cfg.activa ? "Modificar iguala" : "Activar iguala"}</h3>
          <div className={compStyles.compEditorGrid}>
            <label>
              Cuota mensual (RD$)
              <MoneyInput
                className={compStyles.compModalInput}
                value={config.monto}
                onValueChange={(monto) => setConfig((c) => ({ ...c, monto }))}
                placeholder="Ej. 5,000.00"
                disabled={saving}
              />
            </label>
            <label>
              Día de vencimiento *
              <input
                type="number"
                min={1}
                max={31}
                required
                className={compStyles.compModalInput}
                value={config.diaVencimiento}
                onChange={(e) => {
                  const valor = e.target.value;
                  setConfig((c) => {
                    const dia = diaValido(valor);
                    return {
                      ...c,
                      diaVencimiento: valor,
                      periodoInicio:
                        c.inicioAutomatico && dia ? primerPeriodoCobrable(dia, iguala.hoy) : c.periodoInicio,
                    };
                  });
                }}
                disabled={saving}
              />
            </label>
            <label>
              Días de gracia *
              <input
                type="number"
                min={1}
                max={60}
                required
                className={compStyles.compModalInput}
                value={config.diasGracia}
                onChange={(e) => setConfig((c) => ({ ...c, diasGracia: e.target.value }))}
                disabled={saving}
              />
            </label>
            <label>
              Primer mes cobrado *
              <input
                type="month"
                required
                className={compStyles.compModalInput}
                value={config.periodoInicio}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, periodoInicio: e.target.value, inicioAutomatico: false }))
                }
                disabled={saving}
              />
            </label>
          </div>
          {(() => {
            // Solo al activar o al cambiar el primer mes: con la iguala en curso, los meses pasados ya se cobraron.
            const cambiaInicio = !cfg.activa || config.periodoInicio !== cfg.periodoInicio;
            const aviso = cambiaInicio ? avisoPrimerMes(config, iguala.hoy) : null;
            return aviso ? <p className={compStyles.compMsgWarning}>{aviso}</p> : null;
          })()}
          <p className={compStyles.compCreateHint}>
            Se exige un pago por cada mes desde el primer mes cobrado. {textoEjemploGracia(config)} El
            cliente no puede emitir hasta que se registre el pago. En meses más cortos vence el último día.
          </p>
          {cfg.activa && (
            <label className={compStyles.compEditorFull}>
              Motivo para desactivar (si pasa a pago completo)
              <input
                type="text"
                className={compStyles.compModalInput}
                value={config.motivo || ""}
                onChange={(e) => setConfig((c) => ({ ...c, motivo: e.target.value }))}
                disabled={saving}
              />
            </label>
          )}
          <div className={compStyles.compEditorActions}>
            <button type="submit" className={compStyles.compBtnPrimary} disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </button>
            {cfg.activa && (
              <button type="button" className={compStyles.compBtnDanger} onClick={() => guardarConfig(null, false)} disabled={saving}>
                Desactivar iguala
              </button>
            )}
            <button type="button" className={compStyles.compBtn} onClick={() => setConfig(null)} disabled={saving}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {pago && (
        <form className={compStyles.compCreate} onSubmit={registrarPago}>
          <h3 className={compStyles.compCreateTitle}>Registrar pago de iguala</h3>
          <div className={compStyles.compEditorGrid}>
            <label>
              Mes pagado *
              <input
                type="month"
                required
                min={cfg.periodoInicio || undefined}
                className={compStyles.compModalInput}
                value={pago.periodo}
                onChange={(e) => setPago((p) => ({ ...p, periodo: e.target.value }))}
                disabled={saving}
              />
            </label>
            <label>
              Monto (RD$) *
              <MoneyInput
                required
                className={compStyles.compModalInput}
                value={pago.monto}
                onValueChange={(monto) => setPago((p) => ({ ...p, monto }))}
                disabled={saving}
              />
            </label>
            <label>
              Fecha de pago *
              <CampoFecha
                required
                value={pago.fechaPago}
                onChange={(dia) => setPago((p) => ({ ...p, fechaPago: dia }))}
                disabled={saving}
              />
            </label>
            <label>
              Método
              <select
                className={compStyles.compModalInput}
                value={pago.metodo}
                onChange={(e) => setPago((p) => ({ ...p, metodo: e.target.value, banco: "" }))}
                disabled={saving}
              >
                <option value="">Seleccionar…</option>
                {METODOS_PAGO_IGUALA.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            {pago.metodo === METODO_TRANSFERENCIA && (
              <label>
                Banco de origen *
                <select
                  required
                  className={compStyles.compModalInput}
                  value={pago.banco}
                  onChange={(e) => setPago((p) => ({ ...p, banco: e.target.value }))}
                  disabled={saving}
                >
                  <option value="">Seleccionar…</option>
                  {BANCOS_IGUALA.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Referencia
              <input
                type="text"
                className={compStyles.compModalInput}
                value={pago.referencia}
                onChange={(e) => setPago((p) => ({ ...p, referencia: e.target.value }))}
                disabled={saving}
              />
            </label>
            <label className={compStyles.compEditorFull}>
              Observaciones
              <input
                type="text"
                className={compStyles.compModalInput}
                value={pago.observaciones}
                onChange={(e) => setPago((p) => ({ ...p, observaciones: e.target.value }))}
                disabled={saving}
              />
            </label>
          </div>
          <div className={compStyles.compEditorActions}>
            <button type="submit" className={compStyles.compBtnPrimary} disabled={saving}>
              {saving ? "Guardando…" : "Registrar pago"}
            </button>
            <button type="button" className={compStyles.compBtn} onClick={() => setPago(null)} disabled={saving}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {iguala.pagos.length > 0 && (
        <>
          <h3 className={styles.sectionTitle}>Pagos registrados</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Mes</th>
                  <th scope="col" className={styles.num}>Monto</th>
                  <th scope="col">Fecha de pago</th>
                  <th scope="col">Método / banco / referencia</th>
                  <th scope="col">Registrado por</th>
                  <th scope="col">Estado</th>
                  <th scope="col" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {iguala.pagos.map((p) => (
                  <tr key={p.id} className={p.estado === "anulado" ? styles.muted : undefined}>
                    <td>{formatPeriodo(p.periodo)}</td>
                    <td className={styles.num}>{formatMonto(p.monto)}</td>
                    <td>{formatDia(p.fechaPago)}</td>
                    <td>{[p.metodo, p.banco, p.referencia].filter(Boolean).join(" · ") || "—"}</td>
                    <td>{p.adminEmail || "—"}</td>
                    <td title={p.motivoAnulacion || undefined}>
                      {p.estado === "anulado" ? `Anulado: ${p.motivoAnulacion}` : "Registrado"}
                    </td>
                    <td>
                      {p.estado === "registrado" && (
                        <button
                          type="button"
                          className={styles.linkBtn}
                          onClick={() => setAnulando({ id: p.id, periodo: p.periodo, motivo: "" })}
                          disabled={saving}
                        >
                          Anular
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {anulando && (
        <form className={compStyles.compCreate} onSubmit={anularPago}>
          <h3 className={compStyles.compCreateTitle}>Anular pago de {formatPeriodo(anulando.periodo)}</h3>
          <p className={compStyles.compCreateHint}>
            El mes vuelve a quedar sin pago; si ya pasaron los días de gracia, el cliente queda bloqueado.
          </p>
          <label className={compStyles.compEditorFull}>
            Motivo *
            <input
              type="text"
              required
              className={compStyles.compModalInput}
              value={anulando.motivo}
              onChange={(e) => setAnulando((a) => ({ ...a, motivo: e.target.value }))}
              disabled={saving}
            />
          </label>
          <div className={compStyles.compEditorActions}>
            <button type="submit" className={compStyles.compBtnDanger} disabled={saving}>Anular pago</button>
            <button type="button" className={compStyles.compBtn} onClick={() => setAnulando(null)} disabled={saving}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {iguala.auditoria.length > 0 && (
        <details style={{ marginTop: "0.85rem" }}>
          <summary className={styles.subtle}>Historial de la iguala</summary>
          <ul className={styles.historyList}>
            {iguala.auditoria.map((a) => (
              <li key={a.id} className={styles.historyItem}>
                <strong>{ETIQUETAS_ACCION_IGUALA[a.accion] ?? a.accion}</strong>
                {a.motivo ? ` — ${a.motivo}` : ""}
                <span className={styles.historyMeta}>
                  {formatFechaHora(a.createdAt)} · {a.adminEmail || "sistema"}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
