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
        href: "/locations/",
      },
      {
        title: "2. Registra Productos y Lotes",
        detail: "En Productos usa la ventanita de Cámara para el código de barras. Campos como Principio activo, Laboratorio, SKU, Marca y Modelo son opcionales.",
        href: "/products/",
      },
      {
        title: "3. Controla Pedidos y Vencimientos",
        detail: "Aprueba solicitudes PECOSA y da de baja lotes vencidos bloqueados.",
        href: "/requests/",
      },
    ],
    quickQuestions: [
      "¿Cómo creo o edito un almacén y selecciono qué QR imprimir?",
      "¿Cómo registro o edito un producto con cámara?",
      "¿Cómo doy de baja un producto vencido?",
      "¿Cómo funciona el Modo Demo vs Sistema completo?",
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
      "Registrar movimientos en Escáner y exportar Reportes Excel/PDF.",
    ],
    cannotDo: [
      "No puedes crear usuarios con rol Administrador ni editar o desactivar a un Administrador existente.",
    ],
    steps: [
      {
        title: "1. Aprueba Solicitudes pendientes",
        detail: "Revisa los pedidos de las oficinas en Solicitudes / PECOSA y apruébalos para que el almacenero los despache.",
        href: "/requests/",
      },
      {
        title: "2. Controla Vencimientos y Bajas",
        detail: "Supervisa alertas en Inicio y registra bajas formales de lotes caducados.",
        href: "/expired/",
      },
    ],
    quickQuestions: [
      "¿Cómo apruebo una solicitud?",
      "¿Cómo edito un estante o agrego productos en un almacén?",
      "¿Cómo doy de baja un lote vencido?",
    ],
  },
  OPERATOR: {
    role: "OPERATOR",
    label: "Almacenero",
    tagline: "Operación diaria de ingresos, salidas FEFO, escaneo QR y despachos PECOSA.",
    canDo: [
      "Escanear QR de Estante/Bandeja/Puesto o código de barras de producto para Ingresos, Salidas FEFO y Reubicaciones.",
      "Registrar y editar Productos, Lotes y agregar stock directo desde Almacenes o Productos.",
      "Despachar solicitudes YA aprobadas generando el comprobante PECOSA PDF.",
    ],
    cannotDo: [
      "No puedes crear o editar Almacenes/Estantes ni aprobar solicitudes o dar de baja productos vencidos.",
    ],
    steps: [
      {
        title: "1. Ingreso guiado en celular",
        detail: "Abre Escáner → Ingreso Guiado: escanea Estante → Bandeja → Puesto → Producto y guarda las cajas con su lote y vencimiento.",
        href: "/scan/",
      },
      {
        title: "2. Salida rápida FEFO",
        detail: "Escanea el QR del Puesto/Estante o directo el código de barras del producto; el sistema sugiere el lote FEFO #1 (vence primero).",
        href: "/scan/",
      },
      {
        title: "3. Despacha PECOSAs aprobadas",
        detail: "En Solicitudes / PECOSA pulsa Despachar FEFO + PECOSA en pedidos aprobados.",
        href: "/requests/",
      },
    ],
    quickQuestions: [
      "¿Cómo hago un ingreso guiado con cámara paso a paso?",
      "¿Qué hago si la cámara no lee un código de barras?",
      "¿Cómo despachar una solicitud con PECOSA PDF?",
    ],
  },
  REQUESTER: {
    role: "REQUESTER",
    label: "Solicitante",
    tagline: "Pedidos de suministros para tu oficina y seguimiento de despacho PECOSA.",
    canDo: [
      "Crear nuevas solicitudes de productos/medicamentos para tu oficina.",
      "Ver el estado de las solicitudes y descargar la constancia PECOSA PDF cuando es despachada.",
      "Consultar catálogo de productos, stock, ubicaciones, historial y reportes en solo lectura.",
    ],
    cannotDo: [
      "No puedes aprobar pedidos, registrar ingresos/salidas ni crear o editar productos/almacenes.",
    ],
    steps: [
      {
        title: "1. Consulta stock disponible",
        detail: "Revisa Productos y Lotes o Estantes para verificar existencias antes de pedir.",
        href: "/products/",
      },
      {
        title: "2. Envía tu Solicitud",
        detail: "Entra a Solicitudes / PECOSA, elige oficina, producto y cantidad y pulsa Solicitar.",
        href: "/requests/",
      },
    ],
    quickQuestions: [
      "¿Cómo envío una solicitud y descargo mi PECOSA?",
      "¿Por qué no me aparece el botón Escáner o Nuevo Producto?",
    ],
  },
  AUDITOR: {
    role: "AUDITOR",
    label: "Inventariador",
    tagline: "Verificación de existencias físicas y consulta por ubicaciones y lotes.",
    canDo: [
      "Consultar Productos, Lotes, Ubicaciones, Historial y exportar Reportes en solo lectura.",
      "Imprimir o descargar Foto QR de puestos para señalización durante inventarios.",
    ],
    cannotDo: [
      "No puedes registrar ingresos, salidas, editar productos ni crear almacenes.",
    ],
    steps: [
      {
        title: "1. Revisa stock por puesto",
        detail: "En Estantes, Bandejas y QR filtra entre Ocupados o Disponibles y verifica lotes y vencimientos.",
        href: "/locations/",
      },
      {
        title: "2. Exporta inventario",
        detail: "En Reportes Excel/PDF descarga el inventario detallado por lote y puesto.",
        href: "/reports/",
      },
    ],
    quickQuestions: [
      "¿Qué puedo hacer con el perfil Inventariador?",
      "¿Cómo imprimo o descargo la foto QR de un puesto?",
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
      "Modo estricto de solo lectura: no puedes crear, editar, mover stock ni solicitar pedidos.",
    ],
    steps: [
      {
        title: "1. Consulta stock y vencimientos",
        detail: "En Productos y Lotes puedes buscar o pulsar Escanear QR/Barras para ver lote, vencimiento y puesto exacto.",
        href: "/products/",
      },
      {
        title: "2. Descarga reportes",
        detail: "En Reportes Excel/PDF exporta el inventario actualizado y el kardex/historial.",
        href: "/reports/",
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
      "¿Qué hace el Jefe de Almacén vs Almacenero?",
      "¿Cómo funciona el Modo Demo?",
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
        "Crear nuevo: pulsa «Nuevo Almacén» (solo Administrador o Jefe de Almacén).",
        "En almacenes ya creados: pulsa «Editar» en cualquier Almacén, Estante, Bandeja o Puesto para cambiar nombre/piso sin dañar su código QR.",
        "Agregar niveles hijos: usa «+ Estante», «Agregar Bandeja» o «+ Puesto» dentro del elemento correspondiente.",
        "Agregar producto directo allí: pulsa «Agregar Producto» en el almacén o «+ Agregar producto aquí» en cualquier puesto para elegir/escanear producto, lote, vencimiento y cantidad.",
      ],
      links: [{ label: "Ir a Estantes, Bandejas y QR", href: "/locations/" }],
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
        "Pulsa «Imprimir A4» o «Etiqueta Térmica» para imprimir solo los seleccionados.",
        "Pulsa «Descargar Foto» (arriba para varios o «Foto QR» en cada tarjeta) para guardar imágenes PNG listas con nombre y código.",
      ],
      links: [{ label: "Ir a Ubicaciones y QR", href: "/locations/" }],
    }),
    followUps: [
      "¿Cómo escaneo un QR desde Foto/Imagen?",
      "¿Cómo registro o edito un producto?",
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
      text: "En **Productos y Lotes** puedes registrar o editar cualquier bien o medicamento:",
      bullets: [
        "Campos opcionales: Principio activo, Laboratorio, SKU interno (se autogenera si queda vacío), Marca, Modelo y Descripción.",
        "Autocompletado inteligente: al escribir o hacer clic en Nombre, Principio activo, Laboratorio, SKU, Marca o Modelo aparecen sugerencias del catálogo.",
        "Código de barras: pulsa «Escanear» para abrir la ventanita flotante con cámara o lee con lector USB + Enter.",
        "Si el producto ya existe al escanear: muestra su stock, ubicaciones, lotes/vencimientos y botones «Editar Producto» o «+ Agregar lote / stock».",
      ],
      links: [{ label: "Ir a Productos y Lotes", href: "/products/" }],
    }),
    followUps: [
      "¿Cómo escaneo el código de barras de un producto?",
      "¿Qué hago si la cámara no abre?",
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
        "Desde Escáner QR / Barras: si escaneas el código de barras de un producto directamente, muestra sus puestos, lotes y fechas de vencimiento y selecciona FEFO #1.",
        "Desde Productos: el botón «Escanear» abre una ventanita flotante compacta y normaliza códigos de 12 y 13 dígitos.",
        "Si el código es GS1 / DataMatrix: rellena automáticamente Producto + N° de Lote + Fecha de Vencimiento.",
      ],
      links: [
        { label: "Abrir Escáner", href: "/scan/" },
        { label: "Ir a Productos", href: "/products/" },
      ],
    }),
    followUps: [
      "¿Qué hago si la cámara no abre o se ve borrosa?",
      "¿Cómo activo el flash/linterna?",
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
    answer: () => ({
      text: "Soluciones rápidas si la cámara del celular no inicia o le cuesta enfocar códigos de barras:",
      bullets: [
        "Acepta el permiso de cámara cuando el navegador te lo solicite (requiere conexión segura HTTPS).",
        "Enfoque de barras 1D: acerca la etiqueta al recuadro con buena luz y pulsa el botón «Flash» si tu teléfono lo soporta.",
        "Si la etiqueta está borrosa o con brillo, usa «Foto / Imagen» para tomar la foto con la cámara nativa.",
      ],
    }),
    followUps: [
      "¿Cómo funciona Salida Rápida FEFO?",
      "¿Qué formatos de código soporta?",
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
      text: "El módulo **Escáner QR / Barras** tiene 3 modos principales:",
      bullets: [
        "1. Salida Rápida (FEFO): escanea Estante, Puesto o directo el código de barras del producto → el sistema sugiere el lote FEFO #1 (vence primero).",
        "2. Ingreso Guiado: escanea 1. Estante → 2. Bandeja → 3. Puesto → 4. Producto y guarda las cajas con su lote y vencimiento.",
        "3. Reubicar: escanea origen, selecciona lote/cantidad y elige el puesto de destino.",
      ],
      links: [{ label: "Abrir Escáner Móvil", href: "/scan/" }],
    }),
    followUps: [
      "¿Qué pasa si intento sacar un lote vencido?",
      "¿Cómo agrego productos desde Almacenes?",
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
        "Bloqueo automático: el sistema impide retirar o despachar cualquier lote caducado (aparece VENCIDO · BLOQUEADO).",
        "Dar de baja: solo Administrador o Jefe de Almacén pueden registrar la baja formal en Vencidos y Bajas.",
      ],
      links: [{ label: "Ir a Vencidos y Bajas", href: "/expired/" }],
    }),
    followUps: [
      "¿Cómo apruebo o despacho una solicitud PECOSA?",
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
        "1. Solicitud: se registra el pedido de oficina.",
        "2. Aprobación: solo Administrador o Jefe de Almacén aprueban o rechazan.",
        "3. Despacho FEFO: Administrador, Jefe o Almacenero pulsan «Despachar FEFO + PECOSA» y pueden descargar el PDF.",
      ],
      links: [{ label: "Ir a Solicitudes / PECOSA", href: "/requests/" }],
    }),
    followUps: ["¿Cómo exporto reportes en Excel o PDF?"],
  },
  {
    id: "orders_kardex_reports",
    keywords: [
      "kardex",
      "historial",
      "reporte",
      "excel",
      "exportar",
      "pdf",
      "demo",
      "restaurar",
    ],
    answer: () => ({
      text: "Historial, Reportes y Modo Demo:",
      bullets: [
        "Historial (/kardex): bitácora completa de entradas, salidas y reubicaciones.",
        "Reportes Excel/PDF (/reports): exporta inventario detallado por lote y ubicación y kardex en .xlsx o .pdf.",
        "Modo Demo: puedes cambiar entre los 6 roles en el menú lateral y reiniciar con «Restaurar datos demo» (los datos viven en tu navegador).",
      ],
      links: [
        { label: "Ir a Reportes Excel/PDF", href: "/reports/" },
        { label: "Ir a Historial", href: "/kardex/" },
      ],
    }),
    followUps: ["¿Cuáles son los permisos de cada rol?"],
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
      const base = l.href.replace(/\/$/, "").split("?")[0];
      return allowedPrefixes.includes(base);
    });

  if (!norm) {
    return {
      text: `Hola, estoy listo para ayudarte con tu rol de **${ROLE_MANUALS[role].label}**. Escribe tu duda o elige una pregunta rápida.`,
      followUps: ROLE_MANUALS[role].quickQuestions,
    };
  }

  const specificRoleMap: { role: AssistantRole; terms: string[] }[] = [
    { role: "ADMIN", terms: ["administrador", "admin"] },
    { role: "WAREHOUSE_MANAGER", terms: ["jefe de almacen", "jefe"] },
    { role: "OPERATOR", terms: ["almacenero", "operador"] },
    { role: "REQUESTER", terms: ["solicitante", "oficina"] },
    { role: "AUDITOR", terms: ["inventariador", "auditor", "conteo"] },
    { role: "VIEWER", terms: ["consulta", "solo lectura", "viewer"] },
  ];

  const mentionsManualOrRole = /\b(rol|roles|manual|guia|hace|funciones|permiso)\b/.test(norm);
  if (mentionsManualOrRole) {
    const matchedRole = specificRoleMap.find((r) => r.terms.some((t) => norm.includes(t)));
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
        for (const p of kw.split(" ")) {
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
    text: `Como **${currentManual.label}**, puedo responder tus dudas sobre cualquiera de estos temas del sistema:`,
    bullets: [
      "• Ubicaciones y QR: crear, editar y descargar/imprimir QR seleccionados.",
      "• Productos y Lotes: ventanita de cámara para código de barras, campos opcionales y vencimientos.",
      "• Escáner Móvil: Salida FEFO, Ingreso guiado Estante → Bandeja → Puesto.",
      "• Solicitudes/PECOSA, Vencidos, Historial y Reportes Excel/PDF.",
    ],
    links: filterLinks(currentManual.steps.slice(0, 2).map((s) => ({ label: s.title, href: s.href }))),
    followUps: currentManual.quickQuestions,
  };
}
