import mongoose from "mongoose";

/**
 * Pago mensual de iguala registrado por un administrador de Giganet.
 * `periodo` es el mes cubierto (YYYY-MM). Solo puede haber un pago "registrado" por empresa y
 * período; un pago anulado queda en el historial y deja el período otra vez sin pago.
 */
const folioIgualaPagoSchema = new mongoose.Schema(
  {
    empresa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    periodo: {
      type: String,
      required: [true, "El período es requerido"],
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, "Período inválido (AAAA-MM)"],
    },
    monto: {
      type: Number,
      required: [true, "El monto es requerido"],
      min: [0, "El monto no puede ser negativo"],
    },
    fechaPago: {
      type: String,
      required: [true, "La fecha de pago es requerida"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Fecha de pago inválida (AAAA-MM-DD)"],
    },
    metodo: { type: String, default: "", maxlength: 60 },
    /** Banco de origen; solo cuando el método es transferencia. */
    banco: { type: String, default: "", maxlength: 60 },
    referencia: { type: String, default: "", maxlength: 120 },
    observaciones: { type: String, default: "", maxlength: 500 },
    estado: {
      type: String,
      enum: ["registrado", "anulado"],
      default: "registrado",
    },
    motivoAnulacion: { type: String, default: "", maxlength: 500 },
    anuladoEn: { type: Date, default: null },
    anuladoPor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    admin: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    adminEmail: { type: String, default: "" },
  },
  { timestamps: true, collection: "folios_iguala_pagos" },
);

folioIgualaPagoSchema.index(
  { empresa: 1, periodo: 1 },
  { unique: true, partialFilterExpression: { estado: "registrado" } },
);

const FolioIgualaPago =
  mongoose.models.FolioIgualaPago ||
  mongoose.model("FolioIgualaPago", folioIgualaPagoSchema);

export default FolioIgualaPago;
