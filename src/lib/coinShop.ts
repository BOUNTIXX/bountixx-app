import { NextResponse } from "next/server";

/** Which ways of buying coins this site has keys for. Both are optional. */
export function coinShop(): { paystack: boolean; stripe: boolean } {
  return {
    paystack: Boolean(process.env.PAYSTACK_SECRET_KEY?.trim()),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
  };
}

export function coinShopClosed() {
  return NextResponse.json({ error: "Buying coins is not switched on for this site yet." }, { status: 503 });
}
