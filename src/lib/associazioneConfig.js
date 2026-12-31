import { supabase } from "@/lib/supabase";

// Normalizza un campo numerico solo se valido, altrimenti restituisce null
function toNullableFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

// Carica la configurazione da Supabase senza fallback in duri
export async function fetchAssociazioneConfig(client = supabase) {
  const { data, error } = await client
    .from("associazione_config")
    .select(
      `
      nome_associazione,
      citta,
      email_supporto,
      assenze_avviso,
      assenze_sospensione,
      max_delegati_per_socio,
      max_deleghe_ricevute,
      max_deleghe_per_anno,
      ore_anticipo_delega
    `,
    )
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return {
    nome_associazione: data.nome_associazione ?? null,
    citta: data.citta ?? null,
    email_supporto: data.email_supporto ?? null,
    assenze_avviso: toNullableFiniteNumber(data.assenze_avviso),
    assenze_sospensione: toNullableFiniteNumber(data.assenze_sospensione),
    max_delegati_per_socio: toNullableFiniteNumber(
      data.max_delegati_per_socio,
    ),
    max_deleghe_ricevute: toNullableFiniteNumber(data.max_deleghe_ricevute),
    max_deleghe_per_anno: toNullableFiniteNumber(data.max_deleghe_per_anno),
    ore_anticipo_delega: toNullableFiniteNumber(data.ore_anticipo_delega),
  };
}
