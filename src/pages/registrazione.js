import React, { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/router";

export default function Registrazione() {
  const router = useRouter();
  const [form, setForm] = useState({
    nome: "",
    cognome: "",
    email: "",
    password: "",
    confirmPassword: "",
    telefono: "",
    codice_fiscale: "",
    tipologia_socio: "PASSIVO",
    is_studente: false,
    matricola: "",
    nome_corso: "",
    anno_corso: "",
    consenso_privacy: false,
  });

  const [documentoFile, setDocumentoFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // File del certificato di iscrizione obbligatorio per gli studenti
  const [certificatoFile, setCertificatoFile] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Le password non coincidono");
      return;
    }

    if (!form.consenso_privacy) {
      setError("Devi accettare il consenso alla privacy");
      return;
    }

    if (!documentoFile) {
      setError("Devi caricare un documento d'identità valido (PDF, JPG o PNG)");
      return;
    }

    // Verifica il telefono lato client per evitare un errore 400 da /api/register
    if (!form.telefono.trim()) {
      setError("Il numero di telefono è obbligatorio");
      return;
    }

    if (form.is_studente && !certificatoFile) {
      setError(
        "Per gli studenti è obbligatorio caricare il certificato di iscrizione",
      );
      return;
    }

    setLoading(true);
    try {
      const safeCF = form.codice_fiscale.trim().toUpperCase();

      // Caricamento del documento d'identità su Supabase Storage
      const idExt = documentoFile.name.split(".").pop();
      const idPath = `documenti_id/${safeCF}_${Date.now()}.${idExt}`;

      const { error: uploadError } = await supabase.storage
        .from("documenti")
        .upload(idPath, documentoFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Errore caricamento documento: ${uploadError.message}`);
      }

      const { data: publicUrlData } = supabase.storage
        .from("documenti")
        .getPublicUrl(idPath);

      const documento_id_url = publicUrlData?.publicUrl;

      if (!documento_id_url) {
        throw new Error("Impossibile recuperare l'URL del documento caricato");
      }

      // Caricamento del certificato di iscrizione se l'utente è studente
      let certificato_iscrizione_url = null;
      if (form.is_studente && certificatoFile) {
        const certExt = certificatoFile.name.split(".").pop();
        const certPath = `certificati/${safeCF}_${Date.now()}.${certExt}`;

        const { error: certUploadError } = await supabase.storage
          .from("documenti")
          .upload(certPath, certificatoFile, {
            cacheControl: "3600",
            upsert: false,
          });

        if (certUploadError) {
          throw new Error(
            `Errore caricamento certificato: ${certUploadError.message}`,
          );
        }

        const { data: certUrlData } = supabase.storage
          .from("documenti")
          .getPublicUrl(certPath);

        certificato_iscrizione_url = certUrlData?.publicUrl || null;

        if (!certificato_iscrizione_url) {
          throw new Error(
            "Impossibile recuperare l'URL del certificato caricato",
          );
        }
      }

      // Invio dati e URL dei documenti all'API server
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: form.nome,
          cognome: form.cognome,
          email: form.email,
          password: form.password,
          telefono: form.telefono,
          codice_fiscale: form.codice_fiscale,
          tipologia_socio: form.tipologia_socio,
          is_studente: form.is_studente,
          matricola: form.matricola,
          nome_corso: form.nome_corso,
          anno_corso: form.anno_corso,
          certificato_iscrizione_url,
          consenso_privacy: form.consenso_privacy,
          documento_id_url,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Errore durante la registrazione");
      }

      setSuccess(data.message);
      setTimeout(() => {
        router.push("/");
      }, 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-5 py-10">
      <div className="glass w-full max-w-lg p-8 rounded-[2.5rem] space-y-6 shadow-2xl border border-white/10">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-black italic text-white uppercase tracking-tighter">
            UNISP{" "}
            <span className="text-blue-500 font-light">REGISTRAZIONE</span>
          </h1>
          <p className="text-slate-400 text-sm italic">
            Crea il tuo account associativo
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              name="nome"
              placeholder="Nome *"
              value={form.nome}
              onChange={handleChange}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
              required
            />
            <input
              type="text"
              name="cognome"
              placeholder="Cognome *"
              value={form.cognome}
              onChange={handleChange}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
              required
            />
          </div>

          <input
            type="email"
            name="email"
            placeholder="Email *"
            value={form.email}
            onChange={handleChange}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="password"
              name="password"
              placeholder="Password (min. 6) *"
              value={form.password}
              onChange={handleChange}
              minLength={6}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
              required
            />
            <input
              type="password"
              name="confirmPassword"
              placeholder="Conferma Password *"
              value={form.confirmPassword}
              onChange={handleChange}
              minLength={6}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              name="codice_fiscale"
              placeholder="Codice Fiscale *"
              value={form.codice_fiscale}
              onChange={handleChange}
              maxLength={16}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white uppercase focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
              required
            />
            <input
              type="tel"
              name="telefono"
              placeholder="Telefono *"
              value={form.telefono}
              onChange={handleChange}
              required
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
              Tipologia Socio
            </label>
            <select
              name="tipologia_socio"
              value={form.tipologia_socio}
              onChange={handleChange}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="PASSIVO">Socio Passivo</option>
              <option value="VOLONTARIO">Volontario</option>
            </select>
          </div>

          {/* Sezione condizionale per studenti */}
          <label className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              name="is_studente"
              checked={form.is_studente}
              onChange={handleChange}
              className="w-4 h-4 rounded accent-blue-600"
            />
            Sono uno studente / una studentessa
          </label>

          {form.is_studente && (
            <div className="space-y-3 bg-white/5 p-4 rounded-2xl border border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  name="matricola"
                  placeholder="Matricola *"
                  value={form.matricola}
                  onChange={handleChange}
                  required
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
                />
                <input
                  type="text"
                  name="anno_corso"
                  placeholder="Anno di corso *"
                  value={form.anno_corso}
                  onChange={handleChange}
                  required
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
                />
              </div>
              <input
                type="text"
                name="nome_corso"
                placeholder="Nome corso di laurea *"
                value={form.nome_corso}
                onChange={handleChange}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-500"
              />
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                  Certificato di iscrizione (PDF, JPG, PNG) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    setCertificatoFile(e.target.files?.[0] || null);
                    setError("");
                  }}
                  required
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-xs text-slate-300 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
              Documento d&apos;identità (PDF, JPG, PNG) *
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                setDocumentoFile(e.target.files?.[0] || null);
                setError("");
              }}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-xs text-slate-300 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
              required
            />
          </div>

          <label className="flex items-start gap-3 text-xs text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              name="consenso_privacy"
              checked={form.consenso_privacy}
              onChange={handleChange}
              className="w-4 h-4 mt-0.5 rounded accent-blue-600"
              required
            />
            <span>
              Accetto il trattamento dei dati personali ai sensi della normativa
              vigente sulla privacy. *
            </span>
          </label>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 py-3 px-4 rounded-xl text-center">
              <p className="text-red-400 text-xs font-bold uppercase tracking-wider">
                ⚠️ {error}
              </p>
            </div>
          )}

          {success && (
            <div className="bg-green-500/10 border border-green-500/20 py-3 px-4 rounded-xl text-center">
              <p className="text-green-400 text-xs font-bold uppercase tracking-wider">
                ✅ {success}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 py-4 rounded-xl font-bold hover:bg-blue-700 transition-all text-white uppercase tracking-widest shadow-lg shadow-blue-600/20 active:scale-95 disabled:opacity-50"
          >
            {loading ? "REGISTRAZIONE IN CORSO..." : "REGISTRATI"}
          </button>
        </form>

        <div className="text-center pt-2">
          <Link
            href="/"
            className="text-slate-400 text-xs hover:text-blue-400 transition-colors"
          >
            Hai già un account?{" "}
            <span className="font-bold underline">Accedi</span>
          </Link>
        </div>
      </div>

      <style jsx>{`
        .glass {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }
      `}</style>
    </div>
  );
}
