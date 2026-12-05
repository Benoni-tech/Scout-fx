"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { Camera, X } from "lucide-react";

/**
 * Pulls the ticket code out of a scanned QR. Works for every ticket ever sent:
 * ".../admin/checkin/CODE" (any domain, including the old mistyped one),
 * ".../ticket/CODE", or just the code itself.
 */
export function ticketCodeFromQr(text: string) {
  const t = text.trim();
  const fromPath = t.match(/\/(?:admin\/checkin|ticket)\/([A-Za-z0-9]{6,20})(?:[/?#]|$)/);
  if (fromPath) return fromPath[1].toUpperCase();
  if (/^[A-Za-z0-9]{6,20}$/.test(t)) return t.toUpperCase();
  return null;
}

/** Scan size: frames are shrunk to this width before decoding, which keeps it fast on older phones. */
const SCAN_WIDTH = 640;

/**
 * In-page ticket scanner for the gate: opens the back camera, reads the QR and
 * goes straight to that ticket's check-in screen. No link to tap, and old tickets
 * (whose QR link points at a broken address) scan just as well as new ones.
 */
export default function TicketScanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");

  const stop = useCallback(() => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOpen(false);
  }, []);

  const start = useCallback(async () => {
    setError("");
    setHint("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser can't use the camera. Use Chrome or Safari, or type the code below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setOpen(true);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera access was blocked. Allow the camera for this site in your browser settings, then try again."
          : "Couldn't start the camera. Try again, or type the code below."
      );
    }
  }, []);

  // Once the video element is on screen, attach the stream and scan frames.
  useEffect(() => {
    if (!open) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    video.play().catch(() => {});

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let last = 0;
    let lastBad = "";

    const tick = (now: number) => {
      frameRef.current = requestAnimationFrame(tick);
      if (!ctx || video.readyState < video.HAVE_ENOUGH_DATA || now - last < 120) return;
      last = now;
      const scale = Math.min(1, SCAN_WIDTH / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qr = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
      if (!qr?.data) return;
      const code = ticketCodeFromQr(qr.data);
      if (!code) {
        if (qr.data !== lastBad) setHint("That QR isn't a Scout FX ticket.");
        lastBad = qr.data;
        return;
      }
      navigator.vibrate?.(80);
      stop();
      router.push(`/admin/checkin/${code}`);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [open, router, stop]);

  // Stop the camera when leaving the page.
  useEffect(() => stop, [stop]);

  if (!open) {
    return (
      <div>
        <button
          onClick={start}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 px-6 py-3.5 text-base font-bold text-black transition-colors hover:bg-brand-600"
        >
          <Camera className="h-5 w-5" /> Scan ticket
        </button>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-black">
      <video ref={videoRef} playsInline muted className="aspect-[3/4] w-full object-cover" />
      {/* aiming frame */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="aspect-square w-3/5 rounded-3xl border-4 border-brand-500/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
      </div>
      <p className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-4 pb-6 pt-3 text-center text-sm font-semibold text-white">
        {hint || "Point at the ticket's QR code"}
      </p>
      <button
        onClick={stop}
        aria-label="Close scanner"
        className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/70 px-4 py-2 text-sm font-semibold text-white backdrop-blur"
      >
        <X className="h-4 w-4" /> Close
      </button>
    </div>
  );
}
