import { createClient } from "@supabase/supabase-js";

// Client Supabase con permessi amministrativi (solo lato server)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metodo non consentito" });
  }

  try {
    const {
      email,
      password,
      nome,
      cognome,
      telefono,
      codice_fiscale,
      tipologia_socio,
      is_studente,
      matricola,
      nome_corso,
      anno_corso,
      certificato_iscrizione_url,
      consenso_privacy,
      documento_id_url,
    } = req.body;

    // 1. Validazione dei campi obbligatori generali
    const cleanEmail = email?.trim().toLowerCase();
    const cleanCF = codice_fiscale?.trim().toUpperCase();
    const cleanNome = nome?.trim();
    const cleanCognome = cognome?.trim();
    const cleanTelefono = telefono
      ?.replace("+39", "")
      .replace(/\s/g, "")
      .trim();

    if (!cleanEmail || !password || !cleanNome || !cleanCognome || !cleanCF) {
      return res
        .status(400)
        .json({ error: "Compila tutti i campi obbligatori" });
    }

    // Controllo formale e checksum (CIN) del Codice Fiscale italiano lato server
    const isValidCodiceFiscaleStrict = (cf) => {
      const value = String(cf || "")
        .trim()
        .toUpperCase();
      if (!/^[A-Z]{6}[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{3}[A-Z]$/.test(value)) {
        return false;
      }

      // Mesi validi secondo la codifica ufficiale
      const mesiValidi = new Set([
        "A",
        "B",
        "C",
        "D",
        "E",
        "H",
        "L",
        "M",
        "P",
        "R",
        "S",
        "T",
      ]);
      if (!mesiValidi.has(value[8])) return false;

      // Giorno: 01-31 (uomini) o 41-71 (donne)
      const giorno = Number(value.slice(9, 11));
      const giornoValido =
        (giorno >= 1 && giorno <= 31) || (giorno >= 41 && giorno <= 71);
      if (!giornoValido) return false;

      const dispari = {
        0: 1,
        1: 0,
        2: 5,
        3: 7,
        4: 9,
        5: 13,
        6: 15,
        7: 17,
        8: 19,
        9: 21,
        A: 1,
        B: 0,
        C: 5,
        D: 7,
        E: 9,
        F: 13,
        G: 15,
        H: 17,
        I: 19,
        J: 21,
        K: 2,
        L: 4,
        M: 18,
        N: 20,
        O: 11,
        P: 3,
        Q: 6,
        R: 8,
        S: 12,
        T: 14,
        U: 16,
        V: 10,
        W: 22,
        X: 25,
        Y: 24,
        Z: 23,
      };
      const pari = {
        0: 0,
        1: 1,
        2: 2,
        3: 3,
        4: 4,
        5: 5,
        6: 6,
        7: 7,
        8: 8,
        9: 9,
        A: 0,
        B: 1,
        C: 2,
        D: 3,
        E: 4,
        F: 5,
        G: 6,
        H: 7,
        I: 8,
        J: 9,
        K: 10,
        L: 11,
        M: 12,
        N: 13,
        O: 14,
        P: 15,
        Q: 16,
        R: 17,
        S: 18,
        T: 19,
        U: 20,
        V: 21,
        W: 22,
        X: 23,
        Y: 24,
        Z: 25,
      };
      const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

      let somma = 0;
      for (let i = 0; i < 15; i += 1) {
        const ch = value[i];
        // Indici pari (0-based) corrispondono alle posizioni dispari del CF
        somma += i % 2 === 0 ? dispari[ch] : pari[ch];
      }

      return value[15] === alfabeto[somma % 26];
    };

    if (!isValidCodiceFiscaleStrict(cleanCF)) {
      return res.status(400).json({
        error:
          "Codice Fiscale non valido (controlla formato, data o carattere di controllo)",
      });
    }

    if (!documento_id_url || !documento_id_url.trim()) {
      return res
        .status(400)
        .json({ error: "Il documento d'identità è obbligatorio" });
    }

    // Controlla il telefono prima di creare l'utente Auth per rispettare il vincolo NOT NULL
    if (!cleanTelefono) {
      return res
        .status(400)
        .json({ error: "Il numero di telefono è obbligatorio" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "La password deve contenere almeno 6 caratteri" });
    }

    if (!consenso_privacy) {
      return res
        .status(400)
        .json({ error: "È necessario accettare l'informativa sulla privacy" });
    }

    // Verifica coerenza dei campi studente rispetto al vincolo chk_studente_campi
    const isStudenteFlag = Boolean(is_studente);
    const cleanMatricola = matricola?.trim() || null;
    const cleanNomeCorso = nome_corso?.trim() || null;
    const cleanAnnoCorso = anno_corso?.trim() || null;
    const cleanCertificatoUrl = certificato_iscrizione_url?.trim() || null;

    if (
      isStudenteFlag &&
      (!cleanMatricola ||
        !cleanNomeCorso ||
        !cleanAnnoCorso ||
        !cleanCertificatoUrl)
    ) {
      return res.status(400).json({
        error:
          "Per gli studenti sono obbligatori matricola, corso, anno e certificato di iscrizione",
      });
    }

    // Impedisce la auto-assegnazione di ruoli ADMIN/STAFF
    const allowedRoles = ["PASSIVO", "VOLONTARIO"];
    const safeRole = allowedRoles.includes(tipologia_socio?.toUpperCase())
      ? tipologia_socio.toUpperCase()
      : "PASSIVO";

    // 2. Controllo duplicati in public.membres (Email o Codice Fiscale)
    const { data: existingCF } = await supabaseAdmin
      .from("membres")
      .select("id")
      .eq("codice_fiscale", cleanCF)
      .maybeSingle();

    if (existingCF) {
      return res
        .status(409)
        .json({ error: "Questo Codice Fiscale risulta già registrato" });
    }

    const { data: existingEmail } = await supabaseAdmin
      .from("membres")
      .select("id")
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (existingEmail) {
      return res
        .status(409)
        .json({ error: "Questa email risulta già registrata" });
    }

    // 3. Creazione utente in Supabase Auth
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
      });

    if (authError || !authData?.user) {
      return res
        .status(400)
        .json({ error: authError?.message || "Errore creazione account Auth" });
    }

    const authUserId = authData.user.id;

    // 4. Inserimento profilo in public.membres (collegato tramite auth_user_id)
    const { data: newMember, error: insertError } = await supabaseAdmin
      .from("membres")
      .insert([
        {
          auth_user_id: authUserId,
          email: cleanEmail,
          nome: cleanNome,
          cognome: cleanCognome,
          telefono: cleanTelefono,
          codice_fiscale: cleanCF,
          tipologia_socio: safeRole,
          is_studente: isStudenteFlag,
          matricola: isStudenteFlag ? cleanMatricola : null,
          nome_corso: isStudenteFlag ? cleanNomeCorso : null,
          anno_corso: isStudenteFlag ? cleanAnnoCorso : null,
          certificato_iscrizione_url: isStudenteFlag
            ? cleanCertificatoUrl
            : null,
          consenso_privacy: true,
          documento_id_url: documento_id_url.trim(),
          stato: "INATTIVO",
        },
      ])
      .select("id, email, nome, cognome, stato, tipologia_socio, codice_qr")
      .single();

    // Rollback: elimina l'utente Auth se l'inserimento nella tabella membres fallisce
    if (insertError) {
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
      console.error("Errore inserimento membres:", {
        code: insertError.code,
        message: insertError.message,
        details: insertError.details,
      });

      const detailText =
        `${insertError.message || ""} ${insertError.details || ""}`.toLowerCase();

      // Violazione vincolo unicità (es. codice_fiscale o email già presenti)
      if (insertError.code === "23505") {
        if (detailText.includes("codice_fiscale")) {
          return res
            .status(409)
            .json({ error: "Questo Codice Fiscale risulta già registrato" });
        }
        if (detailText.includes("email")) {
          return res
            .status(409)
            .json({ error: "Questa email risulta già registrata" });
        }
        return res.status(409).json({
          error: "Email o Codice Fiscale già registrati nel sistema",
        });
      }

      // Violazione vincolo CHECK (es. chk_studente_campi)
      if (insertError.code === "23514") {
        return res.status(400).json({
          error:
            "Dati non validi rispetto ai vincoli del profilo (verifica i campi studente)",
        });
      }

      // Violazione chiave esterna
      if (insertError.code === "23503") {
        return res
          .status(400)
          .json({ error: "Riferimento non valido nei dati di registrazione" });
      }

      return res
        .status(500)
        .json({ error: "Errore durante il salvataggio del profilo membro" });
    }

    // 5. Log registrazione (non bloccante)
    try {
      await supabaseAdmin.from("logs").insert([
        {
          action: "MEMBER_REGISTERED",
          operator_id: newMember.id,
          operator_name: `${newMember.nome} ${newMember.cognome}`,
          details: `Nuova registrazione (${newMember.tipologia_socio}) in attesa di approvazione`,
          target_id: newMember.id,
          target_name: `${newMember.nome} ${newMember.cognome}`,
        },
      ]);
    } catch (logErr) {
      console.error("Errore salvataggio log registrazione:", logErr);
    }

    return res.status(201).json({
      success: true,
      message:
        "Registrazione completata! Il tuo account è in attesa di approvazione.",
      member: newMember,
    });
  } catch (err) {
    console.error("Errore generale API registrazione:", err);
    return res.status(500).json({ error: "Errore interno del server" });
  }
}
