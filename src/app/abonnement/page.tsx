"use client";

import { useState } from "react";
import Link from "next/link";

export default function AbonnementPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubscribe() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Erreur paiement");
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full border rounded-xl p-6 space-y-4">
        <div className="flex justify-between">
          <h1 className="text-xl font-bold">Recouvre Pro</h1>
          <Link className="underline text-sm" href="/dashboard">Retour</Link>
        </div>
        <p className="text-sm">Abonnement mensuel : <strong>30 € / mois</strong></p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="button" onClick={handleSubscribe} disabled={loading} className="w-full py-2 px-4 rounded bg-emerald-700 text-white">
          {loading ? "Redirection..." : "S'abonner — 30 € / mois"}
        </button>
      </div>
    </main>
  );
}
