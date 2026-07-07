"use client";

import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { createClient } from "@/lib/supabase/client";

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
};

const LOYALTY_CODE_PREFIX = "DIGITEC:";

export function QrScanButton({
  onCustomerFound,
}: {
  onCustomerFound: (customer: Customer) => void;
}) {
  const supabase = createClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);

  const [open, setOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);

  async function handleDecode(rawValue: string) {
    if (looking) return;
    setLooking(true);
    scannerRef.current?.pause();

    if (!rawValue.startsWith(LOYALTY_CODE_PREFIX)) {
      setScanError("That QR code isn't a DIGI-TEC loyalty code.");
      setOpen(false);
      setLooking(false);
      return;
    }

    const code = rawValue.slice(LOYALTY_CODE_PREFIX.length).trim();
    const { data: customer } = await supabase
      .from("customers")
      .select("id, name, phone, email")
      .eq("loyalty_code", code)
      .maybeSingle();

    setLooking(false);
    setOpen(false);

    if (!customer) {
      setScanError("No customer matches this code.");
      return;
    }

    setScanError(null);
    onCustomerFound(customer);
  }

  useEffect(() => {
    if (!open || !videoRef.current) return;

    setScanError(null);
    const scanner = new QrScanner(
      videoRef.current,
      (result) => handleDecode(result.data),
      { highlightScanRegion: true, highlightCodeOutline: true }
    );
    scannerRef.current = scanner;

    scanner.start().catch(() => {
      setCameraError("Camera unavailable or permission denied — use search instead.");
      setOpen(false);
    });

    return () => {
      scanner.stop();
      scanner.destroy();
      scannerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setCameraError(null);
          setOpen(true);
        }}
        className="mt-2 text-sm font-medium text-blue-600 hover:text-blue-700"
      >
        Scan code
      </button>

      {cameraError && <p className="mt-1 text-sm text-gray-500">{cameraError}</p>}

      {scanError && (
        <p className="mt-1 text-sm text-red-600">
          {scanError}{" "}
          <button
            type="button"
            onClick={() => {
              setScanError(null);
              setOpen(true);
            }}
            className="font-medium underline"
          >
            Scan again
          </button>
        </p>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-lg bg-white p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">
                Scan customer&apos;s loyalty code
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-sm text-gray-400 hover:text-gray-600"
              >
                Cancel
              </button>
            </div>
            <video ref={videoRef} className="mt-3 w-full rounded-md" muted playsInline />
            {looking && <p className="mt-2 text-xs text-gray-400">Looking up customer…</p>}
          </div>
        </div>
      )}
    </div>
  );
}
