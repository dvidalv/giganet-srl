/**
 * Rellena `ultimoBloque` (cantidad de la última asignación registrada) en los contratos de folios
 * que aún no lo tienen, a partir de `folios_asignaciones`. Es la base del % de la alerta mínima.
 * Idempotente: solo escribe contratos cuyo valor difiere del calculado.
 *
 * Uso:
 *   node scripts/folios-backfill-ultimo-bloque.mjs            (aplica cambios)
 *   node scripts/folios-backfill-ultimo-bloque.mjs --dry-run  (solo muestra)
 * Lee MONGODB_URI de .env.local / .env (o del entorno).
 */
import { config } from "dotenv";
import { MongoClient } from "mongodb";

config({ path: ".env.local" });
config();

const dryRun = process.argv.includes("--dry-run");
const uri = String(process.env.MONGODB_URI ?? "").trim();
if (!uri) {
  console.error("MONGODB_URI no está definida.");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });

try {
  await client.connect();
  const db = client.db();
  const contratos = db.collection("folios_contratos");
  const ultimas = await db
    .collection("folios_asignaciones")
    .aggregate([
      { $sort: { createdAt: -1, _id: -1 } },
      { $group: { _id: "$contrato", cantidad: { $first: "$cantidad" } } },
    ])
    .toArray();
  const porContrato = new Map(ultimas.map((u) => [String(u._id), u.cantidad]));

  const todos = await contratos.find({}).project({ codigo: 1, asignados: 1, ultimoBloque: 1 }).toArray();
  const cambios = todos
    .map((c) => ({ c, bloque: porContrato.get(String(c._id)) || 0 }))
    .filter(({ c, bloque }) => (c.ultimoBloque ?? null) !== bloque);

  for (const { c, bloque } of cambios) {
    console.log(`${c.codigo}: asignados ${c.asignados ?? 0}, último bloque ${c.ultimoBloque ?? "—"} → ${bloque}`);
  }
  console.log(`Contratos a actualizar: ${cambios.length} de ${todos.length}`);

  if (dryRun || cambios.length === 0) {
    console.log(dryRun ? "Dry run: no se aplicaron cambios." : "Nada que actualizar.");
  } else {
    const r = await contratos.bulkWrite(
      cambios.map(({ c, bloque }) => ({
        updateOne: { filter: { _id: c._id }, update: { $set: { ultimoBloque: bloque } } },
      })),
    );
    console.log(`Contratos actualizados: ${r.modifiedCount}`);
  }
} catch (err) {
  console.error("Error en el backfill:", err?.message || err);
  process.exitCode = 1;
} finally {
  await client.close();
}
