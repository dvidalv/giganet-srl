import mongoose from "mongoose";

/**
 * Aviso al administrador de que una empresa quedó bloqueada por iguala impaga.
 * Uno solo por empresa y período impago (`periodo` es el mes más antiguo sin pago que causa
 * el bloqueo), aunque el cliente intente emitir muchas veces o el cron corra cada día.
 */
const folioIgualaAvisoSchema = new mongoose.Schema(
  {
    empresa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    periodo: {
      type: String,
      required: true,
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, "Período inválido (AAAA-MM)"],
    },
    /** Día (AAAA-MM-DD, hora RD) desde el que la empresa está bloqueada. */
    bloqueaDesde: { type: String, default: "" },
    mensaje: { type: String, default: "" },
    emailEnviadoEn: { type: Date, default: null },
    emailError: { type: String, default: "" },
    emailIntentos: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "folios_iguala_avisos" },
);

folioIgualaAvisoSchema.index({ empresa: 1, periodo: 1 }, { unique: true });

const FolioIgualaAviso =
  mongoose.models.FolioIgualaAviso ||
  mongoose.model("FolioIgualaAviso", folioIgualaAvisoSchema);

export default FolioIgualaAviso;
