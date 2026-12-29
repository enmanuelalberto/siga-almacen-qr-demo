"use client";

import { compareFefo, isBatchExpired, UnitOption } from "./fefo";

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
  status: "ACTIVE" | "EXPIRED";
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
  requiresColdChain: boolean;
  requiresPrescription: boolean;
  units: UnitOption[];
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

export interface DemoState {
  role: DemoRole;
  warehouses: DemoWarehouse[];
  products: DemoProduct[];
  batches: DemoBatch[];
  stocks: DemoStock[];
  movements: DemoMovement[];
  requests: DemoRequest[];
}

const STORAGE_KEY = "siga_qr_demo_state_v1";

function isoPlusDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function createInitialDemoState(): DemoState {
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
        requiresColdChain: false,
        requiresPrescription: false,
        units: [
          { unitName: "Caja", factorToBase: 100, isDefaultEntry: true },
          { unitName: "Blíster", factorToBase: 10, isDefaultExit: true },
          { unitName: "Tableta", factorToBase: 1 },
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
        requiresColdChain: false,
        requiresPrescription: true,
        units: [
          { unitName: "Caja", factorToBase: 100, isDefaultEntry: true },
          { unitName: "Blíster", factorToBase: 10, isDefaultExit: true },
          { unitName: "Cápsula", factorToBase: 1 },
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
        requiresColdChain: false,
        requiresPrescription: false,
        units: [
          { unitName: "Caja", factorToBase: 60, isDefaultEntry: true },
          { unitName: "Blíster", factorToBase: 10, isDefaultExit: true },
          { unitName: "Tableta", factorToBase: 1 },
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
        requiresColdChain: false,
        requiresPrescription: false,
        units: [
          { unitName: "Caja", factorToBase: 12, isDefaultEntry: true },
          { unitName: "Frasco", factorToBase: 1, isDefaultExit: true },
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
        createdAt: new Date().toISOString(),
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
        createdAt: new Date().toISOString(),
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
        createdAt: new Date().toISOString(),
      },
    ],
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
  return b.status === "EXPIRED" || isBatchExpired(b.expirationDate);
}
