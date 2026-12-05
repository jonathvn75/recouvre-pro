"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const supabase = createClient();

      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        setInfoMsg(
          "Compte créé. Tu peux maintenant te connecter (ou confirmer ton email si besoin)."
        );
        setIsSignUp(false);
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors de la connexion."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        maxWidth: "420px",
        margin: "60px auto",
        padding: "24px",
        border: "1px solid #e5e7eb",
        borderRadius: "12px",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <h1 style={{ marginTop: 0 }}>Recouvre Pro</h1>
      <p style={{ color: "#4b5563" }}>
        {isSignUp ? "Créer un compte" : "Connexion à ton espace"}
      </p>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span>Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ton.email@exemple.com"
            style={{
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
            }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span>Mot de passe</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
            }}
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          style={{
            marginTop: "8px",
            padding: "11px",
            borderRadius: "8px",
            border: "none",
            backgroundColor: "#111827",
            color: "#ffffff",
            fontWeight: 600,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading
            ? "Chargement..."
            : isSignUp
            ? "Créer le compte"
            : "Se connecter"}
        </button>
      </form>

      {errorMsg && (
        <p style={{ color: "#dc2626", marginTop: "12px", fontSize: "14px" }}>
          {errorMsg}
        </p>
      )}

      {infoMsg && (
        <p style={{ color: "#15803d", marginTop: "12px", fontSize: "14px" }}>
          {infoMsg}
        </p>
      )}

      <button
        type="button"
        onClick={() => {
          setIsSignUp((prev) => !prev);
          setErrorMsg(null);
          setInfoMsg(null);
        }}
        style={{
          marginTop: "16px",
          padding: 0,
          border: "none",
          background: "none",
          color: "#2563eb",
          cursor: "pointer",
          fontSize: "14px",
        }}
      >
        {isSignUp
          ? "Déjà un compte ? Se connecter"
          : "Pas encore de compte ? Créer un compte"}
      </button>
    </main>
  );
}
