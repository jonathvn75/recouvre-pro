import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { error: "RESEND_API_KEY est manquante dans .env.local." },
        { status: 500 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Variables Supabase manquantes dans .env.local." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    const {
      factureId,
      numero,
      client,
      emailClient,
      montant,
      dateEcheance,
      relancesCount,
    } = body as {
      factureId: string;
      numero: string;
      client: string;
      emailClient: string;
      montant: number;
      dateEcheance: string | null;
      relancesCount: number;
    };

    if (!factureId || !emailClient) {
      return NextResponse.json(
        { error: "Identifiant de facture ou email client manquant." },
        { status: 400 }
      );
    }

    const nouveauCompteur = (relancesCount ?? 0) + 1;
    const echeanceFormatee = dateEcheance
      ? new Date(dateEcheance).toLocaleDateString("fr-FR")
      : "non précisée";
    const montantFormate = Number(montant || 0).toFixed(2);

    const resend = new Resend(process.env.RESEND_API_KEY);
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || "Recouvre Pro <onboarding@resend.dev>";

    const { error: sendError } = await resend.emails.send({
      from: fromAddress,
      to: emailClient,
      subject: `Relance (${nouveauCompteur}) — Facture n° ${numero}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111827;">
          <p>Bonjour ${client},</p>
          <p>
            Sauf erreur de notre part, la facture <strong>${numero}</strong> d'un montant de
            <strong>${montantFormate} €</strong> (échéance : <strong>${echeanceFormatee}</strong>)
            reste à ce jour en attente de règlement.
          </p>
          <p>Merci de procéder au règlement dans les meilleurs délais.</p>
          <p>Cordialement,<br /><strong>Recouvre Pro</strong></p>
        </div>
      `,
    });

    if (sendError) {
      return NextResponse.json(
        { error: "Échec de l'envoi automatique : " + sendError.message },
        { status: 500 }
      );
    }

    const { error: updateError } = await supabase
      .from("factures")
      .update({
        statut: "relancee",
        relances_count: nouveauCompteur,
      })
      .eq("id", factureId);

    if (updateError) {
      return NextResponse.json(
        { error: "Mail envoyé, mais erreur mise à jour : " + updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      relancesCount: nouveauCompteur,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur inattendue";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}