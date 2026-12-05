"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type Facture = {
  id: string;
  numero: string;
  client: string;
  email_client: string | null;
  montant: number;
  date_emission: string | null;
  date_echeance: string | null;
  statut: string | null;
  payee: boolean | null;
  relances_count: number | null;
};

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [factures, setFactures] = useState<Facture[]>([]);
  const [filtreStatut, setFiltreStatut] = useState<string>("tous");
  const [recherche, setRecherche] = useState<string>("");

  // Formulaire d'ajout
  const [numero, setNumero] = useState("");
  const [client, setClient] = useState("");
  const [emailClient, setEmailClient] = useState("");
  const [montant, setMontant] = useState("");
  const [dateEcheance, setDateEcheance] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // État d'édition d'une facture existante
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNumero, setEditNumero] = useState("");
  const [editClient, setEditClient] = useState("");
  const [editEmailClient, setEditEmailClient] = useState("");
  const [editMontant, setEditMontant] = useState("");
  const [editDateEcheance, setEditDateEcheance] = useState("");
  const [editStatut, setEditStatut] = useState("impayee");
  const [savingEdit, setSavingEdit] = useState(false);

  // État de relance et notifications
  const [relancingId, setRelancingId] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const chargerFactures = useCallback(async () => {
    const { data, error } = await supabase
      .from("factures")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setErreur("Impossible de charger les factures : " + error.message);
    } else if (data) {
      setFactures(data as Facture[]);
    }
  }, [supabase]);

  useEffect(() => {
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email ?? null);
      await chargerFactures();
      setLoading(false);
    }

    init();
  }, [router, supabase, chargerFactures]);

  const aujourdHui = new Date().toISOString().split("T")[0];

  async function handleAjouterFacture(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setSubmitting(true);
    setErreur(null);
    setInfoMsg(null);

    const { error } = await supabase.from("factures").insert({
      user_id: userId,
      numero: numero.trim(),
      client: client.trim(),
      email_client: emailClient.trim(),
      montant: parseFloat(montant),
      date_emission: aujourdHui,
      date_echeance: dateEcheance || null,
      statut: "impayee",
      payee: false,
      relances_count: 0,
    });

    if (error) {
      setErreur("Erreur lors de l'ajout : " + error.message);
    } else {
      setNumero("");
      setClient("");
      setEmailClient("");
      setMontant("");
      setDateEcheance("");
      setInfoMsg("Facture ajoutée avec succès.");
      await chargerFactures();
    }

    setSubmitting(false);
  }

  function commencerEdition(facture: Facture) {
    setErreur(null);
    setInfoMsg(null);
    setEditingId(facture.id);
    setEditNumero(facture.numero);
    setEditClient(facture.client);
    setEditEmailClient(facture.email_client ?? "");
    setEditMontant(String(facture.montant ?? ""));
    setEditDateEcheance(
      facture.date_echeance ? facture.date_echeance.slice(0, 10) : ""
    );
    setEditStatut(
      facture.payee || facture.statut === "payee"
        ? "payee"
        : facture.statut || "impayee"
    );
  }

  function annulerEdition() {
    setEditingId(null);
  }

  async function handleEnregistrerModification(e: React.FormEvent, id: string) {
    e.preventDefault();
    setSavingEdit(true);
    setErreur(null);
    setInfoMsg(null);

    const estPayeChoisi = editStatut === "payee";

    const { error } = await supabase
      .from("factures")
      .update({
        numero: editNumero.trim(),
        client: editClient.trim(),
        email_client: editEmailClient.trim() || null,
        montant: parseFloat(editMontant),
        date_echeance: editDateEcheance || null,
        statut: editStatut,
        payee: estPayeChoisi,
      })
      .eq("id", id);

    if (error) {
      setErreur("Erreur lors de la modification : " + error.message);
    } else {
      setEditingId(null);
      setInfoMsg("Facture mise à jour.");
      await chargerFactures();
    }

    setSavingEdit(false);
  }

  async function handleRelancer(facture: Facture) {
    if (!facture.email_client) {
      setErreur("Aucun email client renseigné sur cette facture.");
      return;
    }

    setRelancingId(facture.id);
    setErreur(null);
    setInfoMsg(null);

    try {
      const res = await fetch("/api/relancer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          factureId: facture.id,
          numero: facture.numero,
          client: facture.client,
          emailClient: facture.email_client,
          montant: facture.montant,
          dateEcheance: facture.date_echeance,
          relancesCount: facture.relances_count ?? 0,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErreur(data.error || "Erreur lors de l'envoi automatique.");
      } else {
        await chargerFactures();
        setInfoMsg(
          `Relance n°${data.relancesCount} envoyée automatiquement à ${facture.email_client}.`
        );
      }
    } catch (err) {
      setErreur(
        err instanceof Error ? err.message : "Erreur réseau lors de la relance."
      );
    } finally {
      setRelancingId(null);
    }
  }

  async function handleMarquerPayee(id: string) {
    setErreur(null);
    const { error } = await supabase
      .from("factures")
      .update({ statut: "payee", payee: true })
      .eq("id", id);

    if (!error) {
      setInfoMsg("Facture marquée comme payée.");
      await chargerFactures();
    }
  }

  async function handleSupprimer(id: string) {
    setErreur(null);
    const { error } = await supabase.from("factures").delete().eq("id", id);
    if (!error) {
      if (editingId === id) setEditingId(null);
      setInfoMsg("Facture supprimée.");
      await chargerFactures();
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const estPayee = (f: Facture) => Boolean(f.payee) || f.statut === "payee";

  const stats = useMemo(() => {
    const aRecouvrer = factures
      .filter((f) => !estPayee(f))
      .reduce((acc, f) => acc + Number(f.montant || 0), 0);

    const enRetard = factures
      .filter(
        (f) => !estPayee(f) && f.date_echeance && f.date_echeance < aujourdHui
      )
      .reduce((acc, f) => acc + Number(f.montant || 0), 0);

    const encaisse = factures
      .filter((f) => estPayee(f))
      .reduce((acc, f) => acc + Number(f.montant || 0), 0);

    return { aRecouvrer, enRetard, encaisse };
  }, [factures, aujourdHui]);

  const facturesFiltrees = useMemo(() => {
    return factures.filter((f) => {
      const payeeFlag = estPayee(f);
      const matchStatut =
        filtreStatut === "tous"
          ? true
          : filtreStatut === "payee"
          ? payeeFlag
          : filtreStatut === "retard"
          ? !payeeFlag && Boolean(f.date_echeance && f.date_echeance < aujourdHui)
          : filtreStatut === "relancee"
          ? !payeeFlag && f.statut === "relancee"
          : !payeeFlag && f.statut !== "relancee";

      const terme = recherche.toLowerCase();
      const matchRecherche =
        f.numero.toLowerCase().includes(terme) ||
        f.client.toLowerCase().includes(terme) ||
        (f.email_client ?? "").toLowerCase().includes(terme);

      return matchStatut && matchRecherche;
    });
  }, [factures, filtreStatut, recherche, aujourdHui]);

  function handleExporterExcel() {
    const entetes = [
      "N° Facture",
      "Client",
      "Email",
      "Montant (€)",
      "Date d'émission",
      "Date d'échéance",
      "Statut",
      "Relances",
    ];

    const lignes = facturesFiltrees.map((f) => {
      const payeeFlag = estPayee(f);
      const estEnRetard =
        !payeeFlag && Boolean(f.date_echeance && f.date_echeance < aujourdHui);

      const statutLibelle = payeeFlag
        ? "Payée"
        : estEnRetard
        ? "En retard"
        : f.statut === "relancee"
        ? "Relancée"
        : f.statut || "Impayée";

      const cellules = [
        f.numero,
        f.client,
        f.email_client ?? "",
        Number(f.montant || 0).toFixed(2).replace(".", ","),
        f.date_emission
          ? new Date(f.date_emission).toLocaleDateString("fr-FR")
          : "",
        f.date_echeance
          ? new Date(f.date_echeance).toLocaleDateString("fr-FR")
          : "",
        statutLibelle,
        String(f.relances_count ?? 0),
      ];

      return cellules
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(";");
    });

    const csvContent = "\uFEFF" + [entetes.join(";"), ...lignes].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `recouvre-pro-factures-${aujourdHui}.csv`;
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <p className="text-sm text-gray-500">
          Chargement de votre espace Recouvre Pro...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white border-b px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Recouvre Pro</h1>
            <p className="text-xs text-gray-500">Connecté : {userEmail}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExporterExcel}
              className="px-4 py-2 rounded-md bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
            >
              Exporter Excel (.csv)
            </button>
            <Link
              href="/abonnement"
              className="px-4 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium hover:bg-gray-100"
            >
              Abonnement
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium hover:bg-gray-100"
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {erreur && (
          <div className="p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-700">
            {erreur}
          </div>
        )}
        {infoMsg && (
          <div className="p-4 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
            {infoMsg}
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-lg border shadow-sm">
            <p className="text-sm text-gray-500">Total à recouvrer</p>
            <p className="text-2xl font-bold mt-1">
              {stats.aRecouvrer.toFixed(2)} €
            </p>
          </div>
          <div className="bg-white p-5 rounded-lg border shadow-sm">
            <p className="text-sm text-gray-500">Montant en retard</p>
            <p className="text-2xl font-bold text-red-600 mt-1">
              {stats.enRetard.toFixed(2)} €
            </p>
          </div>
          <div className="bg-white p-5 rounded-lg border shadow-sm">
            <p className="text-sm text-gray-500">Total encaissé</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {stats.encaisse.toFixed(2)} €
            </p>
          </div>
        </section>

        <section className="bg-white p-6 rounded-lg border shadow-sm">
          <h2 className="text-base font-semibold mb-4">
            Ajouter une facture à suivre
          </h2>
          <form
            onSubmit={handleAjouterFacture}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <input
              type="text"
              required
              placeholder="N° Facture (ex: FAC-003)"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              className="px-3 py-2 border rounded-md text-sm"
            />
            <input
              type="text"
              required
              placeholder="Nom du client"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              className="px-3 py-2 border rounded-md text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email du client"
              value={emailClient}
              onChange={(e) => setEmailClient(e.target.value)}
              className="px-3 py-2 border rounded-md text-sm"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Montant (€)"
              value={montant}
              onChange={(e) => setMontant(e.target.value)}
              className="px-3 py-2 border rounded-md text-sm"
            />
            <input
              type="date"
              value={dateEcheance}
              onChange={(e) => setDateEcheance(e.target.value)}
              className="px-3 py-2 border rounded-md text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-md bg-black text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Ajout..." : "+ Ajouter"}
            </button>
          </form>
        </section>

        <section className="bg-white rounded-lg border shadow-sm overflow-hidden">
          <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "tous", label: "Toutes" },
                { id: "en_attente", label: "Impayées" },
                { id: "retard", label: "En retard" },
                { id: "relancee", label: "Relancées" },
                { id: "payee", label: "Payées" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFiltreStatut(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                    filtreStatut === tab.id
                      ? "bg-black text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Rechercher facture, client, email..."
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              className="px-3 py-1.5 border rounded-md text-sm w-full sm:w-64"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 border-b text-xs uppercase text-gray-500">
                  <th className="py-3 px-4">N° Facture</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Montant</th>
                  <th className="py-3 px-4">Échéance</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {facturesFiltrees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-500">
                      Aucune facture visible pour ce compte. Ajoutez-en une
                      ci-dessus.
                    </td>
                  </tr>
                ) : (
                  facturesFiltrees.map((facture) => {
                    const isEditing = editingId === facture.id;

                    if (isEditing) {
                      return (
                        <tr key={facture.id} className="bg-sky-50/60">
                          <td colSpan={7} className="p-4">
                            <form
                              onSubmit={(e) =>
                                handleEnregistrerModification(e, facture.id)
                              }
                              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2 items-center"
                            >
                              <input
                                type="text"
                                required
                                value={editNumero}
                                onChange={(e) => setEditNumero(e.target.value)}
                                placeholder="N° Facture"
                                className="px-2.5 py-1.5 border rounded bg-white text-sm"
                              />
                              <input
                                type="text"
                                required
                                value={editClient}
                                onChange={(e) => setEditClient(e.target.value)}
                                placeholder="Client"
                                className="px-2.5 py-1.5 border rounded bg-white text-sm"
                              />
                              <input
                                type="email"
                                value={editEmailClient}
                                onChange={(e) =>
                                  setEditEmailClient(e.target.value)
                                }
                                placeholder="Email client"
                                className="px-2.5 py-1.5 border rounded bg-white text-sm"
                              />
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                required
                                value={editMontant}
                                onChange={(e) => setEditMontant(e.target.value)}
                                placeholder="Montant"
                                className="px-2.5 py-1.5 border rounded bg-white text-sm"
                              />
                              <input
                                type="date"
                                value={editDateEcheance}
                                onChange={(e) =>
                                  setEditDateEcheance(e.target.value)
                                }
                                className="px-2.5 py-1.5 border rounded bg-white text-sm"
                              />
                              <select
                                value={editStatut}
                                onChange={(e) => setEditStatut(e.target.value)}
                                className="px-2.5 py-1.5 border rounded bg-white text-sm"
                              >
                                <option value="impayee">Impayée</option>
                                <option value="relancee">Relancée</option>
                                <option value="payee">Payée</option>
                              </select>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="submit"
                                  disabled={savingEdit}
                                  className="px-3 py-1.5 rounded bg-black text-white text-xs font-medium hover:opacity-90 disabled:opacity-50"
                                >
                                  {savingEdit ? "..." : "Enregistrer"}
                                </button>
                                <button
                                  type="button"
                                  onClick={annulerEdition}
                                  className="px-2.5 py-1.5 rounded border bg-white text-xs text-gray-700 hover:bg-gray-100"
                                >
                                  Annuler
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      );
                    }

                    const payeeFlag = estPayee(facture);
                    const estEnRetard =
                      !payeeFlag &&
                      Boolean(
                        facture.date_echeance &&
                          facture.date_echeance < aujourdHui
                      );
                    const nbRelances = facture.relances_count ?? 0;

                    return (
                      <tr key={facture.id} className="hover:bg-gray-50">
                        <td className="py-3 px-4 font-medium">
                          {facture.numero}
                        </td>
                        <td className="py-3 px-4">{facture.client}</td>
                        <td className="py-3 px-4 text-gray-600">
                          {facture.email_client || "—"}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          {Number(facture.montant || 0).toFixed(2)} €
                        </td>
                        <td className="py-3 px-4">
                          {facture.date_echeance ? (
                            <span
                              className={
                                estEnRetard ? "text-red-600 font-medium" : ""
                              }
                            >
                              {new Date(
                                facture.date_echeance
                              ).toLocaleDateString("fr-FR")}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {payeeFlag ? (
                            <span className="px-2 py-1 rounded-full text-xs bg-emerald-100 text-emerald-800">
                              Payée
                            </span>
                          ) : estEnRetard ? (
                            <span className="px-2 py-1 rounded-full text-xs bg-red-100 text-red-800">
                              En retard ({nbRelances} relance)
                            </span>
                          ) : facture.statut === "relancee" ? (
                            <span className="px-2 py-1 rounded-full text-xs bg-amber-100 text-amber-800">
                              Relancée ({nbRelances})
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-800">
                              {facture.statut || "Impayée"}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => commencerEdition(facture)}
                            className="px-2.5 py-1 rounded border border-gray-300 bg-white text-xs font-medium hover:bg-gray-100"
                          >
                            Modifier
                          </button>
                          {!payeeFlag && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRelancer(facture)}
                                disabled={relancingId === facture.id}
                                className="px-2.5 py-1 rounded bg-amber-500 text-white text-xs font-medium hover:bg-amber-600 disabled:opacity-50"
                              >
                                {relancingId === facture.id
                                  ? "Envoi..."
                                  : "Relancer"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMarquerPayee(facture.id)}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                              >
                                Payée
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSupprimer(facture.id)}
                            className="px-2.5 py-1 rounded text-xs text-gray-500 hover:text-red-600"
                          >
                            Supprimer
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
