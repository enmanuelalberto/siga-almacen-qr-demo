"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Building2,
  CheckSquare,
  Download,
  Layers,
  MapPin,
  Plus,
  Printer,
  QrCode,
  Rows3,
  Square,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { DemoRack, DemoShelf, DemoSlot, DemoWarehouse } from "@/lib/demo-store";
import { downloadQrPhoto } from "@/lib/qr-download";
import QrSelectionModal, { QrLabelItem } from "@/components/QrSelectionModal";

export default function DemoLocationsPage() {
  const { state, updateState } = useDemo();
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [selectedQrKeys, setSelectedQrKeys] = useState<string[]>([]);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [downloadingPhotos, setDownloadingPhotos] = useState(false);
  const [printMode, setPrintMode] = useState<"NONE" | "A4" | "THERMAL">("NONE");
  const [filter, setFilter] = useState<"ALL" | "OCCUPIED" | "AVAILABLE">("ALL");
  const [showCreate, setShowCreate] = useState(false);

  const [whName, setWhName] = useState("");
  const [whFloor, setWhFloor] = useState("Piso 7");
  const [whRacks, setWhRacks] = useState(2);
  const [whTrays, setWhTrays] = useState(3);
  const [whSlots, setWhSlots] = useState(3);

  const [addingTrayRackId, setAddingTrayRackId] = useState<string | null>(null);
  const [newTrayName, setNewTrayName] = useState("");
  const [newTraySlots, setNewTraySlots] = useState(3);

  useEffect(() => {
    let active = true;
    async function gen() {
      const opts = { width: 300, margin: 4, errorCorrectionLevel: "M" as const };
      const map: Record<string, string> = {};
      for (const w of state.warehouses) {
        map[`wh-${w.id}`] = await QRCode.toDataURL(w.qrCode, opts);
        for (const r of w.racks) {
          map[`rack-${r.id}`] = await QRCode.toDataURL(r.qrCode, opts);
          for (const sh of r.shelves) {
            map[`shelf-${sh.id}`] = await QRCode.toDataURL(sh.qrCode, opts);
            for (const sl of sh.slots) {
              map[sl.id] = await QRCode.toDataURL(sl.qrCode, opts);
            }
          }
        }
      }
      if (active) setQrImages(map);
    }
    gen();
    return () => {
      active = false;
    };
  }, [state.warehouses]);

  function createWarehouse(e: React.FormEvent) {
    e.preventDefault();
    if (!whName.trim()) return;
    const whCode = `ALM${state.warehouses.length + 1}`;
    const racks: DemoRack[] = [];
    for (let i = 0; i < whRacks; i++) {
      const letter = String.fromCharCode(65 + i);
      const rCode = `EST${letter}`;
      const rName = `Estante ${letter}`;
      const shelves: DemoShelf[] = [];
      for (let j = 0; j < whTrays; j++) {
        const tLetter = String.fromCharCode(65 + j);
        const sCode = `BAND${tLetter}`;
        const sName = `Bandeja ${tLetter}`;
        const slots: DemoSlot[] = [];
        for (let k = 1; k <= whSlots; k++) {
          const pCode = `PTO${k}`;
          slots.push({
            id: `sl-${Date.now()}-${i}-${j}-${k}`,
            code: pCode,
            qrCode: `${whCode}-${rCode}-${sCode}-${pCode}`,
            displayLabel: `${rName} · ${sName} · Puesto ${k}`,
            active: true,
          });
        }
        shelves.push({
          id: `sh-${Date.now()}-${i}-${j}`,
          code: sCode,
          qrCode: `${whCode}-${rCode}-${sCode}`,
          name: sName,
          active: true,
          slots,
        });
      }
      racks.push({
        id: `rk-${Date.now()}-${i}`,
        code: rCode,
        qrCode: `${whCode}-${rCode}`,
        name: rName,
        floor: whFloor,
        active: true,
        shelves,
      });
    }

    const newWh: DemoWarehouse = {
      id: `wh-${Date.now()}`,
      code: whCode,
      qrCode: `ALM-${whCode}`,
      name: whName.trim(),
      floor: whFloor,
      active: true,
      racks,
    };

    updateState((prev) => ({
      ...prev,
      warehouses: [...prev.warehouses, newWh],
    }));
    setWhName("");
    setShowCreate(false);
  }

  function addTrayToRack(wh: DemoWarehouse, rack: DemoRack) {
    if (!newTrayName.trim()) return;
    const sCode = `BAND${rack.shelves.length + 1}`;
    const slots: DemoSlot[] = [];
    for (let k = 1; k <= newTraySlots; k++) {
      const pCode = `PTO${k}`;
      slots.push({
        id: `sl-${Date.now()}-${k}`,
        code: pCode,
        qrCode: `${wh.code}-${rack.code}-${sCode}-${pCode}`,
        displayLabel: `${rack.name} · ${newTrayName.trim()} · Puesto ${k}`,
        active: true,
      });
    }
    const newShelf: DemoShelf = {
      id: `sh-${Date.now()}`,
      code: sCode,
      qrCode: `${wh.code}-${rack.code}-${sCode}`,
      name: newTrayName.trim(),
      active: true,
      slots,
    };

    updateState((prev) => ({
      ...prev,
      warehouses: prev.warehouses.map((w) =>
        w.id === wh.id
          ? {
              ...w,
              racks: w.racks.map((r) =>
                r.id === rack.id ? { ...r, shelves: [...r.shelves, newShelf] } : r
              ),
            }
          : w
      ),
    }));
    setAddingTrayRackId(null);
    setNewTrayName("");
  }

  const allQrItems: QrLabelItem[] = state.warehouses.flatMap((w) => [
    {
      key: `wh-${w.id}`,
      kind: "ALMACEN" as const,
      img: qrImages[`wh-${w.id}`],
      qrPayload: w.qrCode,
      qrCode: w.qrCode,
      header: `ALMACÉN${w.floor ? ` · ${w.floor}` : ""}`,
      title: w.name,
      subtitle: w.floor ?? undefined,
    },
    ...w.racks.flatMap((r) => [
      {
        key: `rack-${r.id}`,
        kind: "ESTANTE" as const,
        img: qrImages[`rack-${r.id}`],
        qrPayload: r.qrCode,
        qrCode: r.qrCode,
        header: `${w.name} (${w.floor ?? ""})`,
        title: r.name,
        subtitle: r.floor || w.floor || undefined,
      },
      ...r.shelves.flatMap((sh) => [
        {
          key: `shelf-${sh.id}`,
          kind: "BANDEJA" as const,
          img: qrImages[`shelf-${sh.id}`],
          qrPayload: sh.qrCode,
          qrCode: sh.qrCode,
          header: `${w.name} · ${r.name}`,
          title: sh.name,
        },
        ...sh.slots.map((sl) => ({
          key: sl.id,
          kind: "PUESTO" as const,
          img: qrImages[sl.id],
          qrPayload: sl.qrCode,
          qrCode: sl.qrCode,
          header: `${w.name} (${w.floor ?? ""})`,
          title: sl.displayLabel,
        })),
      ]),
    ]),
  ]);

  function toggleQrKey(key: string) {
    setSelectedQrKeys((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  }

  function startPrintFromSelection(mode: "A4" | "THERMAL") {
    setQrModalOpen(false);
    setPrintMode(mode);
    setTimeout(() => window.print(), 200);
  }

  function triggerPrint(mode: "A4" | "THERMAL") {
    if (selectedQrKeys.length === 0) {
      setQrModalOpen(true);
      return;
    }
    startPrintFromSelection(mode);
  }

  async function downloadSelectedPhotos() {
    if (selectedQrKeys.length === 0) {
      setQrModalOpen(true);
      return;
    }
    setDownloadingPhotos(true);
    try {
      const selected = allQrItems.filter((i) => selectedQrKeys.includes(i.key));
      for (const item of selected) {
        await downloadQrPhoto({
          qrPayload: item.qrPayload,
          qrCodeLabel: item.qrCode,
          header: item.header,
          title: item.title,
          subtitle: item.subtitle,
        });
        await new Promise((r) => setTimeout(r, 220));
      }
      setQrModalOpen(false);
    } finally {
      setDownloadingPhotos(false);
    }
  }

  const labelsToPrint = allQrItems.filter((i) =>
    selectedQrKeys.includes(i.key)
  );

  if (printMode !== "NONE") {
    return (
      <div>
        <div className="no-print mb-4 p-4 bg-white rounded-2xl border border-slate-200 flex justify-between items-center">
          <h2 className="font-bold">
            Vista de Impresión ({printMode}) · {labelsToPrint.length} etiqueta(s)
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer"
            >
              Imprimir
            </button>
            <button
              onClick={() => setPrintMode("NONE")}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm cursor-pointer"
            >
              Volver
            </button>
          </div>
        </div>
        <div
          className={
            printMode === "A4"
              ? "print-a4-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4"
              : "print-thermal-list space-y-3"
          }
        >
          {labelsToPrint.map((l) => (
            <div
              key={l.key}
              className={
                printMode === "A4"
                  ? "bg-white border border-dashed border-slate-400 rounded-xl p-3 flex items-center gap-3"
                  : "print-thermal-label bg-white border border-slate-300 rounded-lg p-2 flex items-center gap-2 max-w-[240px]"
              }
            >
              {l.img && <img src={l.img} alt={l.qrCode} className="w-20 h-20 shrink-0" />}
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-teal-700">{l.header}</div>
                <div className="font-bold text-xs text-slate-900">{l.title}</div>
                <div className="text-[10px] font-mono text-slate-500 break-all">{l.qrCode}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">
            Almacenes, Estantes, Bandejas, Puestos y QR
          </h1>
          <p className="text-sm text-slate-500">
            Organizado por Piso → Estante → Bandeja → Puesto con QR escaneables
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nuevo Almacén
          </button>
          <button
            onClick={() => setQrModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckSquare className="w-4 h-4 text-teal-600" />
            Elegir QR ({selectedQrKeys.length}/{allQrItems.length})
          </button>
          <button
            onClick={downloadSelectedPhotos}
            className="px-3.5 py-2 rounded-xl border border-teal-600 bg-teal-50 text-teal-900 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar Foto{selectedQrKeys.length > 0 ? ` (${selectedQrKeys.length})` : ""}
          </button>
          <button
            onClick={() => triggerPrint("A4")}
            className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Imprimir A4{selectedQrKeys.length > 0 ? ` (${selectedQrKeys.length})` : ""}
          </button>
          <button
            onClick={() => triggerPrint("THERMAL")}
            className="px-3.5 py-2 rounded-xl border border-teal-600 text-teal-700 bg-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-4 h-4" /> Etiqueta Térmica{selectedQrKeys.length > 0 ? ` (${selectedQrKeys.length})` : ""}
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={createWarehouse}
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <div className="text-xs font-bold uppercase text-slate-700">
            Crear Almacén (con Piso, Estantes, Bandejas y Puestos)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input
              required
              placeholder="Nombre (ej. Almacén Norte)"
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              placeholder="Piso (ej. Piso 7)"
              value={whFloor}
              onChange={(e) => setWhFloor(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              min={1}
              max={10}
              value={whRacks}
              onChange={(e) => setWhRacks(Number(e.target.value))}
              placeholder="Estantes"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                max={10}
                value={whTrays}
                onChange={(e) => setWhTrays(Number(e.target.value))}
                title="Bandejas/estante"
                className="px-2 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="number"
                min={1}
                max={10}
                value={whSlots}
                onChange={(e) => setWhSlots(Number(e.target.value))}
                title="Puestos/bandeja"
                className="px-2 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">
            Crear Almacén + Generar QR
          </button>
        </form>
      )}

      <div className="flex gap-2">
        {[
          { id: "ALL", label: "Todos" },
          { id: "OCCUPIED", label: "Ocupados" },
          { id: "AVAILABLE", label: "Disponibles" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id as typeof filter)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              filter === f.id ? "bg-teal-600 text-white" : "bg-white border border-slate-200 text-slate-600"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-6">
        {state.warehouses.map((wh) => (
          <div
            key={wh.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleQrKey(`wh-${wh.id}`)}
                  className="cursor-pointer"
                  title="Seleccionar QR de Almacén"
                >
                  {selectedQrKeys.includes(`wh-${wh.id}`) ? (
                    <CheckSquare className="w-4 h-4 text-teal-600" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                </button>
                {qrImages[`wh-${wh.id}`] && (
                  <img
                    src={qrImages[`wh-${wh.id}`]}
                    alt={wh.qrCode}
                    className="w-9 h-9 rounded border border-slate-300 bg-white"
                  />
                )}
                <Building2 className="w-5 h-5 text-teal-700" />
                <h2 className="font-bold text-lg text-slate-900">{wh.name}</h2>
                {wh.floor && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-xs font-semibold">
                    {wh.floor}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadQrPhoto({
                    qrPayload: wh.qrCode,
                    qrCodeLabel: wh.qrCode,
                    header: `ALMACÉN${wh.floor ? ` · ${wh.floor}` : ""}`,
                    title: wh.name,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-300 bg-teal-50 text-teal-800 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Foto QR
              </button>
            </div>

            {wh.racks.map((rack) => (
              <div
                key={rack.id}
                className="rounded-xl border border-slate-200 p-3 bg-slate-50/40 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100 px-3 py-2 rounded-xl">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleQrKey(`rack-${rack.id}`)}
                      className="cursor-pointer"
                      title="Seleccionar QR de Estante"
                    >
                      {selectedQrKeys.includes(`rack-${rack.id}`) ? (
                        <CheckSquare className="w-4 h-4 text-teal-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                    {qrImages[`rack-${rack.id}`] && (
                      <img
                        src={qrImages[`rack-${rack.id}`]}
                        alt={rack.qrCode}
                        className="w-10 h-10 rounded border border-slate-300 bg-white"
                      />
                    )}
                    <div>
                      <div className="text-sm font-bold flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-teal-700" />
                        {rack.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        QR: {rack.qrCode}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadQrPhoto({
                          qrPayload: rack.qrCode,
                          qrCodeLabel: rack.qrCode,
                          header: `${wh.name} · ESTANTE`,
                          title: rack.name,
                          subtitle: rack.floor || wh.floor || undefined,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-teal-300 bg-white text-teal-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Foto QR
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setAddingTrayRackId(addingTrayRackId === rack.id ? null : rack.id)
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar Bandeja
                    </button>
                  </div>
                </div>

                {addingTrayRackId === rack.id && (
                  <div className="bg-white p-3 rounded-xl border border-teal-300 flex flex-wrap gap-2 items-end">
                    <input
                      placeholder="Nombre bandeja (ej. Bandeja C)"
                      value={newTrayName}
                      onChange={(e) => setNewTrayName(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={newTraySlots}
                      onChange={(e) => setNewTraySlots(Number(e.target.value))}
                      className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => addTrayToRack(wh, rack)}
                      className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Guardar
                    </button>
                  </div>
                )}

                {rack.shelves.map((shelf) => (
                  <div key={shelf.id} className="pl-3 border-l-2 border-teal-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-teal-800">
                        <button
                          type="button"
                          onClick={() => toggleQrKey(`shelf-${shelf.id}`)}
                          className="cursor-pointer"
                          title="Seleccionar QR de Bandeja"
                        >
                          {selectedQrKeys.includes(`shelf-${shelf.id}`) ? (
                            <CheckSquare className="w-4 h-4 text-teal-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        {qrImages[`shelf-${shelf.id}`] && (
                          <img
                            src={qrImages[`shelf-${shelf.id}`]}
                            alt={shelf.qrCode}
                            className="w-7 h-7 rounded border border-teal-200 bg-white"
                          />
                        )}
                        <Rows3 className="w-3.5 h-3.5" />
                        <span>{shelf.name}</span>
                        <span className="font-mono text-[10px] font-normal text-slate-500 normal-case">
                          ({shelf.qrCode})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadQrPhoto({
                            qrPayload: shelf.qrCode,
                            qrCodeLabel: shelf.qrCode,
                            header: `${wh.name} · ${rack.name}`,
                            title: shelf.name,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-teal-300 bg-white text-teal-800 text-[11px] font-semibold cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> Foto QR
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {shelf.slots
                        .filter((sl) => {
                          const has = state.stocks.some((s) => s.slotId === sl.id);
                          if (filter === "OCCUPIED") return has;
                          if (filter === "AVAILABLE") return !has;
                          return true;
                        })
                        .map((slot) => {
                          const slotStocks = state.stocks.filter((s) => s.slotId === slot.id);
                          const checked = selectedQrKeys.includes(slot.id);
                          return (
                            <div
                              key={slot.id}
                              className={`rounded-xl border p-3 space-y-2 ${
                                checked
                                  ? "border-teal-500 bg-teal-50/40"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => toggleQrKey(slot.id)}
                                  className="mt-1 cursor-pointer"
                                  title="Seleccionar QR de Puesto"
                                >
                                  {checked ? (
                                    <CheckSquare className="w-4 h-4 text-teal-600" />
                                  ) : (
                                    <Square className="w-4 h-4 text-slate-400" />
                                  )}
                                </button>
                                {qrImages[slot.id] && (
                                  <img
                                    src={qrImages[slot.id]}
                                    alt={slot.qrCode}
                                    className="w-16 h-16 rounded border border-slate-200 shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-xs text-slate-900 flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                    {slot.displayLabel}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 break-all mt-0.5">
                                    {slot.qrCode}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadQrPhoto({
                                        qrPayload: slot.qrCode,
                                        qrCodeLabel: slot.qrCode,
                                        header: wh.name,
                                        title: slot.displayLabel,
                                      })
                                    }
                                    className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-teal-300 bg-teal-50 text-teal-800 text-[11px] font-semibold cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" /> Foto QR
                                  </button>
                                </div>
                              </div>
                              {slotStocks.length > 0 ? (
                                <div className="space-y-1 pt-1 border-t border-slate-100">
                                  {slotStocks.map((st) => {
                                    const batch = state.batches.find((b) => b.id === st.batchId);
                                    const prod = state.products.find((p) => p.id === batch?.productId);
                                    return (
                                      <div
                                        key={st.id}
                                        className="text-xs bg-blue-50 border border-blue-100 rounded-lg px-2 py-1 flex justify-between"
                                      >
                                        <span className="font-semibold truncate pr-1">
                                          {prod?.name}
                                        </span>
                                        <span className="font-bold text-teal-800 shrink-0">
                                          {st.quantityBase} {prod?.baseUnitName}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="text-xs text-emerald-700 pt-1 border-t border-slate-100">
                                  Disponible (sin medicamentos)
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      <QrSelectionModal
        open={qrModalOpen}
        items={allQrItems}
        selectedKeys={selectedQrKeys}
        onChangeSelected={setSelectedQrKeys}
        onClose={() => setQrModalOpen(false)}
        onPrintA4={() => startPrintFromSelection("A4")}
        onPrintThermal={() => startPrintFromSelection("THERMAL")}
        onDownloadPhotos={downloadSelectedPhotos}
        downloading={downloadingPhotos}
      />
    </div>
  );
}
