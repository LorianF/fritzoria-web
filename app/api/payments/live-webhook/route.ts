import { timingSafeEqual } from "node:crypto";
import {
  liveKey,
  liveWebhookToken,
  PaymentLiveError,
} from "@/lib/payments/xendit-live";
import { reconcileLiveOrder } from "@/lib/payments/live-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let key: string;
  try {
    key = liveKey();
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof PaymentLiveError
            ? error.message
            : "Webhook Xendit Live belum aktif.",
      },
      { status: error instanceof PaymentLiveError ? error.status : 503, headers: NO_STORE },
    );
  }

  try {
    const expected = liveWebhookToken();
    if (!expected) {
      return Response.json(
        { error: "Webhook Xendit Live belum dikonfigurasi." },
        { status: 503, headers: NO_STORE },
      );
    }
    const received = request.headers.get("x-callback-token") || "";
    const a = Buffer.from(expected);
    const b = Buffer.from(received);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 64000) {
      return Response.json({ error: "Payload too large" }, { status: 413, headers: NO_STORE });
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return Response.json({ error: "Invalid JSON" }, { status: 400, headers: NO_STORE });
    }

    if (
      ![
        "payment_session.completed",
        "payment_session.expired",
        "payment_session.canceled",
      ].includes(body?.event)
    ) {
      return Response.json({ received: true, ignored: true }, { headers: NO_STORE });
    }

    const id = body?.data?.payment_session_id;
    if (typeof id !== "string" || !/^ps-[a-zA-Z0-9-]{20,64}$/.test(id)) {
      return Response.json({ error: "Invalid session" }, { status: 400, headers: NO_STORE });
    }

    // Always re-read session from Xendit API using the live secret key; never trust webhook amount/status directly.
    await reconcileLiveOrder(key, id);
    return Response.json({ received: true }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof PaymentLiveError && error.status === 404) {
      return Response.json({ received: true, ignored: true }, { headers: NO_STORE });
    }
    console.error("live_webhook_reconciliation_failed");
    return Response.json(
      { error: "Reconciliation pending; retry required." },
      { status: 503, headers: NO_STORE },
    );
  }
}
