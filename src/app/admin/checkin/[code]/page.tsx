"use client";

import { use } from "react";
import { Container } from "@/components/ui";
import CheckinView from "@/components/admin/CheckinView";
import CodeEntry from "@/components/admin/CodeEntry";
import TicketScanner from "@/components/admin/TicketScanner";

export default function CheckinCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  return (
    <section className="py-10">
      <Container className="max-w-md">
        <CheckinView key={normalized} code={normalized} />
        <p className="mt-8 text-center text-sm text-zinc-400">Next guest:</p>
        <div className="mt-3">
          <TicketScanner />
        </div>
        <p className="mt-6 text-center text-sm text-zinc-400">QR won&apos;t scan? Type the code:</p>
        <div className="mt-3">
          <CodeEntry />
        </div>
      </Container>
    </section>
  );
}
