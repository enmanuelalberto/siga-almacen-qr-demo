export type AssistantRole =
  | "ADMIN"
  | "WAREHOUSE_MANAGER"
  | "OPERATOR"
  | "REQUESTER"
  | "AUDITOR"
  | "VIEWER";

export interface RoleManualSection {
  role: AssistantRole;
  label: string;
  tagline: string;
  canDo: string[];
  cannotDo: string[];
  steps: { title: string; detail: string; href: string }[];
  quickQuestions: string[];
}

export interface AssistantReply {
  text: string;
  bullets?: string[];
  links?: { label: string; href: string }[];
  followUps?: string[];
}

const ALL_ROLES_ALLOWED_PREFIXES: Record<AssistantRole, string[]> = {
  ADMIN: [
    "/",
    "/scan",
    "/sales",
    "/billing",
    "/locations",
    "/products",
    "/requests",
    "/orders",
    "/counts",
    "/kardex",
    "/expired",
    "/reports",
    "/audit",
    "/users",
  ],
  WAREHOUSE_MANAGER: [
    "/",
    "/scan",
    "/sales",
    "/billing",
    "/locations",
    "/products",
    "/requests",
    "/orders",
    "/counts",
    "/kardex",
    "/expired",
    "/reports",
    "/audit",
    "/users",
  ],
  OPERATOR: [
    "/",
    "/scan",
    "/sales",
    "/billing",
    "/locations",
    "/products",
    "/requests",
    "/orders",
    "/counts",
    "/kardex",
    "/expired",
    "/reports",
  ],
  REQUESTER: ["/", "/locations", "/products", "/requests", "/kardex", "/reports"],
  AUDITOR: ["/", "/locations", "/products", "/counts", "/kardex", "/reports"],
  VIEWER: ["/", "/locations", "/products", "/kardex", "/reports"],
};

export const ROLE_MANUALS: Record<AssistantRole, RoleManualSection> = {
  ADMIN: {
    role: "ADMIN",
    label: "Administrador",
    tagline: "Control total del sistema, usuarios, ubicaciones, inventario y respaldos.",
    canDo: [
      "Crear, editar y activar/desactivar Almacenes, Estantes, Bandejas y Puestos.",
      "Crear y editar Productos, Lotes, Fechas de vencimiento y Stickers QR GS1.",
      "Ejecutar Salidas FEFO, Ingresos guiados, Reubicaciones, Órdenes y Traslados.",
      "Aprobar o rechazar Solicitudes de oficinas y emitir PECOSA PDF.",
      "Aprobar o rechazar ajustes de Conteo Físico y dar de baja lotes vencidos.",
      "Crear usuarios, cambiar roles, configurar días de alerta y descargar respaldo .db.",
    ],
    cannotDo: [
      "No puedes desactivar tu propia cuenta ni retirar lotes marcados como vencidos en salidas normales.",
    ],
    steps: [
      {
        title: "1. Configura tus Almacenes y QR",
        detail: "Crea Almacén, Piso, Estantes, Bandejas y Puestos. Selecciona cuáles imprimir en A4/Térmica o descarga su Foto QR en PNG.",
        href: "/locations",
      },
      {
        title: "2. Registra Productos y Lotes",
        detail: "En Productos usa la ventanita de Cámara para el código de barras. Campos como Principio activo, Laboratorio, SKU, Marca y Modelo son opcionales.",
        href: "/products",
      },
      {
        title: "3. Administra Usuarios y Alertas",
        detail: "Crea cuentas para tu equipo asignando roles y define los días de alerta urgente/próxima.",
        href: "/users",
      },
      {
        title: "4. Supervisa Auditoría y Respaldo",
        detail: "Revisa la bitácora de escaneos y descarga la copia de seguridad (.db) periódicamente.",
        href: "/audit",
      },
    ],
    quickQuestions: [
      "¿Cómo creo un almacén y selecciono qué QR imprimir?",
      "¿Cómo registro o edito un producto con cámara?",
      "¿Cómo doy de baja un producto vencido?",
      "¿Cómo descargo el respaldo de la base de datos?",
    ],
  },
  WAREHOUSE_MANAGER: {
    role: "WAREHOUSE_MANAGER",
    label: "Jefe de Almacén",
    tagline: "Supervisión operativa, aprobaciones, bajas, ubicaciones y auditoría.",
    canDo: [
      "Aprobar o rechazar Solicitudes de oficinas y Conteos Físicos con diferencias.",
      "Dar de baja productos vencidos en Vencidos y Bajas.",
      "Crear y editar Almacenes, Estantes, Bandejas, Puestos, Productos y Lotes.",
      "Registrar movimientos en Escáner, Órdenes/Traslados y exportar Reportes.",
      "Revisar Auditoría y gestionar usuarios operativos (sin modificar cuentas Administrador).",
    ],
    cannotDo: [
      "No puedes crear usuarios con rol Administrador ni editar o desactivar a un Administrador existente.",
    ],
    steps: [
      {
        title: "1. Aprueba Solicitudes pendientes",
        detail: "Revisa los pedidos de las oficinas en Solicitudes / PECOSA y apruébalos para que el almacenero los despache.",
        href: "/requests",
      },
      {
        title: "2. Revisa Conteos Físicos",
        detail: "Valida las diferencias contadas por el Inventariador y aprueba o rechaza el ajuste de stock.",
        href: "/counts",
      },
      {
        title: "3. Controla Vencimientos y Bajas",
        detail: "Supervisa alertas en Inicio y registra bajas formales de lotes caducados.",
        href: "/expired",
      },
    ],
    quickQuestions: [
      "¿Cómo apruebo una solicitud o conteo físico?",
      "¿Cómo edito un estante o agrego productos en un almacén?",
      "¿Por qué no puedo editar la cuenta del Administrador?",
    ],
  },
  OPERATOR: {
    role: "OPERATOR",
    label: "Almacenero",
    tagline: "Operación diaria de ingresos, salidas FEFO, escaneo QR y despachos PECOSA.",
    canDo: [
      "Escanear QR de Estante/Bandeja/Puesto o código de barras de producto para Ingresos, Salidas FEFO y Reubicaciones.",
      "Subir facturas digitales (PDF, Foto OCR o XML) y registrar vencimientos por caja.",
      "Registrar y editar Productos, Lotes y agregar stock directo desde Almacenes o Productos.",
      "Despachar solicitudes YA aprobadas generando el comprobante PECOSA PDF.",
      "Registrar Órdenes de compra/traslado y enviar Conteos Físicos.",
    ],
    cannotDo: [
      "No puedes crear o desactivar Almacenes/Estantes ni aprobar solicitudes, aprobar ajustes de conteo, dar de baja vencidos o ver Auditoría/Usuarios.",
    ],
    steps: [
      {
        title: "1. Ingreso guiado en celular",
        detail: "Abre Escáner → Ingreso Guiado: escanea Estante → Bandeja → Puesto → Producto (o sube factura) y guarda las cajas con su lote y vencimiento.",
        href: "/scan",
      },
      {
        title: "2. Salida rápida FEFO",
        detail: "Escanea el QR del Puesto/Estante o directo el código de barras del producto; el sistema sugiere el lote FEFO #1 (vence primero).",
        href: "/scan",
      },
      {
        title: "3. Despacha PECOSAs aprobadas",
        detail: "En Solicitudes / PECOSA pulsa Despachar FEFO + PECOSA en pedidos con estado APPROVED.",
        href: "/requests",
      },
    ],
    quickQuestions: [
      "¿Cómo hago un ingreso guiado con cámara paso a paso?",
      "¿Qué hago si la cámara del celular no abre o no lee barras?",
      "¿Cómo registro vencimientos por caja o subo una factura?",
      "¿Cómo despachar una solicitud con PECOSA PDF?",
    ],
  },
  REQUESTER: {
    role: "REQUESTER",
    label: "Solicitante",
    tagline: "Pedidos de suministros para tu oficina y seguimiento de despacho PECOSA.",
    canDo: [
      "Crear nuevas solicitudes de productos/medicamentos para tu oficina asignada.",
      "Ver el estado de tus solicitudes (PENDING, APPROVED, DISPATCHED, REJECTED).",
      "Descargar la constancia PECOSA PDF cuando el almacén despacha tu pedido.",
      "Consultar catálogo de productos, stock, ubicaciones, historial y reportes en solo lectura.",
    ],
    cannotDo: [
      "No ves solicitudes de otras oficinas ni puedes aprobar pedidos, registrar ingresos/salidas, editar catálogo o gestionar usuarios.",
    ],
    steps: [
      {
        title: "1. Consulta stock disponible",
        detail: "Revisa Productos y Lotes o Estantes para verificar existencias antes de pedir.",
        href: "/products",
      },
      {
        title: "2. Envía tu Solicitud",
        detail: "Entra a Solicitudes / PECOSA, elige el producto y cantidad y pulsa Enviar Solicitud.",
        href: "/requests",
      },
      {
        title: "3. Descarga tu PECOSA PDF",
        detail: "Cuando figure como DISPATCHED, pulsa Descargar PECOSA PDF como comprobante.",
        href: "/requests",
      },
    ],
    quickQuestions: [
      "¿Cómo envío una solicitud y descargo mi PECOSA?",
      "¿Por qué solo veo mi oficina asignada?",
      "¿Por qué no me aparece el botón Escáner o Nuevo Producto?",
    ],
  },
  AUDITOR: {
    role: "AUDITOR",
    label: "Inventariador",
    tagline: "Conteos físicos escaneando puestos con QR y verificación de existencias.",
    canDo: [
      "Escanear el QR de cada Puesto en Conteo Físico e ingresar las cantidades reales contadas.",
      "Enviar conteos a revisión (PENDING_APPROVAL) para que el Admin o Jefe autorice el ajuste.",
      "Consultar Productos, Lotes, Ubicaciones, Historial y exportar Reportes en solo lectura.",
    ],
    cannotDo: [
      "No puedes aprobar tus propios ajustes ni registrar ingresos, salidas, editar productos o ver Auditoría/Usuarios.",
    ],
    steps: [
      {
        title: "1. Abre Conteo Físico",
        detail: "Escanea el QR del puesto (ej. ALM01-ESTA-BANDA-PTO1) con tu cámara.",
        href: "/counts",
      },
      {
        title: "2. Digita el conteo real",
        detail: "Compara lo teórico con lo encontrado físicamente por cada lote y pulsa Enviar Conteo.",
        href: "/counts",
      },
      {
        title: "3. Espera aprobación",
        detail: "El Administrador o Jefe de Almacén aprobará o rechazará las diferencias.",
        href: "/counts",
      },
    ],
    quickQuestions: [
      "¿Cómo hago un conteo físico escaneando el QR?",
      "¿Cómo imprimo o descargo la foto QR de un puesto?",
      "¿Por qué no puedo aprobar mis propios conteos?",
    ],
  },
  VIEWER: {
    role: "VIEWER",
    label: "Consulta",
    tagline: "Visualización, consulta de ubicaciones/vencimientos y exportación de reportes.",
    canDo: [
      "Ver el Dashboard con alertas de stock mínimo y vencimientos.",
      "Buscar productos por nombre o escaneando su QR/código de barras y ver sus ubicaciones.",
      "Consultar Estantes/Bandejas/Puestos y descargar/imprimir QR.",
      "Revisar el Historial de movimientos y exportar Reportes Excel/PDF.",
    ],
    cannotDo: [
      "Modo estricto de solo lectura: no puedes crear, editar, mover stock, solicitar pedidos ni administrar usuarios.",
    ],
    steps: [
      {
        title: "1. Consulta stock y vencimientos",
        detail: "En Productos y Lotes puedes buscar o pulsar Escanear QR/Barras para ver lote, vencimiento y puesto exacto.",
        href: "/products",
      },
      {
        title: "2. Descarga reportes",
        detail: "En Reportes Excel/PDF exporta el inventario actualizado y el kardex/historial.",
        href: "/reports",
      },
    ],
    quickQuestions: [
      "¿Qué puedo hacer con el perfil Consulta?",
      "¿Cómo consulto la ubicación y vencimiento de un producto?",
      "¿Cómo exporto el inventario a Excel o PDF?",
    ],
  },
};

interface KnowledgeTopic {
  id: string;
  keywords: string[];
  answer: (ctx: { role: AssistantRole; isDemo?: boolean }) => Omit<AssistantReply, "followUps">;
  followUps: string[];
}

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bescani\w*/g, "escanear")
    .replace(/\balamc\w*/g, "almacen")
    .replace(/\bbandes\w*/g, "bandeja")
    .replace(/\bcodog\w*/g, "codigo")
    .replace(/\bproc\w*/g, "producto")
    .replace(/\bvencim\w*/g, "vencimiento")
    .replace(/\bfacha\b/g, "fecha")
    .replace(/\bpekoza\b/g, "pecosa")
    .replace(/\btermina\b/g, "termica")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TOPICS: KnowledgeTopic[] = [
  {
    id: "my_role",
    keywords: [
      "mi rol",
      "que puedo hacer",
      "permisos",
      "no me deja",
      "no sale boton",
      "acceso restringido",
      "perfil",
      "roles",
    ],
    answer: ({ role }) => {
      const m = ROLE_MANUALS[role];
      return {
        text: `Tu rol actual es **${m.label}** (${m.tagline}). Esto es lo que puedes y no puedes hacer:`,
        bullets: [
          ...m.canDo.map((x) => `✓ ${x}`),
          ...m.cannotDo.map((x) => `✗ ${x}`),
        ],
        links: m.steps.slice(0, 2).map((s) => ({ label: s.title, href: s.href })),
      };
    },
    followUps: [
      "¿Cómo cambio de rol o creo usuarios?",
      "¿Qué hace el Jefe de Almacén vs Almacenero?",
    ],
  },
  {
    id: "locations_manage",
    keywords: [
      "almacen",
      "estante",
      "bandeja",
      "puesto",
      "piso",
      "ubicacion",
      "editar almacen",
      "agregar estante",
      "agregar puesto",
      "agregar producto en almacen",
    ],
    answer: () => ({
      text: "En **Estantes, Bandejas y QR** puedes administrar la jerarquía completa Almacén (Piso) → Estante → Bandeja → Puesto:",
      bullets: [
        "Crear nuevo: pulsa «Nuevo Almacén / Estante» (solo Administrador o Jefe de Almacén).",
        "En almacenes ya creados: pulsa «Editar» en cualquier Almacén, Estante, Bandeja o Puesto para cambiar nombre/piso sin dañar su código QR.",
        "Agregar niveles hijos: usa «+ Estante», «Agregar Bandeja» o «Agregar Puesto(s)» dentro del elemento correspondiente.",
        "Agregar producto directo allí: pulsa «Agregar Producto» en el almacén o «+ Agregar producto aquí» en cualquier puesto para elegir/escanear producto, lote, vencimiento y cantidad.",
      ],
      links: [{ label: "Ir a Estantes, Bandejas y QR", href: "/locations" }],
    }),
    followUps: [
      "¿Cómo imprimo A4, Térmica o descargo Foto QR?",
      "¿Se borra mi QR si edito el nombre del estante?",
    ],
  },
  {
    id: "qr_print_photo",
    keywords: [
      "imprimir",
      "a4",
      "termica",
      "etiqueta",
      "foto qr",
      "descargar foto",
      "png",
      "elegir qr",
      "seleccionar qr",
      "sticker",
    ],
    answer: () => ({
      text: "Puedes seleccionar exactamente qué códigos QR quieres imprimir o descargar en foto PNG:",
      bullets: [
        "Marca las casillas [✓] junto a los Almacenes, Estantes, Bandejas o Puestos deseados, o pulsa «Elegir QR» arriba para filtrarlos rápido por tipo.",
        "Pulsa «Imprimir A4» (varios por hoja) o «Etiqueta Térmica» (50×28 mm) para imprimir solo los seleccionados.",
        "Pulsa «Descargar Foto» (arriba para varios o «Foto QR» en cada tarjeta) para guardar imágenes PNG listas con nombre y código.",
        "Para etiquetas de Lote con vencimiento: entra a Productos, expande el producto y pulsa «Sticker QR» en el lote.",
      ],
      links: [
        { label: "Ir a Ubicaciones y QR", href: "/locations" },
        { label: "Ir a Productos y Stickers", href: "/products" },
      ],
    }),
    followUps: [
      "¿Cómo escaneo un QR desde Foto/Imagen?",
      "¿Puedo reimprimir un sticker QR de lote?",
    ],
  },
  {
    id: "products_register",
    keywords: [
      "registrar producto",
      "nuevo producto",
      "editar producto",
      "autocompletado",
      "principio activo",
      "laboratorio",
      "sku",
      "marca",
      "modelo",
      "opcional",
      "duplicado",
    ],
    answer: () => ({
      text: "En **Productos y Lotes** puedes registrar o editar cualquier bien o medicamento de forma rápida:",
      bullets: [
        "Campos de precio y detalle: registra Precio de compra y Precio de venta en Soles (S/) por unidad base (el sistema calcula Caja/Blíster automáticamente). Campos como Principio activo, Laboratorio, SKU, Marca y Modelo son opcionales.",
        "Autocompletado inteligente: al hacer clic o escribir en Nombre, Principio activo, Laboratorio, SKU, Marca o Modelo aparecen sugerencias del catálogo para completar en un toque o cargar el producto existente para editar.",
        "Código de barras: pulsa «Escanear» para abrir la ventanita flotante con cámara o lee con lector láser USB + Enter.",
        "Si el producto ya existe al escanear: verás su stock, ubicaciones, lotes/vencimientos y botones «Editar Producto» o «+ Agregar lote / stock».",
      ],
      links: [{ label: "Ir a Productos y Lotes", href: "/products" }],
    }),
    followUps: [
      "¿Cómo edito la fecha de vencimiento de un lote?",
      "¿Cómo escaneo el código de barras de un producto?",
    ],
  },
  {
    id: "barcode_scan_product",
    keywords: [
      "codigo de barras",
      "barras",
      "ean",
      "ean 13",
      "upc",
      "gs1",
      "datamatrix",
      "code 128",
      "lector usb",
      "producto ya registrado",
      "no sale",
    ],
    answer: () => ({
      text: "El sistema lee códigos de barras (EAN-13, EAN-8, UPC-A/E, Code-128, Code-39, ITF), QR y DataMatrix farmacéuticos (GS1):",
      bullets: [
        "Desde Escáner QR / Barras: si escaneas el código de barras de un producto directamente (sin escanear estante antes), muestra en qué puestos está, sus lotes, fechas de vencimiento y selecciona FEFO #1.",
        "Desde Productos: el botón «Escanear» abre una ventanita flotante sin bajar la página y normaliza automáticamente códigos de 12 y 13 dígitos.",
        "Si el código es GS1 / DataMatrix o Sticker QR de Lote: rellena automáticamente Producto + N° de Lote + Fecha de Vencimiento.",
        "Lector láser USB en PC: haz clic en el campo Código de barras, dispara con la pistola USB y se procesa al instante.",
      ],
      links: [
        { label: "Abrir Escáner", href: "/scan" },
        { label: "Ir a Productos", href: "/products" },
      ],
    }),
    followUps: [
      "¿Qué hago si la cámara no abre o se ve borrosa?",
      "¿Cómo activo el flash/linterna de la cámara?",
    ],
  },
  {
    id: "camera_issues",
    keywords: [
      "camara",
      "no abre",
      "no escanea",
      "https",
      "bloquea",
      "permiso camara",
      "borroso",
      "linterna",
      "flash",
      "foto imagen",
      "celular",
    ],
    answer: ({ isDemo }) => ({
      text: "Soluciones rápidas si la cámara del celular no inicia o le cuesta enfocar códigos de barras:",
      bullets: [
        isDemo
          ? "La demo en GitHub Pages usa HTTPS, así que permite cámara en vivo al aceptar el permiso en Chrome/Safari."
          : "Requisito HTTPS en celular: los navegadores bloquean la cámara en vivo si abres por IP sin HTTPS (http://192.168...). En local funciona directo en localhost o usando HTTPS; en LAN HTTP usa el botón «Foto / Imagen» para tomar la foto con la cámara nativa.",
        "Enfoque de barras 1D: acerca la etiqueta al recuadro horizontal con buena luz y pulsa el botón «Flash» si tu teléfono lo soporta.",
        "Si una etiqueta impresa está muy pequeña o con reflejo, el botón «Foto / Imagen» suele decodificarla con máxima nitidez.",
      ],
    }),
    followUps: [
      "¿Cómo funciona Salida Rápida FEFO?",
      "¿Qué formatos de código soporta?",
    ],
  },
  {
    id: "sales_pos",
    keywords: [
      "venta",
      "ventas",
      "vender",
      "pos",
      "caja",
      "cobrar",
      "ticket",
      "vuelto",
      "yape",
      "anular",
      "cliente",
    ],
    answer: () => ({
      text: "Cómo usar **Ventas (POS) con Escaneo Rápido**:",
      bullets: [
        "Directo desde Escáner Rápido (/scan → Vender (POS)) o desde Ventas (POS) (/sales): escanea códigos de barras (cámara o lector USB), QR de lote o QR de Estante/Puesto para agregar al carrito.",
        "Cliente registrado obligatorio: antes de cobrar debes seleccionar un cliente registrado (buscando por nombre o DNI/RUC) o usar «+ Registrar Nuevo» para guardarlo al instante.",
        "Cobro y vuelto: elige método de pago (Efectivo con vuelto, Yape/Plin, Tarjeta o Transferencia), descuento opcional, descarga Ticket PDF y anula con devolución de stock si eres Admin/Jefe.",
      ],
      links: [
        { label: "Abrir Ventas (POS)", href: "/sales" },
        { label: "Abrir Escáner Rápido", href: "/scan?flow=sale" },
      ],
    }),
    followUps: [
      "¿Cómo funciona Salida Rápida FEFO?",
      "¿Cómo exporto el reporte de ventas y ganancias?",
    ],
  },
  {
    id: "scanner_flows",
    keywords: [
      "escaner",
      "salida rapida",
      "ingreso guiado",
      "reubicar",
      "reubicacion",
      "fefo",
      "sacar producto",
      "guardar producto",
      "paso a paso",
    ],
    answer: () => ({
      text: "El módulo **Escáner QR / Barras** tiene 3 modos principales (disponibles para Administrador, Jefe de Almacén y Almacenero):",
      bullets: [
        "1. Salida Rápida (FEFO): escanea el Estante, el Puesto o directo el código de barras del producto → el sistema sugiere el lote FEFO #1 (que vence primero) → elige cantidad y confirma.",
        "2. Ingreso Guiado: modo secuencial 1. Estante → 2. Bandeja (valida que pertenezca al estante) → 3. Puesto → 4. Producto (o QR directo del Puesto) → Lote, Vencimiento por caja y Guardar.",
        "3. Reubicar: escanea origen, selecciona lote/cantidad y elige el puesto de destino sin alterar el stock total del almacén.",
      ],
      links: [{ label: "Abrir Escáner Móvil", href: "/scan" }],
    }),
    followUps: [
      "¿Cómo subo una factura en PDF, foto o XML?",
      "¿Qué pasa si intento sacar un lote vencido?",
    ],
  },
  {
    id: "invoices_batches",
    keywords: [
      "factura",
      "pdf",
      "xml",
      "ocr",
      "vencimiento por caja",
      "editar lote",
      "lote",
      "caja",
      "blister",
    ],
    answer: () => ({
      text: "Manejo de Facturas digitales, Cajas múltiples y edición de Lotes:",
      bullets: [
        "En Ingreso Guiado (/scan), puedes subir la factura en PDF, Foto (OCR) o XML para extraer N° de factura, lotes y fechas.",
        "Si un producto viene en varias cajas con distinta caducidad, pulsa «+ Agregar otra caja / vencimiento» antes de confirmar.",
        "Si te equivocaste en un lote o fecha ya guardados: entra a Productos, abre el producto y pulsa «Editar lote» (todo cambio queda en Auditoría).",
      ],
      links: [
        { label: "Ir a Productos y Lotes", href: "/products" },
        { label: "Abrir Escáner Ingreso", href: "/scan?flow=entry" },
      ],
    }),
    followUps: [
      "¿Cómo imprimo un sticker QR para cajas EAN-13?",
      "¿Cómo funcionan las equivalencias Caja/Blíster?",
    ],
  },
  {
    id: "expired_writeoff",
    keywords: [
      "vencido",
      "caducado",
      "expirado",
      "bloqueado",
      "baja",
      "dar de baja",
      "alerta",
      "semaforo",
    ],
    answer: () => ({
      text: "Control de Vencimientos FEFO y Bajas:",
      bullets: [
        "Bloqueo automático: el sistema impide retirar o despachar cualquier lote cuya fecha de vencimiento ya pasó (aparece marcado VENCIDO · BLOQUEADO).",
        "Semáforo de alertas: Rojo = vencido, Ámbar = urgente (según días configurados, defecto 30d), Verde = vigente.",
        "Dar de baja: solo Administrador o Jefe de Almacén pueden registrar la baja formal con motivo en Vencidos y Bajas.",
      ],
      links: [{ label: "Ir a Vencidos y Bajas", href: "/expired" }],
    }),
    followUps: [
      "¿Dónde configuro los días de alerta de vencimiento?",
      "¿Qué pasa si vence un producto mientras hay stock?",
    ],
  },
  {
    id: "requests_pecosa",
    keywords: [
      "solicitud",
      "solicitudes",
      "pedido",
      "oficina",
      "aprobar",
      "rechazar",
      "despachar",
      "pecosa",
    ],
    answer: () => ({
      text: "Flujo institucional de **Solicitudes / PECOSA PDF**:",
      bullets: [
        "1. Solicitud: el Solicitante (u operador/jefe) registra el pedido. Si eres Solicitante con oficina asignada, solo ves los pedidos de tu oficina.",
        "2. Aprobación: solo Administrador o Jefe de Almacén pueden Aprobar o Rechazar.",
        "3. Despacho FEFO: Administrador, Jefe o Almacenero pulsan «Despachar FEFO + PECOSA»; el sistema descuenta automáticamente del lote vigente más próximo a vencer y habilita la descarga del PDF PECOSA.",
      ],
      links: [{ label: "Ir a Solicitudes / PECOSA", href: "/requests" }],
    }),
    followUps: [
      "¿Por qué no puedo aprobar una solicitud?",
      "¿Cómo asigno una oficina a un Solicitante?",
    ],
  },
  {
    id: "counts_inventory",
    keywords: [
      "conteo",
      "inventario fisico",
      "diferencia",
      "sobrante",
      "faltante",
      "ajuste",
      "inventariador",
    ],
    answer: () => ({
      text: "Cómo realizar un **Conteo / Inventario Físico**:",
      bullets: [
        "En Conteo Físico (/counts), el Inventariador (o personal de almacén) escanea el QR de un puesto.",
        "El sistema muestra los lotes teóricos en ese puesto y registras las cantidades reales contadas.",
        "Al enviar, queda como PENDING_APPROVAL: únicamente un Administrador o Jefe de Almacén puede aprobar el ajuste (generando movimientos COUNT_ADJUSTMENT) o rechazarlo.",
      ],
      links: [{ label: "Ir a Conteo Físico", href: "/counts" }],
    }),
    followUps: [
      "¿Por qué el Inventariador no ve el menú Escáner?",
      "¿Quién aprueba las diferencias de inventario?",
    ],
  },
  {
    id: "orders_kardex_reports",
    keywords: [
      "orden",
      "compra",
      "traslado",
      "proveedor",
      "cliente",
      "kardex",
      "historial",
      "reporte",
      "excel",
      "exportar",
    ],
    answer: () => ({
      text: "Órdenes, Historial y Reportes Excel/PDF:",
      bullets: [
        "Órdenes y Traslados (/orders): registra recepciones con documento/proveedor, despachos a clientes o traslados entre almacenes sin alterar el stock global.",
        "Historial (/kardex): bitácora inmutable de entradas, salidas, reubicaciones, bajas y ajustes por conteo.",
        "Reportes Excel/PDF (/reports): descarga inventario detallado por lote/ubicación y kardex completo en .xlsx o .pdf.",
      ],
      links: [
        { label: "Ir a Reportes Excel/PDF", href: "/reports" },
        { label: "Ir a Historial", href: "/kardex" },
        { label: "Ir a Órdenes y Traslados", href: "/orders" },
      ],
    }),
    followUps: [
      "¿Se pueden borrar movimientos del Historial?",
      "¿Quién puede crear órdenes y traslados?",
    ],
  },
  {
    id: "users_audit_backup",
    keywords: [
      "usuario",
      "clave",
      "contrasena",
      "crear usuario",
      "cambiar rol",
      "auditoria",
      "respaldo",
      "backup",
      "base de datos",
      "chunkloaderror",
      "demo",
    ],
    answer: ({ isDemo }) => ({
      text: isDemo
        ? "En la **Demo en línea** puedes probar los 6 roles al instante usando el selector inferior de la barra lateral, y reiniciar los datos cuando quieras con «Restaurar datos demo» (se guardan temporalmente en tu navegador)."
        : "Gestión de Usuarios, Auditoría y Respaldo en el sistema completo:",
      bullets: isDemo
        ? [
            "Cambia entre Administrador, Jefe, Almacenero, Solicitante, Inventariador y Consulta en el menú lateral.",
            "Para usuarios reales, base de datos persistente, conteo físico y respaldo .db usa la versión instalada local/servidor.",
          ]
        : [
            "Usuarios y Roles (/users): crea cuentas, cambia roles, asigna oficina a Solicitantes y configura los días de alerta urgente/próxima.",
            "Auditoría y Respaldo (/audit): revisa acciones críticas, logs de escaneo QR y descarga la base de datos (.db).",
            "Si ves un error de carga tras actualizar el sistema (ChunkLoadError), pulsa «Recargar página» o Ctrl+F5.",
          ],
      links: isDemo
        ? [{ label: "Volver al Dashboard Demo", href: "/" }]
        : [
            { label: "Ir a Usuarios y Roles", href: "/users" },
            { label: "Ir a Auditoría y Respaldo", href: "/audit" },
          ],
    }),
    followUps: [
      "¿Cuáles son los permisos de cada uno de los 6 roles?",
      "¿Cómo cambio mi contraseña o el rol de un usuario?",
    ],
  },
];

export function answerManualQuestion(
  question: string,
  role: AssistantRole,
  options?: { isDemo?: boolean }
): AssistantReply {
  const norm = normalizeQuery(question);
  const allowedPrefixes = ALL_ROLES_ALLOWED_PREFIXES[role];
  const filterLinks = (links?: { label: string; href: string }[]) =>
    (links ?? []).filter((l) => {
      if (l.href === "/") return true;
      const base = l.href.split("?")[0];
      return allowedPrefixes.includes(base);
    });

  if (!norm) {
    return {
      text: `Hola, estoy listo para ayudarte con tu rol de **${ROLE_MANUALS[role].label}**. Escribe tu duda o elige una pregunta rápida.`,
      followUps: ROLE_MANUALS[role].quickQuestions,
    };
  }

  // Check if user asks explicitly about another specific role's manual
  const specificRoleMap: { role: AssistantRole; terms: string[] }[] = [
    { role: "ADMIN", terms: ["administrador", "admin"] },
    { role: "WAREHOUSE_MANAGER", terms: ["jefe de almacen", "jefe"] },
    { role: "OPERATOR", terms: ["almacenero", "operador"] },
    { role: "REQUESTER", terms: ["solicitante", "oficina"] },
    { role: "AUDITOR", terms: ["inventariador", "auditor", "conteo"] },
    { role: "VIEWER", terms: ["consulta", "solo lectura", "viewer"] },
  ];

  const mentionsManualOrRole =
    /\b(rol|roles|manual|guia|hace|funciones|permiso)\b/.test(norm);
  if (mentionsManualOrRole) {
    const matchedRole = specificRoleMap.find((r) =>
      r.terms.some((t) => norm.includes(t))
    );
    if (matchedRole) {
      const m = ROLE_MANUALS[matchedRole.role];
      return {
        text: `Manual del rol **${m.label}** — ${m.tagline}`,
        bullets: [
          ...m.canDo.map((x) => `✓ ${x}`),
          ...m.cannotDo.map((x) => `✗ ${x}`),
        ],
        links: filterLinks(m.steps.slice(0, 2).map((s) => ({ label: s.title, href: s.href }))),
        followUps: m.quickQuestions,
      };
    }
  }

  let bestTopic: KnowledgeTopic | null = null;
  let bestScore = 0;

  for (const topic of TOPICS) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (norm.includes(kw)) {
        score += kw.includes(" ") ? 4 : 2;
      } else {
        const kwParts = kw.split(" ");
        for (const p of kwParts) {
          if (p.length >= 4 && norm.includes(p)) score += 1;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 2) {
    const res = bestTopic.answer({ role, isDemo: options?.isDemo });
    return {
      text: res.text,
      bullets: res.bullets,
      links: filterLinks(res.links),
      followUps: bestTopic.followUps,
    };
  }

  const currentManual = ROLE_MANUALS[role];
  return {
    text: `No estoy seguro de qué módulo específico preguntas, pero como **${currentManual.label}** puedo guiarte en cualquiera de estos temas:`,
    bullets: [
      "• Ubicaciones y QR: crear, editar y descargar/imprimir QR seleccionados.",
      "• Productos y Lotes: ventanita de cámara para código de barras, campos opcionales y vencimientos.",
      "• Escáner Móvil: Salida FEFO, Ingreso guiado Estante → Bandeja → Puesto y Facturas.",
      "• Solicitudes/PECOSA, Conteo Físico, Vencidos y Reportes Excel/PDF.",
    ],
    links: filterLinks(currentManual.steps.slice(0, 2).map((s) => ({ label: s.title, href: s.href }))),
    followUps: currentManual.quickQuestions,
  };
}
