export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim());
}

export async function createDepositPreference(params: {
  appointmentId: string;
  manageToken: string;
  bookingCode: string;
  shopName: string;
  serviceName: string;
  depositAmountArs: number;
  clientName: string;
  appBaseUrl: string;
}): Promise<{ preferenceId: string; checkoutUrl: string } | null> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token) return null;

  const returnBase = `${params.appBaseUrl}/reservar/turno/${params.manageToken}`;

  const body: Record<string, unknown> = {
    items: [
      {
        id: params.appointmentId,
        title: `Seña ${params.shopName} — ${params.serviceName} (#${params.bookingCode})`,
        quantity: 1,
        currency_id: "ARS",
        unit_price: Number(params.depositAmountArs),
      },
    ],
    payer: {
      name: params.clientName,
    },
    external_reference: params.appointmentId,
    back_urls: {
      success: `${returnBase}?mp=success`,
      pending: `${returnBase}?mp=pending`,
      failure: `${returnBase}?mp=failure`,
    },
    auto_return: "approved",
  };

  if (params.appBaseUrl.startsWith("https://")) {
    body.notification_url = `${params.appBaseUrl}/api/webhooks/mercadopago`;
  }

  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Mercado Pago preference error:", res.status, errText);
    return null;
  }

  const data = await res.json();
  const checkoutUrl = data.init_point || data.sandbox_init_point;
  if (!data.id || !checkoutUrl) return null;

  return {
    preferenceId: String(data.id),
    checkoutUrl: String(checkoutUrl),
  };
}

export async function fetchMercadoPagoPayment(paymentId: string): Promise<{
  id: string;
  status: string;
  externalReference: string | null;
  transactionAmount: number;
} | null> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token) return null;

  const res = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  if (!res.ok) return null;
  const data = await res.json();

  return {
    id: String(data.id),
    status: String(data.status ?? ""),
    externalReference: data.external_reference
      ? String(data.external_reference)
      : null,
    transactionAmount: Number(data.transaction_amount ?? 0),
  };
}
