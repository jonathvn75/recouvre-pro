import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
 try {
 const secretKey = process.env.STRIPE_SECRET_KEY;
 const priceId = process.env.STRIPE_PRICE_ID;
 if (!secretKey || !priceId) {
 return NextResponse.json({ error: "Variables STRIPE_SECRET_KEY ou STRIPE_PRICE_ID manquantes dans Vercel" }, { status: 500 });
 }
 const stripe = new Stripe(secretKey);
 const origin = req.headers.get("origin") || "https://recouvre-pro-6jfd.vercel.app";
 const session = await stripe.checkout.sessions.create({
 mode: "subscription",
 line_items: [{ price: priceId, quantity: 1 }],
 success_url: `${origin}/dashboard?abonnement=success`,
 cancel_url: `${origin}/abonnement?abonnement=cancel`,
 });
 return NextResponse.json({ url: session.url });
 } catch (err) {
 return NextResponse.json({ error: err instanceof Error ? err.message : "Erreur Stripe" }, { status: 500 });
 }
}
