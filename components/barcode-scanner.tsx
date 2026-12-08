"use client";

import { useEffect, useRef, useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/**
 * Bottom sheet with the phone camera reading tag barcodes.
 * onCode returns null when the code was handled (the sheet closes), or a message to show.
 */
export function BarcodeScannerSheet({
  open,
  onOpenChange,
  onCode,
  title = "Scan tag",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCode: (code: string) => Promise<string | null>;
  title?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90dvh]">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>Hold the barcode flat, filling most of the width.</SheetDescription>
        </SheetHeader>
        {/* Mounted only while open, so the camera turns off when closed. */}
        {open && <Scanner onCode={onCode} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function Scanner({ onCode, onDone }: { onCode: (code: string) => Promise<string | null>; onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Starting camera…");
  const handlers = useRef({ onCode, onDone });

  useEffect(() => {
    handlers.current = { onCode, onDone };
  }, [onCode, onDone]);

  useEffect(() => {
    let stopped = false;
    let controls: { stop: () => void } | undefined;
    let busy = false;
    let lastCode = "";

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage("The camera only works on https:// pages (or on this computer at localhost).");
        return;
      }
      try {
        // Loaded on demand so the scanner library does not slow down the page.
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (stopped) return;
        const c = await new BrowserMultiFormatReader().decodeFromConstraints(
          { video: { facingMode: "environment" } },
          videoRef.current!,
          async (result) => {
            const code = result?.getText().trim();
            if (!code || busy || stopped || code === lastCode) return;
            busy = true;
            lastCode = code;
            try {
              const problem = await handlers.current.onCode(code);
              if (stopped) return;
              if (problem === null) {
                stopped = true;
                controls?.stop();
                handlers.current.onDone();
              } else {
                setMessage(problem);
              }
            } catch {
              lastCode = ""; // allow a retry
              setMessage("Could not look up the tag. Check your connection.");
            } finally {
              busy = false;
            }
          },
        );
        if (stopped) c.stop();
        else {
          controls = c;
          setMessage("Point the camera at the barcode.");
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        setMessage(
          name === "NotAllowedError"
            ? "Camera permission was denied. Allow it in your browser settings and try again."
            : "Could not open the camera.",
        );
      }
    }

    start();
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, []);

  return (
    <div className="flex flex-col gap-3 px-4 pb-6">
      <video ref={videoRef} muted playsInline className="mx-auto max-h-[55dvh] w-full max-w-md rounded-xl bg-black" />
      <p role="status" className="text-center text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
