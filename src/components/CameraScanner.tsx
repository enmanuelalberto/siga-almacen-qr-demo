"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, Flashlight, ImageUp, Keyboard, Search } from "lucide-react";

interface CameraScannerProps {
  title: string;
  placeholder: string;
  onScan: (value: string) => void;
  autoStart?: boolean;
  mobileAutoStart?: boolean;
  compact?: boolean;
}

export default function CameraScanner({
  title,
  placeholder,
  onScan,
  autoStart = false,
  mobileAutoStart = false,
  compact = false,
}: CameraScannerProps) {
  const rawId = useId();
  const cleanId = rawId.replace(/[^a-zA-Z0-9]/g, "");
  const containerId = `scanner-${cleanId}`;
  const fileContainerId = `scanner-file-${cleanId}`;

  const [cameraActive, setCameraActive] = useState(autoStart);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const scannerRef = useRef<{
    applyVideoConstraints?: (c: MediaTrackConstraints) => Promise<void>;
    getRunningTrackCapabilities?: () => MediaTrackCapabilities;
  } | null>(null);

  useEffect(() => {
    if (!mobileAutoStart || typeof window === "undefined") return;
    const isMobile =
      window.innerWidth < 768 ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile && window.isSecureContext) {
      setCameraActive(true);
    }
  }, [mobileAutoStart]);
  const [cameraError, setCameraError] = useState("");
  const [manualValue, setManualValue] = useState("");
  const [lastScanned, setLastScanned] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const lastScannedRef = useRef<{ value: string; at: number }>({
    value: "",
    at: 0,
  });

  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    let started = false;
    let html5Qr: { stop: () => Promise<void>; clear: () => void } | null = null;

    async function startScanner() {
      setCameraError("");

      if (typeof window !== "undefined" && !window.isSecureContext) {
        setCameraError(
          "El navegador bloquea la cámara en vivo porque la página no está en HTTPS ni en localhost. Usa el botón 'Foto / Imagen' o escribe el código abajo."
        );
        setCameraActive(false);
        return;
      }

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Tu navegador no expone cámara web en este contexto. Usa 'Foto / Imagen' o el campo manual."
        );
        setCameraActive(false);
        return;
      }

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          "html5-qrcode"
        );
        if (cancelled) return;

        const supportedFormats = [
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.ITF,
        ];

        const instance = new Html5Qrcode(containerId, {
          formatsToSupport: supportedFormats,
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          verbose: false,
        });
        html5Qr = instance;
        scannerRef.current = instance as unknown as typeof scannerRef.current;

        const config = {
          fps: 12,
          qrbox: (vw: number, vh: number) => {
            const w = Math.max(180, Math.min(300, Math.floor(vw * 0.84)));
            const h = compact
              ? Math.max(110, Math.min(180, Math.floor(vh * 0.65)))
              : Math.max(140, Math.min(230, Math.floor(Math.min(vw, vh) * 0.72)));
            return { width: w, height: h };
          },
          videoConstraints: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        };

        const onSuccess = (decodedText: string) => {
          const now = Date.now();
          if (
            decodedText === lastScannedRef.current.value &&
            now - lastScannedRef.current.at < 2000
          ) {
            return;
          }
          lastScannedRef.current = { value: decodedText, at: now };
          setLastScanned(decodedText);
          onScanRef.current(decodedText);
        };

        let cameraArg: string | MediaTrackConstraints = { facingMode: "environment" };
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (cameras && cameras.length > 0) {
            const backCam = cameras.find((c) =>
              /back|rear|environment|trasera|externa/i.test(c.label)
            );
            cameraArg = (backCam ?? cameras[0]).id;
          }
        } catch {
          // Fallback to facingMode constraint if getCameras fails
        }

        if (cancelled) return;

        try {
          await instance.start(cameraArg, config, onSuccess, () => {});
        } catch {
          // Fallback to simple constraints / any camera if HD or back id failed
          try {
            await instance.start(
              { facingMode: "environment" },
              { fps: config.fps, qrbox: config.qrbox },
              onSuccess,
              () => {}
            );
          } catch {
            await instance.start(
              { facingMode: "user" },
              { fps: config.fps, qrbox: config.qrbox },
              onSuccess,
              () => {}
            );
          }
        }

        started = true;
        try {
          const caps = instance.getRunningTrackCapabilities?.() as
            | (MediaTrackCapabilities & { torch?: boolean })
            | undefined;
          setTorchSupported(Boolean(caps?.torch));
        } catch {
          setTorchSupported(false);
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : "No se pudo acceder a la cámara.";
          setCameraError(
            `No se pudo iniciar la cámara (${msg}). Puedes usar 'Foto / Imagen' o ingresar el código manualmente.`
          );
          setCameraActive(false);
        }
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      setTorchSupported(false);
      setTorchOn(false);
      scannerRef.current = null;
      if (html5Qr && started) {
        html5Qr
          .stop()
          .then(() => html5Qr?.clear())
          .catch(() => {});
      }
    };
  }, [cameraActive, compact, containerId]);

  async function toggleTorch() {
    if (!scannerRef.current?.applyVideoConstraints) return;
    const next = !torchOn;
    try {
      await scannerRef.current.applyVideoConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Ignore if device rejects torch toggle
    }
  }

  async function handleFileScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCameraError("");

    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
        "html5-qrcode"
      );
      const fileScanner = new Html5Qrcode(fileContainerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.ITF,
        ],
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      setLastScanned(decodedText);
      onScanRef.current(decodedText);
    } catch {
      setCameraError(
        "No se detectó ningún código QR o de barras claro en la foto/imagen. Intenta acercar más o enfocar mejor."
      );
    }
  }

  function submitManual(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = manualValue.trim();
    if (!trimmed) return;
    setLastScanned(trimmed);
    onScanRef.current(trimmed);
    setManualValue("");
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-800 text-sm">{title}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileScan}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <ImageUp className="w-3.5 h-3.5" />
            Foto / Imagen
          </button>

          {cameraActive && torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                torchOn
                  ? "bg-amber-100 text-amber-900 border-amber-300"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
              {torchOn ? "Flash ON" : "Flash"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setCameraActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              cameraActive
                ? "bg-red-50 text-red-700 border border-red-200"
                : "bg-teal-600 text-white hover:bg-teal-700"
            }`}
          >
            {cameraActive ? (
              <>
                <CameraOff className="w-3.5 h-3.5" />
                Detener cámara
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5" />
                Activar cámara
              </>
            )}
          </button>
        </div>
      </div>

      {/* Hidden element required by html5-qrcode for file decoding */}
      <div id={fileContainerId} className="hidden" />

      {cameraActive && (
        <div className="overflow-hidden rounded-xl bg-slate-950 border border-slate-800">
          <div id={containerId} className={`w-full ${compact ? "min-h-[180px]" : "min-h-[240px]"}`} />
        </div>
      )}

      {lastScanned && (
        <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3 py-1.5 font-mono truncate">
          Último leído: {lastScanned}
        </div>
      )}

      {cameraError && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
          {cameraError}
        </div>
      )}

      <form onSubmit={submitManual} className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Keyboard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          Buscar
        </button>
      </form>
    </div>
  );
}
