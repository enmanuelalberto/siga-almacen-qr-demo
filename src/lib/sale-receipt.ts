import QRCode from "qrcode";
import { formatCalendarDatePe } from "./fefo";
import { formatPEN, roundMoney } from "./pricing";
import { SUNAT_DOC_TYPE_LABELS } from "./sunat-catalogs";

export type PaymentMethod =
  | "EFECTIVO"
  | "YAPE_PLIN"
  | "TARJETA"
  | "TRANSFERENCIA";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  EFECTIVO: "Efectivo",
  YAPE_PLIN: "Yape / Plin",
  TARJETA: "Tarjeta",
  TRANSFERENCIA: "Transferencia",
};

export interface FiscalCompanyReceiptInfo {
  ruc: string;
  razonSocial: string;
  nombreComercial?: string | null;
  direccion: string;
  distrito?: string;
  provincia?: string;
  departamento?: string;
  igvPercent?: number;
  environment?: string;
}

export interface SaleFiscalDocumentSummary {
  id: string;
  docType: string;
  series: string;
  correlative: number;
  fullNumber: string;
  issueDate?: string;
  paymentTermsType: string;
  pendingAmount?: number;
  customerDocType: string;
  customerDocNumber: string;
  customerName: string;
  customerAddress?: string | null;
  creditNoteCode?: string | null;
  creditNoteReason?: string | null;
  opGravadas: number;
  opExoneradas: number;
  opInafectas: number;
  discountTotal?: number;
  igvAmount: number;
  totalAmount: number;
  legend1000: string;
  environment: string;
  sunatStatus: string;
  sunatCode?: string | null;
  sunatMessage?: string | null;
  ticket?: string | null;
  digestValue?: string | null;
  qrPayload?: string | null;
  xmlUnsigned?: string | null;
  relatedDocument?: { id: string; docType: string; fullNumber: string } | null;
  installments?: {
    id: string;
    label: string;
    amount: number;
    currency: string;
    dueDate: string;
  }[];
  items?: {
    id?: string;
    lineNumber: number;
    sku: string;
    description: string;
    unitCode: string;
    unitLabel: string;
    quantity: number;
    igvType?: string;
    valorUnitario: number;
    precioUnitario: number;
    igvAmount: number;
    lineTotal: number;
  }[];
}

export interface SaleReceiptRecord {
  id: string;
  code: string;
  customerName: string;
  customerDoc: string | null;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discount: number;
  total: number;
  totalCost: number;
  amountPaid: number;
  changeAmount: number;
  status: "COMPLETED" | "CANCELLED";
  notes: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  user: { id: string; name: string; role?: string };
  cancelledBy?: { id: string; name: string } | null;
  fiscalDocuments?: SaleFiscalDocumentSummary[];
  items: {
    id: string;
    productId: string;
    unitName: string;
    factorToBase: number;
    quantityInput: number;
    quantityBase: number;
    unitSalePrice: number;
    unitPurchasePrice: number;
    lineSubtotal: number;
    lineCost: number;
    batchSummary: string | null;
    product: {
      id: string;
      sku: string;
      barcode: string;
      name: string;
      baseUnitName: string;
    };
    allocations?: {
      id: string;
      quantityBase: number;
      batch: { id: string; batchNumber: string; expirationDate: string | null };
      slot: { id: string; qrCode: string; displayLabel: string };
    }[];
  }[];
}

function getSunatStatusLabel(status: string): string {
  switch (status) {
    case "ACCEPTED":
      return "ACEPTADO POR SUNAT";
    case "OBSERVED":
      return "ACEPTADO CON OBSERVACIONES";
    case "REJECTED":
      return "RECHAZADO POR SUNAT";
    case "VOIDED":
      return "ANULADO / DADO DE BAJA";
    case "SENT":
      return "ENVIADO A SUNAT (TICKET EN PROCESO)";
    case "EXCEPTION":
      return "PENDIENTE DE REENVIO (ERROR CONEXION)";
    default:
      return "PENDIENTE DE ENVIO SUNAT";
  }
}

async function generateQrDataUrl(qrPayload: string | null | undefined): Promise<string | null> {
  const payload = String(qrPayload ?? "").trim();
  if (!payload) return null;
  try {
    return await QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "Q",
    });
  } catch {
    return null;
  }
}

function formatLimaDateTime(dateInput: string | Date): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("es-PE", { timeZone: "America/Lima" });
}

interface NormalizedReceipt {
  docTitle: string;
  docCode: string;
  refSaleCode: string | null;
  issueDateStr: string;
  cashierName: string;
  customerName: string;
  customerDocLabel: string;
  customerAddress: string | null;
  paymentMethodLabel: string;
  statusCancelled: boolean;
  notes: string | null;
  subtotalGross: number;
  discount: number;
  total: number;
  amountPaid: number;
  changeAmount: number;
  showCashTendered: boolean;
  fiscalDoc: SaleFiscalDocumentSummary | null;
  items: {
    sku: string;
    description: string;
    qtyLabel: string;
    batchSummary: string | null;
    unitPriceText: string;
    lineTotal: number;
  }[];
}

function normalizeReceiptFromSale(
  sale: SaleReceiptRecord
): NormalizedReceipt {
  // Preferir el documento 01/03 activo más reciente si hubiera un REJECTED/VOIDED anterior
  const activeFiscal =
    sale.fiscalDocuments?.find(
      (d) =>
        (d.docType === "01" || d.docType === "03") &&
        d.sunatStatus !== "VOIDED" &&
        d.sunatStatus !== "REJECTED"
    ) ??
    sale.fiscalDocuments?.[0] ??
    null;

  const docTitle = activeFiscal
    ? (
        SUNAT_DOC_TYPE_LABELS[activeFiscal.docType] ?? "COMPROBANTE ELECTRONICO"
      ).toUpperCase()
    : "NOTA DE VENTA";
  const docCode = activeFiscal ? activeFiscal.fullNumber : sale.code;
  const custDocStr = activeFiscal
    ? activeFiscal.customerDocType !== "-" && activeFiscal.customerDocNumber
      ? `${activeFiscal.customerDocType === "6" ? "RUC" : activeFiscal.customerDocType === "1" ? "DNI" : "Doc"} ${activeFiscal.customerDocNumber}`
      : ""
    : sale.customerDoc ?? "";

  return {
    docTitle,
    docCode,
    refSaleCode: activeFiscal ? sale.code : null,
    issueDateStr: formatLimaDateTime(activeFiscal?.issueDate ?? sale.createdAt),
    cashierName: sale.user?.name ?? "-",
    customerName: activeFiscal?.customerName ?? sale.customerName,
    customerDocLabel: custDocStr,
    customerAddress: activeFiscal?.customerAddress ?? null,
    paymentMethodLabel:
      PAYMENT_METHOD_LABELS[sale.paymentMethod] ?? sale.paymentMethod,
    statusCancelled:
      sale.status === "CANCELLED" || activeFiscal?.sunatStatus === "VOIDED",
    notes: sale.notes,
    subtotalGross: sale.subtotal,
    discount: sale.discount,
    total: activeFiscal ? activeFiscal.totalAmount : sale.total,
    amountPaid: sale.amountPaid,
    changeAmount: sale.changeAmount,
    showCashTendered: sale.paymentMethod === "EFECTIVO",
    fiscalDoc: activeFiscal,
    items: sale.items.map((it) => ({
      sku: it.product.sku,
      description: it.product.name,
      qtyLabel: `${it.quantityInput} ${it.unitName}`,
      batchSummary: it.batchSummary,
      unitPriceText: formatPEN(it.unitSalePrice, {
        unitPrecision: it.factorToBase === 1,
      }),
      lineTotal: it.lineSubtotal,
    })),
  };
}

function normalizeReceiptFromFiscalDoc(
  fiscalDoc: SaleFiscalDocumentSummary & {
    sale?: { code?: string; status?: string; paymentMethod?: string } | null;
    createdBy?: { name?: string } | null;
  }
): NormalizedReceipt {
  const docTitle = (
    SUNAT_DOC_TYPE_LABELS[fiscalDoc.docType] ?? "COMPROBANTE ELECTRONICO"
  ).toUpperCase();
  const custDocStr =
    fiscalDoc.customerDocType !== "-" && fiscalDoc.customerDocNumber
      ? `${fiscalDoc.customerDocType === "6" ? "RUC" : fiscalDoc.customerDocType === "1" ? "DNI" : "Doc"} ${fiscalDoc.customerDocNumber}`
      : "";
  const items = (fiscalDoc.items ?? []).map((it) => ({
    sku: it.sku,
    description: it.description,
    qtyLabel: `${it.quantity} ${it.unitLabel || it.unitCode}`,
    batchSummary: null,
    unitPriceText: formatPEN(it.precioUnitario, { unitPrecision: true }),
    lineTotal: it.lineTotal,
  }));
  const discount = roundMoney(fiscalDoc.discountTotal ?? 0, 2);
  const subtotalGross = roundMoney(
    items.reduce((acc, it) => acc + it.lineTotal, 0) + discount,
    2
  );
  const pm = (fiscalDoc.sale?.paymentMethod ?? "EFECTIVO") as PaymentMethod;

  return {
    docTitle,
    docCode: fiscalDoc.fullNumber,
    refSaleCode: fiscalDoc.sale?.code ?? null,
    issueDateStr: formatLimaDateTime(fiscalDoc.issueDate ?? new Date()),
    cashierName: fiscalDoc.createdBy?.name ?? "-",
    customerName: fiscalDoc.customerName,
    customerDocLabel: custDocStr,
    customerAddress: fiscalDoc.customerAddress ?? null,
    paymentMethodLabel: PAYMENT_METHOD_LABELS[pm] ?? pm,
    statusCancelled:
      fiscalDoc.sunatStatus === "VOIDED" ||
      fiscalDoc.sale?.status === "CANCELLED",
    notes: fiscalDoc.relatedDocument
      ? `Modifica a ${fiscalDoc.relatedDocument.fullNumber} (${fiscalDoc.creditNoteReason ?? "Anulación"})`
      : null,
    subtotalGross,
    discount,
    total: fiscalDoc.totalAmount,
    amountPaid: fiscalDoc.totalAmount,
    changeAmount: 0,
    showCashTendered: false,
    fiscalDoc,
    items,
  };
}

async function buildReceiptPdfDocument(
  receipt: NormalizedReceipt,
  companyName: string,
  format: "TICKET_80" | "A4",
  fiscalCompany?: FiscalCompanyReceiptInfo | null
) {
  const { jsPDF } = await import("jspdf");
  const fiscalDoc = receipt.fiscalDoc;
  const igvPercent = fiscalCompany?.igvPercent ?? 18;
  const qrDataUrl = fiscalDoc
    ? await generateQrDataUrl(fiscalDoc.qrPayload)
    : null;

  const emitterTitle =
    fiscalDoc && fiscalCompany?.razonSocial
      ? fiscalCompany.razonSocial
      : companyName || "SIGA-QR ALMACÉN";
  const emitterSub =
    fiscalDoc && fiscalCompany?.nombreComercial
      ? fiscalCompany.nombreComercial
      : null;
  const emitterAddress =
    fiscalDoc && fiscalCompany
      ? `${fiscalCompany.direccion}${fiscalCompany.distrito ? ` · ${fiscalCompany.distrito} - ${fiscalCompany.provincia ?? ""} - ${fiscalCompany.departamento ?? ""}` : ""}`
      : null;

  if (format === "TICKET_80") {
    const installmentsCount = fiscalDoc?.installments?.length ?? 0;
    const estHeight = Math.max(
      175,
      142 +
        receipt.items.length * 18 +
        installmentsCount * 5 +
        (qrDataUrl ? 42 : 10)
    );
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [80, estHeight],
    });

    let y = 7;
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "bold");
    const titleLines = doc.splitTextToSize(emitterTitle, 72);
    doc.text(titleLines, 40, y, { align: "center" });
    y += titleLines.length * 4.2;

    if (emitterSub) {
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.text(emitterSub, 40, y, { align: "center" });
      y += 3.5;
    }

    if (fiscalDoc && fiscalCompany?.ruc) {
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text(`RUC: ${fiscalCompany.ruc}`, 40, y, { align: "center" });
      y += 3.6;
    }

    if (emitterAddress) {
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      const addrLines = doc.splitTextToSize(emitterAddress, 72);
      doc.text(addrLines, 40, y, { align: "center" });
      y += addrLines.length * 2.9 + 1;
    }

    doc.line(4, y, 76, y);
    y += 3.5;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(receipt.docTitle, 40, y, { align: "center" });
    y += 4;
    doc.setFontSize(9.5);
    doc.text(receipt.docCode, 40, y, { align: "center" });
    y += 3.8;

    if (fiscalDoc) {
      doc.setFontSize(6.7);
      doc.setFont("helvetica", "normal");
      const refText = receipt.refSaleCode
        ? `Ref: ${receipt.refSaleCode} · ${fiscalDoc.environment}`
        : fiscalDoc.environment;
      doc.text(refText, 40, y, { align: "center" });
      y += 3.5;
    }

    if (receipt.statusCancelled) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(185, 28, 28);
      doc.text("** COMPROBANTE ANULADO **", 40, y, { align: "center" });
      doc.setTextColor(0, 0, 0);
      y += 4;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    doc.text(`Fecha: ${receipt.issueDateStr}`, 4, y);
    y += 3.6;
    doc.text(`Atendido por: ${receipt.cashierName}`, 4, y);
    y += 3.6;
    const custLines = doc.splitTextToSize(
      `Cliente: ${receipt.customerName}${receipt.customerDocLabel ? ` (${receipt.customerDocLabel})` : ""}`,
      72
    );
    doc.text(custLines, 4, y);
    y += custLines.length * 3.4;

    if (fiscalDoc?.relatedDocument) {
      const refDocLines = doc.splitTextToSize(
        `Ref. Modificada: ${fiscalDoc.relatedDocument.fullNumber} (${fiscalDoc.creditNoteReason ?? ""})`,
        72
      );
      doc.text(refDocLines, 4, y);
      y += refDocLines.length * 3.2;
    }

    y += 1;
    doc.line(4, y, 76, y);
    y += 3.4;

    for (const it of receipt.items) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      const nameLines = doc.splitTextToSize(it.description, 72);
      doc.text(nameLines, 4, y);
      y += nameLines.length * 3.4;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.3);
      doc.text(`${it.qtyLabel} x ${it.unitPriceText}`, 4, y);
      doc.text(formatPEN(it.lineTotal), 76, y, { align: "right" });
      y += 3.4;

      if (it.batchSummary) {
        doc.setFontSize(6.4);
        doc.setTextColor(80, 80, 80);
        const batchLines = doc.splitTextToSize(`Lote: ${it.batchSummary}`, 72);
        doc.text(batchLines, 4, y);
        doc.setTextColor(0, 0, 0);
        y += batchLines.length * 2.9;
      }
      y += 1.1;
    }

    doc.line(4, y, 76, y);
    y += 3.8;

    doc.setFontSize(7.6);
    if (fiscalDoc) {
      if (receipt.discount > 0) {
        doc.text("Desc. aplicado:", 4, y);
        doc.text(`- ${formatPEN(receipt.discount)}`, 76, y, { align: "right" });
        y += 3.5;
      }
      if (fiscalDoc.opGravadas > 0) {
        doc.text("Op. Gravadas:", 4, y);
        doc.text(formatPEN(fiscalDoc.opGravadas), 76, y, { align: "right" });
        y += 3.5;
      }
      if (fiscalDoc.opExoneradas > 0) {
        doc.text("Op. Exoneradas:", 4, y);
        doc.text(formatPEN(fiscalDoc.opExoneradas), 76, y, { align: "right" });
        y += 3.5;
      }
      if (fiscalDoc.opInafectas > 0) {
        doc.text("Op. Inafectas:", 4, y);
        doc.text(formatPEN(fiscalDoc.opInafectas), 76, y, { align: "right" });
        y += 3.5;
      }
      doc.text(`IGV (${igvPercent}%):`, 4, y);
      doc.text(formatPEN(fiscalDoc.igvAmount), 76, y, { align: "right" });
      y += 3.8;
    } else {
      doc.text("Subtotal:", 4, y);
      doc.text(formatPEN(receipt.subtotalGross), 76, y, { align: "right" });
      y += 3.8;
      if (receipt.discount > 0) {
        doc.text("Descuento:", 4, y);
        doc.text(`- ${formatPEN(receipt.discount)}`, 76, y, { align: "right" });
        y += 3.8;
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("TOTAL:", 4, y);
    doc.text(formatPEN(receipt.total), 76, y, { align: "right" });
    y += 4.3;

    if (fiscalDoc) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      const legLines = doc.splitTextToSize(fiscalDoc.legend1000, 72);
      doc.text(legLines, 4, y);
      y += legLines.length * 3.1 + 1;

      if (fiscalDoc.paymentTermsType === "Credito") {
        doc.setFont("helvetica", "bold");
        doc.text(
          `Condición: CRÉDITO · Neto pend.: ${formatPEN(fiscalDoc.pendingAmount ?? fiscalDoc.totalAmount)}`,
          4,
          y
        );
        y += 3.4;
        doc.setFont("helvetica", "normal");
        for (const c of fiscalDoc.installments ?? []) {
          doc.text(
            `${c.label}: ${formatPEN(c.amount)} · Venc ${formatCalendarDatePe(c.dueDate)}`,
            4,
            y
          );
          y += 3.2;
        }
        y += 1;
      }
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    if (!fiscalDoc || fiscalDoc.paymentTermsType !== "Credito") {
      doc.text(`Pago: ${receipt.paymentMethodLabel}`, 4, y);
      doc.text(formatPEN(receipt.amountPaid), 76, y, { align: "right" });
      y += 3.6;
      if (receipt.showCashTendered) {
        doc.text("Vuelto:", 4, y);
        doc.text(formatPEN(receipt.changeAmount), 76, y, { align: "right" });
        y += 4.2;
      }
    }

    if (qrDataUrl && fiscalDoc) {
      y += 1;
      doc.addImage(qrDataUrl, "PNG", 27, y, 26, 26);
      y += 27.5;
      if (fiscalDoc.digestValue) {
        doc.setFontSize(6.2);
        doc.text(`Hash: ${fiscalDoc.digestValue}`, 40, y, { align: "center" });
        y += 3.2;
      }
    }

    y += 1.5;
    doc.setFontSize(7);
    doc.text(
      fiscalDoc
        ? getSunatStatusLabel(fiscalDoc.sunatStatus)
        : "Gracias por su preferencia",
      40,
      y,
      { align: "center" }
    );
    if (fiscalDoc && fiscalDoc.sunatCode) {
      y += 3.2;
      doc.setFontSize(6.3);
      doc.text(`SUNAT Cód. ${fiscalDoc.sunatCode}`, 40, y, { align: "center" });
    }

    return { doc, filename: `${receipt.docCode}-ticket.pdf` };
  }

  // Formal A4 PDF
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF();

  doc.setFontSize(13.5);
  doc.setFont("helvetica", "bold");
  doc.text(emitterTitle, 14, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  let headerY = 20.5;
  if (fiscalDoc && fiscalCompany?.ruc) {
    doc.setFont("helvetica", "bold");
    doc.text(`RUC: ${fiscalCompany.ruc}`, 14, headerY);
    doc.setFont("helvetica", "normal");
    headerY += 4.5;
  }
  if (emitterAddress) {
    const addrLines = doc.splitTextToSize(emitterAddress, 112);
    doc.text(addrLines, 14, headerY);
    headerY += addrLines.length * 4;
  }

  // Recuadro derecho de serie/numero SUNAT
  doc.setDrawColor(180, 180, 180);
  doc.roundedRect(132, 11, 64, 23, 2, 2);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  const boxTitleLines = doc.splitTextToSize(receipt.docTitle, 60);
  doc.text(boxTitleLines, 164, 17, { align: "center" });
  doc.setFontSize(11.5);
  doc.text(receipt.docCode, 164, 26.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    receipt.refSaleCode ? `Ref: ${receipt.refSaleCode}` : fiscalDoc?.environment ?? "",
    164,
    31.5,
    { align: "center" }
  );

  let infoY = Math.max(headerY + 4, 39);
  doc.setFontSize(9.2);
  doc.text(`Fecha de emisión: ${receipt.issueDateStr}`, 14, infoY);
  doc.text(`Atendido por: ${receipt.cashierName}`, 120, infoY);
  infoY += 5.5;
  doc.text(
    `Cliente: ${receipt.customerName}${receipt.customerDocLabel ? ` (${receipt.customerDocLabel})` : ""}`,
    14,
    infoY
  );
  doc.text(
    `Estado: ${receipt.statusCancelled ? "ANULADA" : fiscalDoc ? getSunatStatusLabel(fiscalDoc.sunatStatus) : "COMPLETADA"}`,
    120,
    infoY
  );
  infoY += 5.5;

  if (receipt.customerAddress) {
    doc.text(`Dirección: ${receipt.customerAddress}`, 14, infoY);
    infoY += 5.5;
  }
  doc.text(
    `Condición: ${fiscalDoc?.paymentTermsType === "Credito" ? "CRÉDITO" : `Contado (${receipt.paymentMethodLabel})`}`,
    14,
    infoY
  );
  infoY += 5.5;
  if (receipt.notes) {
    const nLines = doc.splitTextToSize(`Referencia / Nota: ${receipt.notes}`, 182);
    doc.text(nLines, 14, infoY);
    infoY += nLines.length * 4.5 + 1;
  }

  autoTable(doc, {
    startY: infoY + 2,
    styles: { fontSize: 8.5 },
    head: [["SKU", "Descripción", "Cant.", "Lote / Ubicación FEFO", "P. Unit.", "Subtotal"]],
    body: receipt.items.map((it) => [
      it.sku,
      it.description,
      it.qtyLabel,
      it.batchSummary || "-",
      it.unitPriceText,
      formatPEN(it.lineTotal),
    ]),
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 120;

  let ty = finalY + 8;
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");

  if (fiscalDoc) {
    if (receipt.discount > 0) {
      doc.setTextColor(100, 100, 100);
      doc.text(
        `Descuento aplicado (ya deducido): - ${formatPEN(receipt.discount)}`,
        196,
        ty,
        { align: "right" }
      );
      doc.setTextColor(0, 0, 0);
      ty += 5;
    }
    if (fiscalDoc.opGravadas > 0) {
      doc.text(`Op. Gravadas: ${formatPEN(fiscalDoc.opGravadas)}`, 196, ty, { align: "right" });
      ty += 5;
    }
    if (fiscalDoc.opExoneradas > 0) {
      doc.text(`Op. Exoneradas: ${formatPEN(fiscalDoc.opExoneradas)}`, 196, ty, { align: "right" });
      ty += 5;
    }
    if (fiscalDoc.opInafectas > 0) {
      doc.text(`Op. Inafectas: ${formatPEN(fiscalDoc.opInafectas)}`, 196, ty, { align: "right" });
      ty += 5;
    }
    doc.text(`IGV (${igvPercent}%): ${formatPEN(fiscalDoc.igvAmount)}`, 196, ty, {
      align: "right",
    });
    ty += 5.5;
  } else {
    doc.text(`Subtotal: ${formatPEN(receipt.subtotalGross)}`, 196, ty, { align: "right" });
    ty += 5.5;
    if (receipt.discount > 0) {
      doc.text(`Descuento: - ${formatPEN(receipt.discount)}`, 196, ty, { align: "right" });
      ty += 5.5;
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text(`TOTAL: ${formatPEN(receipt.total)}`, 196, ty, { align: "right" });

  let leftY = finalY + 8;
  if (fiscalDoc) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(fiscalDoc.legend1000, 14, leftY);
    leftY += 5;

    if (fiscalDoc.paymentTermsType === "Credito") {
      doc.setFontSize(8.5);
      doc.text(
        `Crédito - Pendiente de pago: ${formatPEN(fiscalDoc.pendingAmount ?? fiscalDoc.totalAmount)}`,
        14,
        leftY
      );
      leftY += 4.5;
      doc.setFont("helvetica", "normal");
      for (const c of fiscalDoc.installments ?? []) {
        doc.text(
          `${c.label}: ${formatPEN(c.amount)} · Vencimiento: ${formatCalendarDatePe(c.dueDate)}`,
          14,
          leftY
        );
        leftY += 4;
      }
      leftY += 2;
    }

    if (qrDataUrl) {
      doc.addImage(qrDataUrl, "PNG", 14, leftY, 30, 30);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(
        `Representación impresa de ${SUNAT_DOC_TYPE_LABELS[fiscalDoc.docType] ?? "Comprobante"}`,
        48,
        leftY + 6
      );
      doc.text(`Estado: ${getSunatStatusLabel(fiscalDoc.sunatStatus)}`, 48, leftY + 11);
      if (fiscalDoc.digestValue) {
        doc.text(`Resumen Hash: ${fiscalDoc.digestValue}`, 48, leftY + 16);
      }
      if (fiscalDoc.sunatCode || fiscalDoc.sunatMessage) {
        const msgLines = doc.splitTextToSize(
          `SUNAT (${fiscalDoc.sunatCode ?? "-"}): ${fiscalDoc.sunatMessage ?? ""}`,
          82
        );
        doc.text(msgLines, 48, leftY + 21);
      }
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.text(
        `Estado SUNAT: ${getSunatStatusLabel(fiscalDoc.sunatStatus)}${fiscalDoc.sunatMessage ? ` · ${fiscalDoc.sunatMessage}` : ""}`,
        14,
        leftY
      );
    }
  }

  if (receipt.showCashTendered) {
    ty += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text(
      `Recibido: ${formatPEN(receipt.amountPaid)} · Vuelto: ${formatPEN(roundMoney(receipt.changeAmount))}`,
      196,
      ty,
      { align: "right" }
    );
  }

  return { doc, filename: `${receipt.docCode}.pdf` };
}

export async function downloadSaleTicketPdf(
  sale: SaleReceiptRecord,
  companyName: string,
  format: "TICKET_80" | "A4",
  fiscalCompany?: FiscalCompanyReceiptInfo | null
) {
  const receipt = normalizeReceiptFromSale(sale);
  const { doc, filename } = await buildReceiptPdfDocument(
    receipt,
    companyName,
    format,
    fiscalCompany
  );
  doc.save(filename);
}

export async function downloadFiscalDocPdf(
  fiscalDoc: SaleFiscalDocumentSummary & {
    sale?: { code?: string; status?: string; paymentMethod?: string } | null;
    createdBy?: { name?: string } | null;
  },
  fiscalCompany: FiscalCompanyReceiptInfo,
  format: "TICKET_80" | "A4"
) {
  const receipt = normalizeReceiptFromFiscalDoc(fiscalDoc);
  const { doc, filename } = await buildReceiptPdfDocument(
    receipt,
    fiscalCompany.razonSocial,
    format,
    fiscalCompany
  );
  doc.save(filename);
}

export async function buildSaleReceiptPdfBytes(
  sale: SaleReceiptRecord,
  companyName: string,
  format: "TICKET_80" | "A4",
  fiscalCompany?: FiscalCompanyReceiptInfo | null
): Promise<ArrayBuffer> {
  const receipt = normalizeReceiptFromSale(sale);
  const { doc } = await buildReceiptPdfDocument(
    receipt,
    companyName,
    format,
    fiscalCompany
  );
  return doc.output("arraybuffer");
}
