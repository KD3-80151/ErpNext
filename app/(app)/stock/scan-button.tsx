"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ScanBarcode } from "lucide-react";
import { BarcodeScannerSheet } from "@/components/barcode-scanner";
import { Button } from "@/components/ui/button";
import { findItemByTag } from "./actions";

/** Opens the camera, reads a tag barcode and opens that item. */
export function ScanButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={() => setOpen(true)}>
        <ScanBarcode /> Scan
      </Button>
      <BarcodeScannerSheet
        open={open}
        onOpenChange={setOpen}
        onCode={async (code) => {
          const id = await findItemByTag(code);
          if (!id) return `No item with tag “${code}”.`;
          router.push(`/stock/${id}`);
          return null;
        }}
      />
    </>
  );
}
