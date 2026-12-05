import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { requireAdmin } from "@/lib/adminGuard";
import { getEventById } from "@/lib/events";
import { normalizeTicketCode, TICKET_VERSION, type Rsvp } from "@/lib/tickets";
import { sendTicketEmail } from "@/lib/emails";
import { EmailError, isQuotaError } from "@/lib/resend";

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tickets per request, so one call stays well inside the server's time limit. The page calls again for the rest. */
const BATCH = 20;

// POST { eventId }                -> re-send every ticket whose email failed (not cancelled)
// POST { eventId, outdated: true } -> send an updated ticket to everyone whose last ticket
//                                    is an older TICKET_VERSION (not cancelled, not checked in)
// POST { eventId, code }          -> re-send one ticket
// Sends one at a time, at most BATCH per call, and stops at the first quota error so it
// never burns through the daily limit; the rest stay queued for the next try.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (admin instanceof NextResponse) return admin;

  const body = await req.json().catch(() => ({}));
  const event = typeof body.eventId === "string" ? getEventById(body.eventId) : undefined;
  if (!event) return NextResponse.json({ error: "Unknown event." }, { status: 400 });

  const db = getAdminDb();
  const code = typeof body.code === "string" ? normalizeTicketCode(body.code) : "";
  const outdated = body.outdated === true;

  let docs;
  if (code) {
    docs = [await db.collection("rsvps").doc(code).get()].filter((d) => d.exists && d.data()!.eventId === event.id);
  } else if (outdated) {
    // Older tickets have no ticketVersion at all, which Firestore can't query for, so filter here.
    const all = await db.collection("rsvps").where("eventId", "==", event.id).get();
    docs = all.docs.filter((d) => !d.data().attended && (d.data().ticketVersion ?? 1) < TICKET_VERSION);
  } else {
    docs = (await db.collection("rsvps").where("eventId", "==", event.id).where("ticketEmail", "==", "failed").get()).docs;
  }
  // Ones that already failed go last, so a few bad addresses can't block everyone else's batch.
  const queue = docs
    .filter((d) => !d.data()!.cancelled)
    .sort((a, b) => Number(a.data()!.ticketEmail === "failed") - Number(b.data()!.ticketEmail === "failed"));
  if (code && !queue.length) return NextResponse.json({ error: "Ticket not found or cancelled." }, { status: 404 });

  let sent = 0;
  let failed = 0;
  let stoppedAtLimit = false;
  for (const doc of queue.slice(0, BATCH)) {
    const now = new Date().toISOString();
    try {
      await sendTicketEmail({ ...(doc.data() as Omit<Rsvp, "id">), id: doc.id }, event, { updated: outdated });
      await doc.ref.update({ ticketEmail: "sent", ticketEmailAt: now, ticketEmailError: null, lastTicketSentAt: now, ticketVersion: TICKET_VERSION });
      sent++;
    } catch (err) {
      failed++;
      await doc.ref.update({ ticketEmail: "failed", ticketEmailAt: now, ticketEmailError: err instanceof EmailError ? err.code : "unknown" });
      if (isQuotaError(err)) {
        stoppedAtLimit = true;
        break;
      }
    }
    await pause(250); // Resend allows a handful of requests per second
  }

  return NextResponse.json({ ok: true, sent, failed, remaining: queue.length - sent, stoppedAtLimit });
}
