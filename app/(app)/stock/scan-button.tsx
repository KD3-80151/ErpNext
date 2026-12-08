"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { findItemByTag } from "./actions";

/** Opens the camera, reads a tag barcode and opens that item. */
export function ScanButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={() => setOpen(true)}>
        <ScanBarcode /> Scan
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[90dvh]">
          <SheetHeader>
            <SheetTitle>Scan tag</SheetTitle>
            <SheetDescription>Hold the barcode flat, filling most of the width.</SheetDescription>
          </SheetHeader>
          {/* Mounted only while open, so the camera turns off when closed. */}
          {open && <Scanner onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Scanner({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Starting camera…");
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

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
        // Loaded on demand so the scanner library does not slow down the stock page.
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
              const id = await findItemByTag(code);
              if (stopped) return;
              if (id) {
                stopped = true;
                controls?.stop();
                done.current();
                router.push(`/stock/${id}`);
              } else {
                setMessage(`No item with tag “${code}”.`);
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
  }, [router]);

  return (
    <div className="flex flex-col gap-3 px-4 pb-6">
      <video ref={videoRef} muted playsInline className="mx-auto max-h-[55dvh] w-full max-w-md rounded-lg bg-black" />
      <p role="status" className="text-center text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
