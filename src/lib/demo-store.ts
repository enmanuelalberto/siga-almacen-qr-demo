"use client";

import { compareFefo, getTodayLimaYmd, isBatchExpired, UnitOption } from "./fefo";
import { roundMoney } from "./pricing";
import {
  SaleFiscalDocumentSummary,
  SaleReceiptRecord,
} from "./sale-receipt";
import { calculateSunatBreakdown, SunatTaxInputItem } from "./sunat-tax";
import { buildSunatQrString, buildUblDraftXml } from "./sunat-ubl-preview";

export type DemoRole =
  | "ADMIN"
  | "WAREHOUSE_MANAGER"
  | "OPERATOR"
  | "REQUESTER"
  | "AUDITOR"
  | "VIEWER";

export interface DemoSlot {
  id: string;
  code: string;
  qrCode: string;
  displayLabel: string;
  active: boolean;
}

export interface DemoShelf {
  id: string;
  code: string;
  qrCode: string;
  name: string;
  active: boolean;
  slots: DemoSlot[];
}

export interface DemoRack {
  id: string;
  code: string;
  qrCode: string;
  name: string;
  floor: string | null;
  active: boolean;
  shelves: DemoShelf[];
}

export interface DemoWarehouse {
  id: string;
  code: string;
  qrCode: string;
  name: string;
  floor: string | null;
  active: boolean;
  racks: DemoRack[];
}

export interface DemoBatch {
  id: string;
  productId: string;
  batchNumber: string;
  expirationDate: string | null;
  status: "ACTIVE" | "EXPIRED" | "QUARANTINE";
}

export interface DemoUnitOption extends UnitOption {
  sunatUnitCode?: string;
}

export interface DemoProduct {
  id: string;
  sku: string;
  barcode: string;
  qrCode: string;
  name: string;
  genericName: string;
  laboratory: string;
  brand?: string;
  model?: string;
  description?: string;
  category: string;
  baseUnitName: string;
  minStockBase: number;
  purchasePrice: number;
  salePrice: number;
  igvType: "10" | "20" | "30";
  requiresColdChain: boolean;
  requiresPrescription: boolean;
  units: DemoUnitOption[];
}

export interface DemoStock {
  id: string;
  batchId: string;
  slotId: string;
  quantityBase: number;
}

export interface DemoMovement {
  id: string;
  type: "ENTRY" | "EXIT" | "RELOCATION" | "WRITE_OFF";
  productId: string;
  batchId: string;
  fromSlotId?: string;
  toSlotId?: string;
  unitUsed: string;
  quantityInput: number;
  quantityBase: number;
  reason: string;
  referenceCode?: string;
  userName: string;
  createdAt: string;
}

export interface DemoRequest {
  id: string;
  code: string;
  pecosaCode?: string;
  officeName: string;
  requestedBy: string;
  approvedBy?: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "DISPATCHED";
  productId: string;
  unitName: string;
  quantityRequested: number;
  quantityBase: number;
  batchNumber?: string;
  slotLabel?: string;
  notes?: string;
  createdAt: string;
}

export interface DemoCustomer {
  id: string;
  name: string;
  docType: "6" | "1" | "4" | "7" | "0" | "-";
  document: string | null;
  phone: string | null;
  address: string | null;
}

export interface DemoFiscalCompany {
  id: string;
  ruc: string;
  razonSocial: string;
  nombreComercial: string;
  ubigeo: string;
  departamento: string;
  provincia: string;
  distrito: string;
  urbanizacion: string;
  direccion: string;
  codLocal: string;
  environment: "BETA" | "PRODUCTION";
  solUser: string;
  igvPercent: number;
}

export interface DemoBillingSeries {
  id: string;
  docType: "01" | "03" | "07" | "08" | "RA" | "RC";
  series: string;
  description: string;
  nextCorrelative: number;
  isDefault: boolean;
  active: boolean;
}

export interface DemoFiscalDocument extends SaleFiscalDocumentSummary {
  saleId?: string | null;
  relatedDocumentId?: string | null;
  xmlSigned?: string | null;
  cdrXml?: string | null;
  sale?: { id: string; code: string; status: string; paymentMethod: string } | null;
  createdBy?: { id: string; name: string } | null;
}

export interface DemoSale extends SaleReceiptRecord {
  customerId: string | null;
}

export interface DemoState {
  role: DemoRole;
  warehouses: DemoWarehouse[];
  products: DemoProduct[];
  batches: DemoBatch[];
  stocks: DemoStock[];
  movements: DemoMovement[];
  requests: DemoRequest[];
  customers: DemoCustomer[];
  sales: DemoSale[];
  fiscalCompany: DemoFiscalCompany;
  billingSeries: DemoBillingSeries[];
  fiscalDocuments: DemoFiscalDocument[];
}

const STORAGE_KEY = "siga_qr_demo_state_v2";

function isoPlusDays(days: number): string {
  const { year, month, day } = getTodayLimaYmd();
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function buildDemoSimulatedSignedDoc(params: {
  company: DemoFiscalCompany;
  docType: "01" | "03" | "07";
  series: string;
  correlative: number;
  issueDate: Date;
  paymentTermsType: "Contado" | "Credito";
  pendingAmount: number;
  installments: { label: string; amount: number; dueDate: Date; currency: string }[];
  customer: { docType: string; docNumber: string; name: string; address: string | null };
  items: SunatTaxInputItem[];
  globalDiscount?: number;
  fixedIdPrefix?: string;
  relatedDoc?: { id: string; docType: string; fullNumber: string; reasonCode: string; reasonDescription: string } | null;
  saleId?: string | null;
  saleRef?: { id: string; code: string; status: string; paymentMethod: string } | null;
  userName: string;
}): DemoFiscalDocument {
  const breakdown = calculateSunatBreakdown({
    items: params.items,
    globalDiscount: params.globalDiscount ?? 0,
    igvPercent: params.company.igvPercent,
    currency: "PEN",
  });
  const correlativeStr = String(params.correlative).padStart(8, "0");
  const fullNumber = `${params.series}-${correlativeStr}`;

  const xmlUnsigned = buildUblDraftXml({
    docType: params.docType,
    series: params.series,
    correlative: params.correlative,
    issueDate: params.issueDate,
    currency: "PEN",
    operationType: "0101",
    paymentTermsType: params.paymentTermsType,
    pendingAmount: params.pendingAmount,
    installments: params.installments,
    legend1000: breakdown.legend1000,
    company: {
      ruc: params.company.ruc,
      razonSocial: params.company.razonSocial,
      nombreComercial: params.company.nombreComercial,
      ubigeo: params.company.ubigeo,
      departamento: params.company.departamento,
      provincia: params.company.provincia,
      distrito: params.company.distrito,
      urbanizacion: params.company.urbanizacion,
      direccion: params.company.direccion,
      codLocal: params.company.codLocal,
    },
    customer: params.customer,
    relatedDoc: params.relatedDoc
      ? {
          docType: params.relatedDoc.docType,
          fullNumber: relatedFullNumber(params.relatedDoc.fullNumber),
          reasonCode: params.relatedDoc.reasonCode,
          reasonDescription: params.relatedDoc.reasonDescription,
        }
      : null,
    opGravadas: breakdown.opGravadas,
    opExoneradas: breakdown.opExoneradas,
    opInafectas: breakdown.opInafectas,
    igvAmount: breakdown.igvAmount,
    totalTaxes: breakdown.totalTaxes,
    valorVenta: breakdown.valorVenta,
    subTotal: breakdown.subTotal,
    totalAmount: breakdown.totalAmount,
    items: breakdown.items,
  });

  // Hash determinista idéntico en SSR y navegador (sin mismatch de hidratación)
  let hashAcc = 2166136261;
  for (let i = 0; i < xmlUnsigned.length; i++) {
    hashAcc ^= xmlUnsigned.charCodeAt(i);
    hashAcc = Math.imul(hashAcc, 16777619);
  }
  const digestSeed = Math.abs(hashAcc).toString(36).toUpperCase().padEnd(16, "0");
  const digestValue = `SIGA${digestSeed}=`;

  const qrPayload =
    params.docType === "01" || params.docType === "03"
      ? buildSunatQrString({
          companyRuc: params.company.ruc,
          docType: params.docType,
          series: params.series,
          correlative: params.correlative,
          igvAmount: breakdown.igvAmount,
          totalAmount: breakdown.totalAmount,
          issueDate: params.issueDate,
          customerDocType: params.customer.docType,
          customerDocNumber: params.customer.docNumber,
          digestValue,
        })
      : null;

  const docWord =
    params.docType === "01"
      ? "Factura"
      : params.docType === "03"
        ? "Boleta de Venta"
        : "Nota de Credito";

  const cdrXml = `<?xml version="1.0" encoding="UTF-8"?>
<ar:ApplicationResponse xmlns:ar="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>CDR-DEMO-${fullNumber}</cbc:ID>
  <cbc:ResponseDate>${params.issueDate.toISOString().slice(0, 10)}</cbc:ResponseDate>
  <cac:DocumentResponse>
    <cac:Response>
      <cbc:ReferenceID>${fullNumber}</cbc:ReferenceID>
      <cbc:ResponseCode>0</cbc:ResponseCode>
      <cbc:Description>La ${docWord} numero ${fullNumber}, ha sido aceptada (Simulador Greenter Demo)</cbc:Description>
    </cac:Response>
  </cac:DocumentResponse>
</ar:ApplicationResponse>`;

  const idToken = params.fixedIdPrefix || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id: `fd-${idToken}`,
    saleId: params.saleId ?? null,
    relatedDocumentId: params.relatedDoc?.id ?? null,
    relatedDocument: params.relatedDoc
      ? {
          id: params.relatedDoc.id,
          docType: params.relatedDoc.docType,
          fullNumber: params.relatedDoc.fullNumber,
        }
      : null,
    docType: params.docType,
    series: params.series,
    correlative: params.correlative,
    fullNumber,
    issueDate: params.issueDate.toISOString(),
    paymentTermsType: params.paymentTermsType,
    pendingAmount: params.pendingAmount,
    customerDocType: params.customer.docType,
    customerDocNumber: params.customer.docNumber,
    customerName: params.customer.name,
    customerAddress: params.customer.address,
    creditNoteCode: params.relatedDoc?.reasonCode ?? null,
    creditNoteReason: params.relatedDoc?.reasonDescription ?? null,
    opGravadas: breakdown.opGravadas,
    opExoneradas: breakdown.opExoneradas,
    opInafectas: breakdown.opInafectas,
    discountTotal: breakdown.discountTotal,
    igvAmount: breakdown.igvAmount,
    totalAmount: breakdown.totalAmount,
    legend1000: breakdown.legend1000,
    environment: params.company.environment,
    sunatStatus: "ACCEPTED",
    sunatCode: "0",
    sunatMessage: `La ${docWord} numero ${fullNumber}, ha sido aceptada (Simulador Demo)`,
    digestValue,
    qrPayload,
    xmlUnsigned,
    xmlSigned: xmlUnsigned.replace(
      "<ext:ExtensionContent/>",
      `<ext:ExtensionContent><ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:SignedInfo><ds:DigestValue>${digestValue}</ds:DigestValue></ds:SignedInfo></ds:Signature></ext:ExtensionContent>`
    ),
    cdrXml,
    installments: params.installments.map((c, idx) => ({
      id: `inst-${idToken}-${idx}`,
      label: c.label,
      amount: roundMoney(c.amount, 2),
      currency: c.currency,
      dueDate: c.dueDate.toISOString(),
    })),
    items: breakdown.items.map((it) => ({
      id: `fdi-${idToken}-${it.lineNumber}`,
      lineNumber: it.lineNumber,
      sku: it.sku,
      description: it.description,
      unitCode: it.unitCode,
      unitLabel: it.unitLabel,
      quantity: it.quantity,
      igvType: it.igvType,
      valorUnitario: it.valorUnitario,
      precioUnitario: it.precioUnitario,
      igvAmount: it.igvAmount,
      lineTotal: it.lineTotal,
    })),
    sale: params.saleRef ?? null,
    createdBy: { id: "demo-user", name: params.userName },
  };
}

function relatedFullNumber(val: string): string {
  return val;
}

export function createInitialDemoState(): DemoState {
  const seedDate = new Date("2026-12-29T18:00:00.000Z");
  const seedIso = seedDate.toISOString();
  const seedEarlierIso = "2026-12-29T17:00:00.000Z";

  const fiscalCompany: DemoFiscalCompany = {
    id: "default",
    ruc: "20000000001",
    razonSocial: "BOTICA DEMO SIGA-QR S.A.C.",
    nombreComercial: "SIGA-QR BETA DEMO",
    ubigeo: "150101",
    departamento: "LIMA",
    provincia: "LIMA",
    distrito: "LIMA",
    urbanizacion: "-",
    direccion: "AV. LARCO 450 - MIRAFLORES",
    codLocal: "0000",
    environment: "BETA",
    solUser: "MODDATOS",
    igvPercent: 18,
  };

  const sampleFiscalDoc = buildDemoSimulatedSignedDoc({
    company: fiscalCompany,
    docType: "03",
    series: "B001",
    correlative: 1,
    issueDate: seedDate,
    fixedIdPrefix: "demo-seed-1",
    paymentTermsType: "Contado",
    pendingAmount: 0,
    installments: [],
    customer: {
      docType: "1",
      docNumber: "41234567",
      name: "Juan Pérez García",
      address: null,
    },
    items: [
      {
        productId: "pr-3",
        sku: "MED-003",
        description: "Ibuprofeno 400mg",
        unitCode: "PK",
        unitLabel: "Blíster",
        quantity: 2,
        unitSalePrice: 3.5,
        lineGrossTotal: 7.0,
        igvType: "10",
      },
    ],
    saleId: "sale-demo-2",
    saleRef: {
      id: "sale-demo-2",
      code: "VTA-DEMO-0002",
      status: "COMPLETED",
      paymentMethod: "YAPE_PLIN",
    },
    userName: "Administrador Demo",
  });

  const sampleSales: DemoSale[] = [
    {
      id: "sale-demo-2",
      code: "VTA-DEMO-0002",
      customerId: "cust-2",
      customerName: "Juan Pérez García",
      customerDoc: "41234567",
      paymentMethod: "YAPE_PLIN",
      subtotal: 7.0,
      discount: 0,
      total: 7.0,
      totalCost: 4.0,
      amountPaid: 7.0,
      changeAmount: 0,
      status: "COMPLETED",
      notes: "Venta demo con Boleta Electrónica + QR",
      cancelReason: null,
      cancelledAt: null,
      createdAt: seedIso,
      user: { id: "demo-user", name: "Administrador Demo", role: "ADMIN" },
      fiscalDocuments: [sampleFiscalDoc],
      items: [
        {
          id: "si-demo-2",
          productId: "pr-3",
          unitName: "Blíster",
          factorToBase: 10,
          quantityInput: 2,
          quantityBase: 20,
          unitSalePrice: 3.5,
          unitPurchasePrice: 2.0,
          lineSubtotal: 7.0,
          lineCost: 4.0,
          batchSummary: "LOT-IBU-26A (Estante A · Bandeja B · Puesto 2)",
          product: {
            id: "pr-3",
            sku: "MED-003",
            barcode: "7750101000035",
            name: "Ibuprofeno 400mg",
            baseUnitName: "Tableta",
          },
          allocations: [
            {
              id: "al-demo-2",
              quantityBase: 20,
              batch: {
                id: "bt-5",
                batchNumber: "LOT-IBU-26A",
                expirationDate: isoPlusDays(45),
              },
              slot: {
                id: "sl-ab2",
                qrCode: "ALM01-ESTA-BANDB-PTO2",
                displayLabel: "Estante A · Bandeja B · Puesto 2",
              },
            },
          ],
        },
      ],
    },
    {
      id: "sale-demo-1",
      code: "VTA-DEMO-0001",
      customerId: "cust-3",
      customerName: "Enmanuel Carrasco",
      customerDoc: null,
      paymentMethod: "EFECTIVO",
      subtotal: 19.9,
      discount: 0,
      total: 19.9,
      totalCost: 12.0,
      amountPaid: 20.0,
      changeAmount: 0.1,
      status: "COMPLETED",
      notes: "Nota de venta lista para convertir a Boleta o Factura",
      cancelReason: null,
      cancelledAt: null,
      createdAt: seedEarlierIso,
      user: { id: "demo-user", name: "Administrador Demo", role: "ADMIN" },
      fiscalDocuments: [],
      items: [
        {
          id: "si-demo-1",
          productId: "pr-4",
          unitName: "Frasco",
          factorToBase: 1,
          quantityInput: 1,
          quantityBase: 1,
          unitSalePrice: 19.9,
          unitPurchasePrice: 12.0,
          lineSubtotal: 19.9,
          lineCost: 12.0,
          batchSummary: "LOT-SHA-27A (Estante B · Bandeja A · Puesto 1)",
          product: {
            id: "pr-4",
            sku: "PER-001",
            barcode: "7750202000014",
            name: "Shampoo Neutro 400ml",
            baseUnitName: "Frasco",
          },
          allocations: [
            {
              id: "al-demo-1",
              quantityBase: 1,
              batch: {
                id: "bt-6",
                batchNumber: "LOT-SHA-27A",
                expirationDate: isoPlusDays(360),
              },
              slot: {
                id: "sl-ba1",
                qrCode: "ALM01-ESTB-BANDA-PTO1",
                displayLabel: "Estante B · Bandeja A · Puesto 1",
              },
            },
          ],
        },
      ],
    },
  ];

  return {
    role: "ADMIN",
    warehouses: [
      {
        id: "wh-1",
        code: "ALM01",
        qrCode: "ALM-ALM01",
        name: "Almacén Central",
        floor: "Piso 1",
        active: true,
        racks: [
          {
            id: "rk-a",
            code: "ESTA",
            qrCode: "ALM01-ESTA",
            name: "Estante A",
            floor: "Piso 1",
            active: true,
            shelves: [
              {
                id: "sh-aa",
                code: "BANDA",
                qrCode: "ALM01-ESTA-BANDA",
                name: "Bandeja A",
                active: true,
                slots: [
                  {
                    id: "sl-aa1",
                    code: "PTO1",
                    qrCode: "ALM01-ESTA-BANDA-PTO1",
                    displayLabel: "Estante A · Bandeja A · Puesto 1",
                    active: true,
                  },
                  {
                    id: "sl-aa2",
                    code: "PTO2",
                    qrCode: "ALM01-ESTA-BANDA-PTO2",
                    displayLabel: "Estante A · Bandeja A · Puesto 2",
                    active: true,
                  },
                  {
                    id: "sl-aa3",
                    code: "PTO3",
                    qrCode: "ALM01-ESTA-BANDA-PTO3",
                    displayLabel: "Estante A · Bandeja A · Puesto 3",
                    active: true,
                  },
                ],
              },
              {
                id: "sh-ab",
                code: "BANDB",
                qrCode: "ALM01-ESTA-BANDB",
                name: "Bandeja B",
                active: true,
                slots: [
                  {
                    id: "sl-ab1",
                    code: "PTO1",
                    qrCode: "ALM01-ESTA-BANDB-PTO1",
                    displayLabel: "Estante A · Bandeja B · Puesto 1",
                    active: true,
                  },
                  {
                    id: "sl-ab2",
                    code: "PTO2",
                    qrCode: "ALM01-ESTA-BANDB-PTO2",
                    displayLabel: "Estante A · Bandeja B · Puesto 2",
                    active: true,
                  },
                ],
              },
            ],
          },
          {
            id: "rk-b",
            code: "ESTB",
            qrCode: "ALM01-ESTB",
            name: "Estante B",
            floor: "Piso 1",
            active: true,
            shelves: [
              {
                id: "sh-ba",
                code: "BANDA",
                qrCode: "ALM01-ESTB-BANDA",
                name: "Bandeja A",
                active: true,
                slots: [
                  {
                    id: "sl-ba1",
                    code: "PTO1",
                    qrCode: "ALM01-ESTB-BANDA-PTO1",
                    displayLabel: "Estante B · Bandeja A · Puesto 1",
                    active: true,
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "wh-2",
        code: "ALM02",
        qrCode: "ALM-ALM02",
        name: "Almacén Sucursal",
        floor: "Piso 4",
        active: true,
        racks: [
          {
            id: "rk-n1",
            code: "EST1",
            qrCode: "ALM02-EST1",
            name: "Estante 1",
            floor: "Piso 4",
            active: true,
            shelves: [
              {
                id: "sh-n1a",
                code: "BANDA",
                qrCode: "ALM02-EST1-BANDA",
                name: "Bandeja A",
                active: true,
                slots: [
                  {
                    id: "sl-n1a1",
                    code: "PTO1",
                    qrCode: "ALM02-EST1-BANDA-PTO1",
                    displayLabel: "Estante 1 · Bandeja A · Puesto 1",
                    active: true,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    products: [
      {
        id: "pr-1",
        sku: "MED-001",
        barcode: "7750101000011",
        qrCode: "PRD-MED001",
        name: "Paracetamol 500mg",
        genericName: "Paracetamol",
        laboratory: "Genfar",
        category: "Medicamento",
        baseUnitName: "Tableta",
        minStockBase: 100,
        purchasePrice: 0.15,
        salePrice: 0.3,
        igvType: "10",
        requiresColdChain: false,
        requiresPrescription: false,
        units: [
          { unitName: "Caja", factorToBase: 100, sunatUnitCode: "BX", isDefaultEntry: true },
          { unitName: "Blíster", factorToBase: 10, sunatUnitCode: "PK", isDefaultExit: true },
          { unitName: "Tableta", factorToBase: 1, sunatUnitCode: "NIU" },
        ],
      },
      {
        id: "pr-2",
        sku: "MED-002",
        barcode: "7750101000028",
        qrCode: "PRD-MED002",
        name: "Amoxicilina 500mg",
        genericName: "Amoxicilina",
        laboratory: "Medifarma",
        category: "Medicamento",
        baseUnitName: "Cápsula",
        minStockBase: 80,
        purchasePrice: 0.25,
        salePrice: 0.45,
        igvType: "10",
        requiresColdChain: false,
        requiresPrescription: true,
        units: [
          { unitName: "Caja", factorToBase: 100, sunatUnitCode: "BX", isDefaultEntry: true },
          { unitName: "Blíster", factorToBase: 10, sunatUnitCode: "PK", isDefaultExit: true },
          { unitName: "Cápsula", factorToBase: 1, sunatUnitCode: "NIU" },
        ],
      },
      {
        id: "pr-3",
        sku: "MED-003",
        barcode: "7750101000035",
        qrCode: "PRD-MED003",
        name: "Ibuprofeno 400mg",
        genericName: "Ibuprofeno",
        laboratory: "Portugal",
        category: "Medicamento",
        baseUnitName: "Tableta",
        minStockBase: 60,
        purchasePrice: 0.2,
        salePrice: 0.35,
        igvType: "10",
        requiresColdChain: false,
        requiresPrescription: false,
        units: [
          { unitName: "Caja", factorToBase: 60, sunatUnitCode: "BX", isDefaultEntry: true },
          { unitName: "Blíster", factorToBase: 10, sunatUnitCode: "PK", isDefaultExit: true },
          { unitName: "Tableta", factorToBase: 1, sunatUnitCode: "NIU" },
        ],
      },
      {
        id: "pr-4",
        sku: "PER-001",
        barcode: "7750202000014",
        qrCode: "PRD-PER001",
        name: "Shampoo Neutro 400ml",
        genericName: "Cuidado Capilar",
        laboratory: "CarePlus",
        category: "Perfumería",
        baseUnitName: "Frasco",
        minStockBase: 10,
        purchasePrice: 12.0,
        salePrice: 19.9,
        igvType: "10",
        requiresColdChain: false,
        requiresPrescription: false,
        units: [
          { unitName: "Caja", factorToBase: 12, sunatUnitCode: "BX", isDefaultEntry: true },
          { unitName: "Frasco", factorToBase: 1, sunatUnitCode: "BO", isDefaultExit: true },
        ],
      },
    ],
    batches: [
      { id: "bt-1", productId: "pr-1", batchNumber: "LOT-PAR-25A", expirationDate: isoPlusDays(18), status: "ACTIVE" },
      { id: "bt-2", productId: "pr-1", batchNumber: "LOT-PAR-26B", expirationDate: isoPlusDays(220), status: "ACTIVE" },
      { id: "bt-3", productId: "pr-2", batchNumber: "LOT-AMO-24X", expirationDate: isoPlusDays(-14), status: "EXPIRED" },
      { id: "bt-4", productId: "pr-2", batchNumber: "LOT-AMO-26A", expirationDate: isoPlusDays(180), status: "ACTIVE" },
      { id: "bt-5", productId: "pr-3", batchNumber: "LOT-IBU-26A", expirationDate: isoPlusDays(45), status: "ACTIVE" },
      { id: "bt-6", productId: "pr-4", batchNumber: "LOT-SHA-27A", expirationDate: isoPlusDays(360), status: "ACTIVE" },
    ],
    stocks: [
      { id: "st-1", batchId: "bt-1", slotId: "sl-aa1", quantityBase: 150 },
      { id: "st-2", batchId: "bt-2", slotId: "sl-ab1", quantityBase: 300 },
      { id: "st-3", batchId: "bt-3", slotId: "sl-aa2", quantityBase: 40 },
      { id: "st-4", batchId: "bt-4", slotId: "sl-aa2", quantityBase: 200 },
      { id: "st-5", batchId: "bt-5", slotId: "sl-ab2", quantityBase: 120 },
      { id: "st-6", batchId: "bt-6", slotId: "sl-ba1", quantityBase: 24 },
    ],
    movements: [
      {
        id: "mv-1",
        type: "ENTRY",
        productId: "pr-1",
        batchId: "bt-1",
        toSlotId: "sl-aa1",
        unitUsed: "Blíster",
        quantityInput: 15,
        quantityBase: 150,
        reason: "Inventario inicial de demostración",
        userName: "Administrador Demo",
        createdAt: seedEarlierIso,
      },
      {
        id: "mv-2",
        type: "ENTRY",
        productId: "pr-2",
        batchId: "bt-4",
        toSlotId: "sl-aa2",
        unitUsed: "Caja",
        quantityInput: 2,
        quantityBase: 200,
        reason: "Ingreso inicial de demostración",
        userName: "Administrador Demo",
        createdAt: seedEarlierIso,
      },
    ],
    requests: [
      {
        id: "rq-1",
        code: "SOL-0001",
        officeName: "Área de Tópico / Enfermería",
        requestedBy: "Ana Tópico Solicitante",
        status: "PENDING",
        productId: "pr-1",
        unitName: "Blíster",
        quantityRequested: 5,
        quantityBase: 50,
        notes: "Reposición semanal",
        createdAt: seedEarlierIso,
      },
    ],
    customers: [
      {
        id: "cust-1",
        name: "Corporación Médica Lima S.A.C.",
        docType: "6",
        document: "20455667781",
        phone: "999111222",
        address: "Av. Javier Prado Este 1450, Lima",
      },
      {
        id: "cust-2",
        name: "Juan Pérez García",
        docType: "1",
        document: "41234567",
        phone: "987654321",
        address: null,
      },
      {
        id: "cust-3",
        name: "Enmanuel Carrasco",
        docType: "-",
        document: null,
        phone: "912345678",
        address: null,
      },
    ],
    sales: sampleSales,
    fiscalCompany,
    billingSeries: [
      { id: "ser-01", docType: "01", series: "F001", description: "Facturas Electrónicas", nextCorrelative: 1, isDefault: true, active: true },
      { id: "ser-03", docType: "03", series: "B001", description: "Boletas de Venta", nextCorrelative: 2, isDefault: true, active: true },
      { id: "ser-07f", docType: "07", series: "FC01", description: "Notas de Crédito (Factura)", nextCorrelative: 1, isDefault: true, active: true },
      { id: "ser-07b", docType: "07", series: "BC01", description: "Notas de Crédito (Boleta)", nextCorrelative: 1, isDefault: false, active: true },
      { id: "ser-ra", docType: "RA", series: "RA", description: "Comunicación de Baja", nextCorrelative: 1, isDefault: true, active: true },
    ],
    fiscalDocuments: [sampleFiscalDoc],
  };
}

export function loadDemoState(): DemoState {
  if (typeof window === "undefined") return createInitialDemoState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialDemoState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw) as DemoState;
  } catch {
    return createInitialDemoState();
  }
}

export function saveDemoState(state: DemoState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDemoState(): DemoState {
  const fresh = createInitialDemoState();
  saveDemoState(fresh);
  return fresh;
}

export function getRoleDisplayName(role: DemoRole): string {
  switch (role) {
    case "ADMIN":
      return "Administrador";
    case "WAREHOUSE_MANAGER":
      return "Jefe de Almacén";
    case "OPERATOR":
      return "Almacenero";
    case "REQUESTER":
      return "Solicitante";
    case "AUDITOR":
      return "Inventariador";
    case "VIEWER":
      return "Consulta";
  }
}

export function findAllSlots(state: DemoState) {
  return state.warehouses.flatMap((w) =>
    w.racks.flatMap((r) =>
      r.shelves.flatMap((sh) =>
        sh.slots.map((sl) => ({
          ...sl,
          warehouseId: w.id,
          warehouseName: w.name,
          floor: r.floor || w.floor,
          rackId: r.id,
          rackName: r.name,
          shelfId: sh.id,
          shelfName: sh.name,
        }))
      )
    )
  );
}

export function sortBatchesFefo(batches: DemoBatch[]): DemoBatch[] {
  return [...batches].sort((a, b) => compareFefo(a.expirationDate, b.expirationDate));
}

export function isDemoBatchExpired(b: DemoBatch): boolean {
  return b.status === "EXPIRED" || b.status === "QUARANTINE" || isBatchExpired(b.expirationDate);
}
