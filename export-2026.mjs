// Esporta le tabelle del 2026 in file JSON locali
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

// Recupera le variabili da .env.local
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Mancano NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
}

// Crea il client Supabase lato server per l'esportazione
const supabase = createClient(supabaseUrl, supabaseKey);

const TABLES = [
  "membres",
  "alimenti",
  "attivita",
  "passaggi",
  "prenotazioni",
  "logs",
];

// Scarica tutte le righe gestendo la paginazione di Supabase (limite di 1000 righe)
async function dumpTable(table) {
  const pageSize = 1000;
  let from = 0;
  const rows = [];

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .range(from, from + pageSize - 1);

    if (error) throw new Error(`${table}: ${error.message}`);
    if (!data || data.length === 0) break;

    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function main() {
  const outDir = path.resolve("backups/supabase-2026");
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = {
    exported_at: new Date().toISOString(),
    tables: {},
  };

  for (const table of TABLES) {
    const rows = await dumpTable(table);
    const filePath = path.join(outDir, `${table}.json`);
    fs.writeFileSync(filePath, JSON.stringify(rows, null, 2), "utf8");
    manifest.tables[table] = rows.length;
    console.log(`✓ ${table}: ${rows.length} righe esportate`);
  }

  fs.writeFileSync(
    path.join(outDir, "_manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );
  console.log(`\nEsportazione completata in: ${outDir}`);
}

main().catch((err) => {
  console.error("Errore durante l'esportazione:", err);
  process.exit(1);
});
