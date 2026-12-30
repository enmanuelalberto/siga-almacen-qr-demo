import { getTributoByAfectacion } from "./sunat-catalogs";
import type { SunatComputedItem } from "./sunat-tax";

function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeCdata(value: string | null | undefined): string {
  return String(value ?? "").replace(/\]\]>/g, "]]]]><![CDATA[>");
}

function formatDateLima(date: Date): { ymd: string; hms: string } {
  // America/Lima UTC-05:00 fijo
  const limaMs = date.getTime() - 5 * 60 * 60 * 1000;
  const d = new Date(limaMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return {
    ymd: `${yyyy}-${mm}-${dd}`,
    hms: `${hh}:${mi}:${ss}`,
  };
}

export interface UblPreviewInput {
  docType: "01" | "03" | "07";
  series: string;
  correlative: number;
  issueDate: Date;
  currency: string;
  operationType: string;
  paymentTermsType: "Contado" | "Credito";
  pendingAmount: number;
  installments?: { label: string; amount: number; dueDate: Date; currency: string }[];
  legend1000: string;
  company: {
    ruc: string;
    razonSocial: string;
    nombreComercial?: string | null;
    ubigeo: string;
    departamento: string;
    provincia: string;
    distrito: string;
    urbanizacion?: string | null;
    direccion: string;
    codLocal: string;
  };
  customer: {
    docType: string;
    docNumber: string;
    name: string;
    address?: string | null;
  };
  relatedDoc?: {
    docType: string;
    fullNumber: string;
    reasonCode: string;
    reasonDescription: string;
  } | null;
  opGravadas: number;
  opExoneradas: number;
  opInafectas: number;
  igvAmount: number;
  totalTaxes: number;
  valorVenta: number;
  subTotal: number;
  totalAmount: number;
  items: SunatComputedItem[];
}

/**
 * Construye el borrador XML UBL 2.1 siguiendo la estructura exacta de thegreenter/xml
 * (con <ext:ExtensionContent/> listo para firma XMLDSig en Etapa 2 con Greenter).
 */
export function buildUblDraftXml(doc: UblPreviewInput): string {
  const { ymd, hms } = formatDateLima(doc.issueDate);
  const correlativeStr = String(doc.correlative).padStart(8, "0");
  const fullNumber = `${doc.series}-${correlativeStr}`;
  const isCreditNote = doc.docType === "07";
  const rootTag = isCreditNote ? "CreditNote" : "Invoice";
  const rootNs = isCreditNote
    ? "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"
    : "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";
  const lineTag = isCreditNote ? "CreditNoteLine" : "InvoiceLine";
  const qtyTag = isCreditNote ? "CreditedQuantity" : "InvoicedQuantity";

  const paymentTermsXml: string[] = [];
  if (doc.docType === "01" || (doc.docType === "07" && doc.relatedDoc?.docType === "01" && doc.paymentTermsType === "Credito")) {
    if (doc.paymentTermsType === "Credito") {
      paymentTermsXml.push(
        `  <cac:PaymentTerms>\n    <cbc:ID>FormaPago</cbc:ID>\n    <cbc:PaymentMeansID>Credito</cbc:PaymentMeansID>\n    <cbc:Amount currencyID="${escapeXml(doc.currency)}">${doc.pendingAmount.toFixed(2)}</cbc:Amount>\n  </cac:PaymentTerms>`
      );
      for (const q of doc.installments ?? []) {
        const due = formatDateLima(q.dueDate).ymd;
        paymentTermsXml.push(
          `  <cac:PaymentTerms>\n    <cbc:ID>FormaPago</cbc:ID>\n    <cbc:PaymentMeansID>${escapeXml(q.label)}</cbc:PaymentMeansID>\n    <cbc:Amount currencyID="${escapeXml(q.currency || doc.currency)}">${q.amount.toFixed(2)}</cbc:Amount>\n    <cbc:PaymentDueDate>${due}</cbc:PaymentDueDate>\n  </cac:PaymentTerms>`
        );
      }
    } else {
      paymentTermsXml.push(
        `  <cac:PaymentTerms>\n    <cbc:ID>FormaPago</cbc:ID>\n    <cbc:PaymentMeansID>Contado</cbc:PaymentMeansID>\n  </cac:PaymentTerms>`
      );
    }
  }

  const taxSubtotalsXml: string[] = [];
  if (doc.opGravadas > 0 || (doc.opExoneradas === 0 && doc.opInafectas === 0)) {
    taxSubtotalsXml.push(`    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${escapeXml(doc.currency)}">${doc.opGravadas.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${escapeXml(doc.currency)}">${doc.igvAmount.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:ID>1000</cbc:ID>
          <cbc:Name>IGV</cbc:Name>
          <cbc:TaxTypeCode>VAT</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`);
  }
  if (doc.opExoneradas > 0) {
    taxSubtotalsXml.push(`    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${escapeXml(doc.currency)}">${doc.opExoneradas.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${escapeXml(doc.currency)}">0.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:ID>9997</cbc:ID>
          <cbc:Name>EXO</cbc:Name>
          <cbc:TaxTypeCode>VAT</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`);
  }
  if (doc.opInafectas > 0) {
    taxSubtotalsXml.push(`    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${escapeXml(doc.currency)}">${doc.opInafectas.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${escapeXml(doc.currency)}">0.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:ID>9998</cbc:ID>
          <cbc:Name>INA</cbc:Name>
          <cbc:TaxTypeCode>FRE</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`);
  }

  const linesXml = doc.items
    .map((it) => {
      const trib = getTributoByAfectacion(it.igvType);
      return `  <cac:${lineTag}>
    <cbc:ID>${it.lineNumber}</cbc:ID>
    <cbc:${qtyTag} unitCode="${escapeXml(it.unitCode)}">${it.quantity}</cbc:${qtyTag}>
    <cbc:LineExtensionAmount currencyID="${escapeXml(doc.currency)}">${it.valorVenta.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:PricingReference>
      <cac:AlternativeConditionPrice>
        <cbc:PriceAmount currencyID="${escapeXml(doc.currency)}">${it.precioUnitario}</cbc:PriceAmount>
        <cbc:PriceTypeCode>01</cbc:PriceTypeCode>
      </cac:AlternativeConditionPrice>
    </cac:PricingReference>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="${escapeXml(doc.currency)}">${it.totalTaxes.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="${escapeXml(doc.currency)}">${it.baseIgv.toFixed(2)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="${escapeXml(doc.currency)}">${it.igvAmount.toFixed(2)}</cbc:TaxAmount>
        <cac:TaxCategory>
          <cbc:Percent>${it.igvPercent}</cbc:Percent>
          <cbc:TaxExemptionReasonCode>${escapeXml(it.igvType)}</cbc:TaxExemptionReasonCode>
          <cac:TaxScheme>
            <cbc:ID>${trib.id}</cbc:ID>
            <cbc:Name>${trib.name}</cbc:Name>
            <cbc:TaxTypeCode>${trib.code}</cbc:TaxTypeCode>
          </cac:TaxScheme>
        </cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:Item>
      <cbc:Description><![CDATA[${escapeCdata(it.description)}]]></cbc:Description>
      <cac:SellersItemIdentification>
        <cbc:ID>${escapeXml(it.sku)}</cbc:ID>
      </cac:SellersItemIdentification>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${escapeXml(doc.currency)}">${it.valorUnitario}</cbc:PriceAmount>
    </cac:Price>
  </cac:${lineTag}>`;
    })
    .join("\n");

  const typeSectionXml = isCreditNote
    ? `  <cac:DiscrepancyResponse>
    <cbc:ReferenceID>${escapeXml(doc.relatedDoc?.fullNumber ?? "")}</cbc:ReferenceID>
    <cbc:ResponseCode>${escapeXml(doc.relatedDoc?.reasonCode ?? "01")}</cbc:ResponseCode>
    <cbc:Description><![CDATA[${escapeCdata(doc.relatedDoc?.reasonDescription ?? "Anulacion de la operacion")}]]></cbc:Description>
  </cac:DiscrepancyResponse>
  <cac:BillingReference>
    <cac:InvoiceDocumentReference>
      <cbc:ID>${escapeXml(doc.relatedDoc?.fullNumber ?? "")}</cbc:ID>
      <cbc:DocumentTypeCode>${escapeXml(doc.relatedDoc?.docType ?? "01")}</cbc:DocumentTypeCode>
    </cac:InvoiceDocumentReference>
  </cac:BillingReference>`
    : `  <cbc:InvoiceTypeCode listID="${escapeXml(doc.operationType)}">${escapeXml(doc.docType)}</cbc:InvoiceTypeCode>`;

  return `<?xml version="1.0" encoding="utf-8"?>
<${rootTag} xmlns="${rootNs}" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  <ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent/>
    </ext:UBLExtension>
  </ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>2.0</cbc:CustomizationID>
  <cbc:ID>${escapeXml(fullNumber)}</cbc:ID>
  <cbc:IssueDate>${ymd}</cbc:IssueDate>
  <cbc:IssueTime>${hms}</cbc:IssueTime>
${typeSectionXml}
  <cbc:Note languageLocaleID="1000"><![CDATA[${escapeCdata(doc.legend1000)}]]></cbc:Note>
  <cbc:DocumentCurrencyCode>${escapeXml(doc.currency)}</cbc:DocumentCurrencyCode>
  <cac:Signature>
    <cbc:ID>SIGN${escapeXml(doc.company.ruc)}</cbc:ID>
    <cac:SignatoryParty>
      <cac:PartyIdentification>
        <cbc:ID>${escapeXml(doc.company.ruc)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name><![CDATA[${escapeCdata(doc.company.razonSocial)}]]></cbc:Name>
      </cac:PartyName>
    </cac:SignatoryParty>
    <cac:DigitalSignatureAttachment>
      <cac:ExternalReference>
        <cbc:URI>#GreenterSign</cbc:URI>
      </cac:ExternalReference>
    </cac:DigitalSignatureAttachment>
  </cac:Signature>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="6">${escapeXml(doc.company.ruc)}</cbc:ID>
      </cac:PartyIdentification>
      ${doc.company.nombreComercial ? `<cac:PartyName>\n        <cbc:Name><![CDATA[${escapeCdata(doc.company.nombreComercial)}]]></cbc:Name>\n      </cac:PartyName>` : ""}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName><![CDATA[${escapeCdata(doc.company.razonSocial)}]]></cbc:RegistrationName>
        <cac:RegistrationAddress>
          <cbc:ID>${escapeXml(doc.company.ubigeo)}</cbc:ID>
          <cbc:AddressTypeCode>${escapeXml(doc.company.codLocal)}</cbc:AddressTypeCode>
          ${doc.company.urbanizacion ? `<cbc:CitySubdivisionName>${escapeXml(doc.company.urbanizacion)}</cbc:CitySubdivisionName>\n          ` : ""}<cbc:CityName>${escapeXml(doc.company.provincia)}</cbc:CityName>
          <cbc:CountrySubentity>${escapeXml(doc.company.departamento)}</cbc:CountrySubentity>
          <cbc:District>${escapeXml(doc.company.distrito)}</cbc:District>
          <cac:AddressLine>
            <cbc:Line><![CDATA[${escapeCdata(doc.company.direccion)}]]></cbc:Line>
          </cac:AddressLine>
          <cac:Country>
            <cbc:IdentificationCode>PE</cbc:IdentificationCode>
          </cac:Country>
        </cac:RegistrationAddress>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="${escapeXml(doc.customer.docType)}">${escapeXml(doc.customer.docNumber)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName><![CDATA[${escapeCdata(doc.customer.name)}]]></cbc:RegistrationName>
        ${doc.customer.address ? `<cac:RegistrationAddress>\n          <cac:AddressLine>\n            <cbc:Line><![CDATA[${escapeCdata(doc.customer.address)}]]></cbc:Line>\n          </cac:AddressLine>\n        </cac:RegistrationAddress>` : ""}
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
${paymentTermsXml.join("\n")}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${escapeXml(doc.currency)}">${doc.totalTaxes.toFixed(2)}</cbc:TaxAmount>
${taxSubtotalsXml.join("\n")}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${escapeXml(doc.currency)}">${doc.valorVenta.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxInclusiveAmount currencyID="${escapeXml(doc.currency)}">${doc.subTotal.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${escapeXml(doc.currency)}">${doc.totalAmount.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</${rootTag}>`;
}

/**
 * Formato oficial QR SUNAT (10 campos separados por '|').
 */
export function buildSunatQrString(params: {
  companyRuc: string;
  docType: string;
  series: string;
  correlative: number;
  igvAmount: number;
  totalAmount: number;
  issueDate: Date;
  customerDocType: string;
  customerDocNumber: string;
  digestValue: string;
}): string {
  const { ymd } = formatDateLima(params.issueDate);
  const correlativeStr = String(params.correlative).padStart(8, "0");
  const custType = params.customerDocType === "-" ? "-" : params.customerDocType;
  const custNum = params.customerDocType === "-" ? "-" : params.customerDocNumber;
  return [
    params.companyRuc,
    params.docType,
    params.series,
    correlativeStr,
    params.igvAmount.toFixed(2),
    params.totalAmount.toFixed(2),
    ymd,
    custType,
    custNum,
    params.digestValue,
  ].join("|");
}
