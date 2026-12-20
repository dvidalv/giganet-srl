import { Schema, model, models } from "mongoose";
import { connectDB } from "@/lib/mongoDB";

// Promesa compartida: todos los callers esperan la misma conexión (evita race)
let connectionPromise = null;

const ensureConnection = async () => {
  const mongoose = await import("mongoose");
  if (mongoose.default.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = connectDB();
  }
  await connectionPromise;
};

const userSchema = new Schema(
  {
    email: {
      type: String,
      unique: true,
      required: [true, "Email is required"],
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address"],
    },
    /**
     * Opcional. Si se define, debe ser único (índice sparse).
     * Normalizar a minúsculas antes de guardar.
     */
    username: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [30, "El nombre de usuario no puede exceder 30 caracteres"],
      match: [
        /^[a-z0-9._-]{3,30}$/,
        "El nombre de usuario debe tener 3 a 30 caracteres (letras, números, punto, guion o guion bajo)",
      ],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters long"],
      select: false, // No mostrar la contraseña en las consultas
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      minlength: [3, "Name must be at least 3 characters long"],
      maxlength: [50, "Name must be less than 50 characters long"],
    },
    /** Teléfono WhatsApp E.164 RD/NANP, ej. +18095551234 (UI: 10 dígitos locales) */
    whatsappPhone: {
      type: String,
      default: "",
      trim: true,
      maxlength: [20, "El teléfono de WhatsApp no puede exceder 20 caracteres"],
      match: [
        /^$|^\+1\d{10}$/,
        "Teléfono WhatsApp inválido (se espera +1 y 10 dígitos, ej. +18095551234)",
      ],
    },
    image: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    isVerified: {
      type: Boolean,
      default: false, // Por defecto no está verificado
    },
    isActive: {
      type: Boolean,
      default: true, // Por defecto el usuario está activo
    },
    empresa: {
      nombre: {
        type: String,
        default: "",
        maxlength: [
          100,
          "El nombre de la empresa no puede exceder 100 caracteres",
        ],
      },
      logo: {
        type: String,
        default: "",
      },
      rnc: {
        type: String,
        default: "",
        maxlength: [11, "El RNC/cédula no puede exceder 11 caracteres"],
      },
      razonSocial: {
        type: String,
        default: "",
        maxlength: [100, "La razón social no puede exceder 100 caracteres"],
      },
      direccion: {
        type: String,
        default: "",
      },
      ciudad: {
        type: String,
        default: "",
      },
      telefono: {
        type: String,
        default: "",
        maxlength: [20, "El teléfono no puede exceder 20 caracteres"],
      },
      email: {
        type: String,
        default: "",
        match: [/^$|^\S+@\S+\.\S+$/, "Por favor ingrese un email válido"],
      },
      theFactoryUsuarioDemo: {
        type: String,
        default: "",
        trim: true,
        maxlength: [100, "El usuario demo de The Factory no puede exceder 100 caracteres"],
      },
      theFactoryClaveDemoEnc: {
        type: String,
        default: "",
        select: false,
      },
      theFactoryCredsDemoUpdatedAt: {
        type: Date,
        default: null,
      },
      theFactoryUsuarioProduction: {
        type: String,
        default: "",
        trim: true,
        maxlength: [100, "El usuario producción de The Factory no puede exceder 100 caracteres"],
      },
      theFactoryClaveProductionEnc: {
        type: String,
        default: "",
        select: false,
      },
      theFactoryCredsProductionUpdatedAt: {
        type: Date,
        default: null,
      },
      /** Ambiente de API The Factory HKA para esta cuenta (afecta URL base al emitir/consultar). */
      theFactoryAmbiente: {
        type: String,
        enum: ["production", "demo"],
        default: "demo",
      },
      /**
       * Control comercial de folios e-CF. Sin este subdocumento (clientes previos)
       * la empresa se trata como ILIMITADO.
       */
      folios: {
        modalidad: {
          type: String,
          enum: ["ILIMITADO", "CONTROLADO"],
          default: "ILIMITADO",
        },
        /**
         * % del límite emitible bajo el cual se avisa por email a Giganet; null = desactivada.
         * Sin default en el esquema: si no existe se usa ALERTA_MINIMA_PCT_DEFECTO (lib/folios/estado.js).
         */
        alertaMinimaPct: {
          type: Number,
          min: 1,
          max: 90,
        },
        /**
         * Iguala (pago mensual a Giganet). Independiente de la modalidad: si está activa, un mes
         * sin pago registrado bloquea la emisión desde `diasGracia` días después de su
         * vencimiento (lib/folios/iguala.js). Sin este subdocumento la empresa no tiene iguala.
         */
        iguala: {
          activa: { type: Boolean, default: false },
          monto: { type: Number, min: 0, default: null },
          /** Día del mes en que vence cada pago (1–31; en meses más cortos, el último día). */
          diaVencimiento: { type: Number, min: 1, max: 31, default: null },
          /** Días después del vencimiento en que se bloquea la emisión (1–60; sin valor: 5). */
          diasGracia: { type: Number, min: 1, max: 60, default: null },
          /** Primer mes cobrado (AAAA-MM): los meses anteriores no se exigen. */
          periodoInicio: { type: String, default: null },
          actualizadoEn: { type: Date, default: null },
          actualizadoPor: { type: Schema.Types.ObjectId, ref: "User", default: null },
        },
        actualizadoEn: {
          type: Date,
          default: null,
        },
        actualizadoPor: {
          type: Schema.Types.ObjectId,
          ref: "User",
          default: null,
        },
      },
    },
    verificationToken: {
      type: String,
      select: false, // No mostrar en las consultas por defecto
    },
    verificationTokenExpires: {
      type: Date,
      select: false, // No mostrar en las consultas por defecto
    },
    resetPasswordToken: {
      type: String,
      select: false, // No mostrar en las consultas por defecto
    },
    resetPasswordExpires: {
      type: Date,
      select: false, // No mostrar en las consultas por defecto
    },
    apiKeyHash: {
      type: String,
      default: null,
      select: false, // No incluir en find() por defecto; usar .select('+apiKeyHash') para validar
    },
  },
  {
    timestamps: true,
    collection: "users",
  },
);

// Sparse: varios usuarios sin username; los que sí lo tienen deben ser únicos.
userSchema.index(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: {
      username: { $type: "string", $gt: "" },
    },
  },
);

// Crear el modelo.
// En desarrollo, si el modelo ya existe pero no contiene campos nuevos
// (por hot-reload), lo recompilamos para evitar que Mongoose ignore updates.
const existingUserModel = models.User;
const rncMaxlengthOpt = existingUserModel?.schema?.path("empresa.rnc")?.options
  ?.maxlength;
const rncMaxlength = Array.isArray(rncMaxlengthOpt)
  ? rncMaxlengthOpt[0]
  : rncMaxlengthOpt;
const needsUserModelRecompile =
  !!existingUserModel &&
  (
    !existingUserModel.schema.path("username") ||
    !existingUserModel.schema.path("whatsappPhone") ||
    !existingUserModel.schema.path("empresa.theFactoryUsuarioDemo") ||
    !existingUserModel.schema.path("empresa.theFactoryClaveDemoEnc") ||
    !existingUserModel.schema.path("empresa.theFactoryUsuarioProduction") ||
    !existingUserModel.schema.path("empresa.theFactoryClaveProductionEnc") ||
    !existingUserModel.schema.path("empresa.folios.modalidad") ||
    existingUserModel.schema.path("empresa.theFactoryAmbiente")?.options?.default !== "demo" ||
    !existingUserModel.schema.path("empresa.folios.alertaMinimaPct") ||
    !existingUserModel.schema.path("empresa.folios.iguala.activa") ||
    (typeof rncMaxlength === "number" && rncMaxlength < 11)
  );

if (needsUserModelRecompile) {
  delete models.User;
}

const User = models.User || model("User", userSchema);

// Only wrap methods if they haven't been wrapped already (to handle hot reload)
if (!User._connectionWrapped) {
  // Mark as wrapped to prevent re-wrapping on hot reload
  User._connectionWrapped = true;

  // Store original methods
  const originalCreate = User.create.bind(User);
  const originalFind = User.find.bind(User);
  const originalFindOne = User.findOne.bind(User);
  const originalFindById = User.findById.bind(User);
  const originalFindOneAndUpdate = User.findOneAndUpdate.bind(User);
  const originalFindOneAndDelete = User.findOneAndDelete.bind(User);
  const originalFindByIdAndUpdate = User.findByIdAndUpdate.bind(User);
  const originalFindByIdAndDelete = User.findByIdAndDelete.bind(User);

  User.create = async function (...args) {
    await ensureConnection();
    return originalCreate(...args);
  };

  User.find = function (...args) {
    // Return the query object so methods like .select(), .sort() can be chained
    const query = originalFind(...args);
    // Ensure connection when query is executed
    const originalExec = query.exec.bind(query);
    query.exec = async function (...execArgs) {
      await ensureConnection();
      return originalExec(...execArgs);
    };
    // Also handle .then() for promise-like behavior
    const originalThen = query.then?.bind(query);
    if (originalThen) {
      query.then = async function (...thenArgs) {
        await ensureConnection();
        return originalThen(...thenArgs);
      };
    }
    return query;
  };

  User.findOne = function (...args) {
    // Return the query object so methods like .select() can be chained
    const query = originalFindOne(...args);
    // Ensure connection when query is executed
    const originalExec = query.exec.bind(query);
    query.exec = async function (...execArgs) {
      await ensureConnection();
      return originalExec(...execArgs);
    };
    // Also handle .then() for promise-like behavior
    const originalThen = query.then?.bind(query);
    if (originalThen) {
      query.then = async function (...thenArgs) {
        await ensureConnection();
        return originalThen(...thenArgs);
      };
    }
    return query;
  };

  User.findById = function (...args) {
    // Return the query object so methods like .select() can be chained
    const query = originalFindById(...args);
    // Ensure connection when query is executed
    const originalExec = query.exec.bind(query);
    query.exec = async function (...execArgs) {
      await ensureConnection();
      return originalExec(...execArgs);
    };
    // Also handle .then() for promise-like behavior
    const originalThen = query.then?.bind(query);
    if (originalThen) {
      query.then = async function (...thenArgs) {
        await ensureConnection();
        return originalThen(...thenArgs);
      };
    }
    return query;
  };

  User.findOneAndUpdate = async function (...args) {
    await ensureConnection();
    return originalFindOneAndUpdate(...args);
  };

  User.findOneAndDelete = async function (...args) {
    await ensureConnection();
    return originalFindOneAndDelete(...args);
  };

  User.findByIdAndUpdate = async function (...args) {
    await ensureConnection();
    return originalFindByIdAndUpdate(...args);
  };

  User.findByIdAndDelete = async function (...args) {
    await ensureConnection();
    return originalFindByIdAndDelete(...args);
  };
}

// Función auxiliar para buscar todos los usuarios
export async function getAllUsers(options = {}) {
  await ensureConnection();

  const {
    filter = {}, // Filtros adicionales (ej: { role: 'admin' })
    select = "-password -verificationToken -verificationTokenExpires -resetPasswordToken -resetPasswordExpires", // Campos a devolver (excluye campos sensibles por defecto)
    sort = { createdAt: -1 }, // Ordenamiento (por defecto los más recientes primero)
    limit = null, // Límite de resultados
    skip = 0, // Número de resultados a saltar (para paginación)
  } = options;

  let query = User.find(filter).select(select).sort(sort).skip(skip);

  if (limit) {
    query = query.limit(limit);
  }

  return await query.exec();
}

// Función auxiliar para contar usuarios
export async function countUsers(filter = {}) {
  await ensureConnection();
  return await User.countDocuments(filter);
}

export default User;
