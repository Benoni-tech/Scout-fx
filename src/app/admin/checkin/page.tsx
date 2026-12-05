import { ScanLine } from "lucide-react";
import { Container } from "@/components/ui";
import CodeEntry from "@/components/admin/CodeEntry";
import TicketScanner from "@/components/admin/TicketScanner";

export default function CheckinPage() {
  return (
    <section className="py-12">
      <Container className="max-w-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-600">
          <ScanLine className="h-5 w-5 text-black" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-white">Gate check-in</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Tap Scan ticket and point the camera at the guest&apos;s QR code. Their
          ticket opens here so you can admit them. Works with every ticket,
          including older ones. Stay signed in on this phone.
        </p>
        <div className="mt-6">
          <TicketScanner />
        </div>
        <p className="mt-8 text-sm font-semibold text-white">
          QR won&apos;t scan? Type the code under it:
        </p>
        <div className="mt-3">
          <CodeEntry />
        </div>
      </Container>
    </section>
  );
}
