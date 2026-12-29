"use client";

import { CheckSquare, Download, Printer, QrCode, Square, X } from "lucide-react";

export type QrKind = "ALMACEN" | "ESTANTE" | "BANDEJA" | "PUESTO";

export interface QrLabelItem {
  key: string;
  kind: QrKind;
  img?: string;
  qrPayload: string;
  qrCode: string;
  header: string;
  title: string;
  subtitle?: string;
}

const KIND_LABELS: Record<QrKind, string> = {
  ALMACEN: "Almacén",
  ESTANTE: "Estante",
  BANDEJA: "Bandeja",
  PUESTO: "Puesto",
};

interface QrSelectionModalProps {
  open: boolean;
  items: QrLabelItem[];
  selectedKeys: string[];
  onChangeSelected: (keys: string[]) => void;
  onClose: () => void;
  onPrintA4: () => void;
  onPrintThermal: () => void;
  onDownloadPhotos: () => void;
  downloading?: boolean;
}

export default function QrSelectionModal({
  open,
  items,
  selectedKeys,
  onChangeSelected,
  onClose,
  onPrintA4,
  onPrintThermal,
  onDownloadPhotos,
  downloading = false,
}: QrSelectionModalProps) {
  if (!open) return null;

  const selectedSet = new Set(selectedKeys);

  function toggleKey(key: string) {
    if (selectedSet.has(key)) {
      onChangeSelected(selectedKeys.filter((k) => k !== key));
    } else {
      onChangeSelected([...selectedKeys, key]);
    }
  }

  function selectByKind(kind: QrKind) {
    const kindKeys = items.filter((i) => i.kind === kind).map((i) => i.key);
    const allPresent = kindKeys.length > 0 && kindKeys.every((k) => selectedSet.has(k));
    if (allPresent) {
      onChangeSelected(selectedKeys.filter((k) => !kindKeys.includes(k)));
    } else {
      onChangeSelected(Array.from(new Set([...selectedKeys, ...kindKeys])));
    }
  }

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 text-base">
              Seleccionar Códigos QR ({selectedKeys.length} / {items.length})
            </h2>
            <p className="text-xs text-slate-500">
              Marca cuáles deseas incluir al Imprimir A4, Etiqueta Térmica o Descargar Fotos PNG
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeSelected(items.map((i) => i.key))}
            className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
          >
            Todos ({items.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeSelected([])}
            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
          >
            Limpiar
          </button>
          {(["ALMACEN", "ESTANTE", "BANDEJA", "PUESTO"] as QrKind[]).map((kind) => {
            const count = items.filter((i) => i.kind === kind).length;
            const active =
              count > 0 &&
              items.filter((i) => i.kind === kind).every((i) => selectedSet.has(i.key));
            return (
              <button
                key={kind}
                type="button"
                onClick={() => selectByKind(kind)}
                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  active
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-white text-teal-800 border-teal-300 hover:bg-teal-50"
                }`}
              >
                {KIND_LABELS[kind]}s ({count})
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((item) => {
            const checked = selectedSet.has(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleKey(item.key)}
                className={`text-left p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                  checked
                    ? "border-teal-500 bg-teal-50/70 ring-1 ring-teal-500"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                {item.img && (
                  <img
                    src={item.img}
                    alt={item.qrCode}
                    className="w-10 h-10 rounded border border-slate-200 bg-white shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">
                      {KIND_LABELS[item.kind]}
                    </span>
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {item.title}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {item.header}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">
                    {item.qrCode}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={selectedKeys.length === 0 || downloading}
            onClick={onDownloadPhotos}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-teal-600 bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading
              ? "Descargando..."
              : `Descargar Foto(s) (${selectedKeys.length})`}
          </button>
          <button
            type="button"
            disabled={selectedKeys.length === 0}
            onClick={onPrintThermal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <QrCode className="w-3.5 h-3.5" />
            Etiqueta Térmica ({selectedKeys.length})
          </button>
          <button
            type="button"
            disabled={selectedKeys.length === 0}
            onClick={onPrintA4}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir A4 ({selectedKeys.length})
          </button>
        </div>
      </div>
    </div>
  );
}
