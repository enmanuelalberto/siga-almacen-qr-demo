"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  Code2,
  Download,
  FileText,
  FileX2,
  Printer,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { DemoFiscalDocument } from "@/lib/demo-store";
import { formatPEN } from "@/lib/pricing";
import { downloadFiscalDocPdf } from "@/lib/sale-receipt";
import {
  inferCustomerDocType,
  SUNAT_CREDIT_NOTE_REASONS,
  SUNAT_CUSTOMER_DOC_OPTIONS,
  SUNAT_DOC_TYPE_LABELS,
} from "@/lib/sunat-catalogs";

export default function DemoBillingPage() {
  const {
    state,
    convertSaleToFiscal,
    issueDemoCreditNote,
    voidDemoFiscalDoc,
    updateDemoFiscalSettings,
    updateDemoSeries,
  } = useDemo();
  const canConfigure =
    state.role === "ADMIN" || state.role === "WAREHOUSE_MANAGER";

  const [tab, setTab] = useState<"DOCS" | "SETTINGS">("DOCS");
  const [xmlDoc, setXmlDoc] = useState<DemoFiscalDocument | null>(null);
  const [xmlTab, setXmlTab] = useState<"SIGNED" | "CDR" | "DRAFT">("SIGNED");

  const [ncDoc, setNcDoc] = useState<DemoFiscalDocument | null>(null);
  const [ncCode, setNcCode] = useState("01");
  const [ncReason, setNcReason] = useState("");
  const [ncRestock, setNcRestock] = useState(true);

  const [voidDoc, setVoidDoc] = useState<DemoFiscalDocument | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const [showConvert, setShowConvert] = useState(false);
  const [convSaleId, setConvSaleId] = useState("");
  const [convDocType, setConvDocType] = useState<"03" | "01">("03");
  const [convDocNum, setConvDocNum] = useState("");
  const [convDocTypeCust, setConvDocTypeCust] = useState("1");
  const [convName, setConvName] = useState("");
  const [convAddress, setConvAddress] = useState("");

  const [companyForm, setCompanyForm] = useState(state.fiscalCompany);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const convertibleSales = state.sales.filter(
    (s) =>
      s.status === "COMPLETED" &&
      !state.fiscalDocuments.some(
        (d) =>
          d.saleId === s.id &&
          (d.docType === "01" || d.docType === "03") &&
          d.sunatStatus !== "VOIDED"
      )
  );

  function downloadStringFile(content: string, filename: string) {
    const blob = new Blob([content], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ReceiptText className="w-6 h-6 text-teal-600" />
            Facturación Electrónica SUNAT (Simulador Greenter Demo)
          </h1>
          <p className="text-sm text-slate-500">
            Prueba en vivo la generación UBL 2.1, QR oficial SUNAT en PDF, Notas de Crédito (07) y Bajas (RA) sin servidor PHP
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl text-xs font-bold border bg-amber-50 text-amber-800 border-amber-200">
            RUC {state.fiscalCompany.ruc} · {state.fiscalCompany.environment}
          </span>
          {convertibleSales.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const first = convertibleSales[0];
                const inf = inferCustomerDocType(first.customerDoc);
                setConvSaleId(first.id);
                setConvDocType(inf === "6" ? "01" : "03");
                setConvDocTypeCust(inf === "-" ? "1" : inf);
                setConvDocNum(first.customerDoc ?? "");
                setConvName(first.customerName);
                setConvAddress("");
                setShowConvert(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4" />
              Facturar Nota de Venta ({convertibleSales.length})
            </button>
          )}
          <Link
            href="/sales/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold"
          >
            <ShoppingCart className="w-4 h-4" />
            Ir al POS
          </Link>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl border bg-emerald-50 border-emerald-200 text-emerald-950 text-xs sm:text-sm flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <strong>Simulador Greenter UBL 2.1 activo en navegador:</strong> en la versión instalada local/servidor, los comprobantes se firman con PHP 8.3 + <code>greenter/greenter</code> y se transmiten por SOAP a SUNAT Beta/Producción descargando el CDR <code>.zip</code> oficial.
        </div>
      </div>

      <div className="grid grid-cols-2 max-w-md bg-slate-200/70 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => setTab("DOCS")}
          className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "DOCS" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
          }`}
        >
          <FileText className="w-4 h-4" />
          Comprobantes ({state.fiscalDocuments.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setCompanyForm(state.fiscalCompany);
            setTab("SETTINGS");
          }}
          className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "SETTINGS" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
          }`}
        >
          <Settings className="w-4 h-4" />
          Emisor y Series SUNAT
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-2xl border text-sm font-medium flex items-start gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {tab === "DOCS" ? (
        <div className="space-y-3">
          {state.fiscalDocuments.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-teal-700">
                      {doc.fullNumber}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {SUNAT_DOC_TYPE_LABELS[doc.docType] ?? doc.docType}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        doc.sunatStatus === "VOIDED"
                          ? "bg-slate-200 text-slate-700"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {doc.sunatStatus === "VOIDED"
                        ? "Anulado / Baja"
                        : "Aceptado SUNAT (Demo)"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Cliente: <strong>{doc.customerName}</strong> ({doc.customerDocType}:{" "}
                    {doc.customerDocNumber}) · {doc.legend1000}
                  </div>
                  {doc.digestValue && (
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      Hash: {doc.digestValue}
                    </div>
                  )}
                </div>

                <div className="text-right">
                  <div className="text-base font-extrabold text-slate-900">
                    {formatPEN(doc.totalAmount)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Grav: {formatPEN(doc.opGravadas)} · IGV: {formatPEN(doc.igvAmount)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadFiscalDocPdf(doc, state.fiscalCompany, "TICKET_80")
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Ticket QR
                </button>
                <button
                  type="button"
                  onClick={() => downloadFiscalDocPdf(doc, state.fiscalCompany, "A4")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  A4 QR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setXmlDoc(doc);
                    setXmlTab("SIGNED");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-teal-600" />
                  Ver XML / CDR
                </button>
                {doc.xmlSigned && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadStringFile(
                        doc.xmlSigned!,
                        `${state.fiscalCompany.ruc}-${doc.docType}-${doc.fullNumber}.xml`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    XML
                  </button>
                )}
                {canConfigure &&
                  (doc.docType === "01" || doc.docType === "03") &&
                  doc.sunatStatus === "ACCEPTED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setNcDoc(doc);
                        setNcCode("01");
                        setNcReason("");
                        setNcRestock(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-orange-300 bg-orange-50 text-orange-800 text-xs font-bold cursor-pointer"
                    >
                      <FileX2 className="w-3.5 h-3.5" />
                      Nota de Crédito (07)
                    </button>
                  )}
                {canConfigure &&
                  doc.docType === "01" &&
                  doc.sunatStatus === "ACCEPTED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoidDoc(doc);
                        setVoidReason("");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-red-300 bg-red-50 text-red-700 text-xs font-bold cursor-pointer"
                    >
                      Dar de Baja (RA)
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = updateDemoFiscalSettings(companyForm);
              if (!res.ok) setFeedback({ type: "error", text: res.error || "Error" });
              else setFeedback({ type: "success", text: "Datos fiscales demo actualizados." });
            }}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
          >
            <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-teal-600" />
              Emisor Demo SUNAT
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                value={companyForm.ruc}
                onChange={(e) => setCompanyForm({ ...companyForm, ruc: e.target.value })}
                placeholder="RUC Emisor"
                className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
              <input
                type="number"
                value={companyForm.igvPercent}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, igvPercent: Number(e.target.value) })
                }
                placeholder="IGV %"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                value={companyForm.razonSocial}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, razonSocial: e.target.value })
                }
                placeholder="Razón Social"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                value={companyForm.direccion}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, direccion: e.target.value })
                }
                placeholder="Dirección Fiscal"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            {canConfigure && (
              <button className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">
                Guardar Emisor Demo
              </button>
            )}
          </form>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h2 className="font-bold text-base text-slate-900">Series Activas</h2>
            {state.billingSeries.map((s) => (
              <div
                key={s.id}
                className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <strong className="font-mono">{s.series}</strong> · {s.description} (Próx:{" "}
                  {String(s.nextCorrelative).padStart(8, "0")})
                </div>
                {canConfigure && (
                  <button
                    type="button"
                    onClick={() => updateDemoSeries(s.id, { active: !s.active })}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                      s.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {s.active ? "Activa" : "Inactiva"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {xmlDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-5 shadow-2xl space-y-3 max-h-[88vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-base">
                XML UBL 2.1 · {xmlDoc.fullNumber}
              </h3>
              <div className="flex gap-1.5">
                {(["SIGNED", "CDR", "DRAFT"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setXmlTab(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      xmlTab === t ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {t === "SIGNED" ? "XML Firmado" : t === "CDR" ? "CDR SUNAT" : "Borrador"}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setXmlDoc(null)}
                  className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] font-mono">
              {xmlTab === "CDR"
                ? xmlDoc.cdrXml || ""
                : xmlTab === "DRAFT"
                  ? xmlDoc.xmlUnsigned || ""
                  : xmlDoc.xmlSigned || ""}
            </pre>
          </div>
        </div>
      )}

      {showConvert && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = convertSaleToFiscal({
                saleId: convSaleId,
                docType: convDocType,
                customerDocType: convDocTypeCust,
                customerDocNumber: convDocNum.trim() || null,
                customerName: convName,
                customerAddress: convAddress.trim() || null,
              });
              if (!res.ok) setFeedback({ type: "error", text: res.error || "Error" });
              else {
                setShowConvert(false);
                setFeedback({
                  type: "success",
                  text: `${res.fiscalDocument?.fullNumber} emitido en demo con QR SUNAT.`,
                });
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <h3 className="font-bold text-base text-slate-900">
              Facturar Nota de Venta Existente
            </h3>
            <select
              value={convSaleId}
              onChange={(e) => setConvSaleId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            >
              {convertibleSales.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.code} · {cs.customerName} · {formatPEN(cs.total)}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              {(["03", "01"] as const).map((dt) => (
                <button
                  key={dt}
                  type="button"
                  onClick={() => {
                    setConvDocType(dt);
                    if (dt === "01") setConvDocTypeCust("6");
                  }}
                  className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    convDocType === dt ? "bg-slate-900 text-white" : "bg-white text-slate-700"
                  }`}
                >
                  {dt === "03" ? "Boleta (03)" : "Factura (01)"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={convDocTypeCust}
                onChange={(e) => setConvDocTypeCust(e.target.value)}
                className="px-2 py-2 rounded-xl border border-slate-300 text-xs"
              >
                {SUNAT_CUSTOMER_DOC_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                value={convDocNum}
                onChange={(e) => setConvDocNum(e.target.value)}
                placeholder={convDocType === "01" ? "RUC 11 dígitos" : "DNI"}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <input
              required
              value={convName}
              onChange={(e) => setConvName(e.target.value)}
              placeholder="Cliente / Razón Social"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConvert(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">
                Emitir Comprobante
              </button>
            </div>
          </form>
        </div>
      )}

      {ncDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = issueDemoCreditNote({
                relatedDocumentId: ncDoc.id,
                creditNoteCode: ncCode,
                creditNoteReason: ncReason.trim() || null,
                restockInventory: ncRestock,
              });
              if (!res.ok) setFeedback({ type: "error", text: res.error || "Error" });
              else {
                setNcDoc(null);
                setFeedback({
                  type: "success",
                  text: `Nota de Crédito ${res.fiscalDocument?.fullNumber} emitida (Demo).`,
                });
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <h3 className="font-bold text-base text-slate-900">
              Nota de Crédito (07) · {ncDoc.fullNumber}
            </h3>
            <select
              value={ncCode}
              onChange={(e) => setNcCode(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            >
              {SUNAT_CREDIT_NOTE_REASONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
            <input
              value={ncReason}
              onChange={(e) => setNcReason(e.target.value)}
              placeholder="Detalle / motivo (opcional)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={ncRestock}
                onChange={(e) => setNcRestock(e.target.checked)}
              />
              Devolver stock al inventario y anular venta POS
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNcDoc(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold cursor-pointer">
                Emitir Nota de Crédito
              </button>
            </div>
          </form>
        </div>
      )}

      {voidDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = voidDemoFiscalDoc({
                documentId: voidDoc.id,
                reason: voidReason,
              });
              if (!res.ok) setFeedback({ type: "error", text: res.error || "Error" });
              else {
                setVoidDoc(null);
                setFeedback({ type: "success", text: `${voidDoc.fullNumber} dado de baja (RA).` });
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <h3 className="font-bold text-base text-slate-900">
              Comunicación de Baja (RA) · {voidDoc.fullNumber}
            </h3>
            <input
              required
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Motivo de baja..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidDoc(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer">
                Confirmar Baja RA
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
