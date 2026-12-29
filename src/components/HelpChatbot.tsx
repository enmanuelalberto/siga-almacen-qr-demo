"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  ChevronRight,
  HelpCircle,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  AssistantReply,
  AssistantRole,
  ROLE_MANUALS,
  answerManualQuestion,
} from "@/lib/manual-assistant";

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  reply?: AssistantReply;
  text?: string;
}

const ROLE_ORDER: AssistantRole[] = [
  "ADMIN",
  "WAREHOUSE_MANAGER",
  "OPERATOR",
  "REQUESTER",
  "AUDITOR",
  "VIEWER",
];

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-bold text-slate-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export default function HelpChatbot({
  userName,
  role,
  isDemo = true,
  externalOpenSignal = 0,
}: {
  userName: string;
  role: AssistantRole;
  isDemo?: boolean;
  externalOpenSignal?: number;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"CHAT" | "MANUAL">("CHAT");
  const [manualRole, setManualRole] = useState<AssistantRole>(role);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      sender: "bot",
      reply: {
        text: `Hola ${userName.split(" ")[0]}, tu perfil activo es **${ROLE_MANUALS[role].label}**. Pregúntame cualquier duda del sistema o revisa la pestaña **Manual por Rol**.`,
        followUps: ROLE_MANUALS[role].quickQuestions,
      },
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setManualRole(role);
    setMessages((prev) => {
      if (prev.length > 1) return prev;
      return [
        {
          id: "welcome",
          sender: "bot",
          reply: {
            text: `Hola ${userName.split(" ")[0]}, tu perfil activo es **${ROLE_MANUALS[role].label}**. Pregúntame cualquier duda del sistema o revisa la pestaña **Manual por Rol**.`,
            followUps: ROLE_MANUALS[role].quickQuestions,
          },
        },
      ];
    });
  }, [role, userName]);

  useEffect(() => {
    if (externalOpenSignal > 0) setOpen(true);
  }, [externalOpenSignal]);

  useEffect(() => {
    if (open && tab === "CHAT") {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, tab]);

  function askQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const reply = answerManualQuestion(trimmed, role, { isDemo });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: trimmed },
      { id: `b-${Date.now() + 1}`, sender: "bot", reply },
    ]);
    setInput("");
    setTab("CHAT");
  }

  const activeManual = ROLE_MANUALS[manualRole];

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir Manual y Chat de Ayuda"
          className="no-print fixed bottom-20 md:bottom-5 right-4 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-xl border border-slate-700 text-xs sm:text-sm font-bold cursor-pointer transition"
        >
          <HelpCircle className="w-4 h-4 text-teal-400" />
          <span>Manual / Dudas</span>
        </button>
      )}

      {open && (
        <div className="no-print fixed bottom-20 md:bottom-5 right-3 sm:right-5 z-50 w-[94vw] sm:w-[420px] h-[75vh] max-h-[610px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm leading-tight truncate">
                  Asistente y Manual SIGA-QR
                </div>
                <div className="text-[11px] text-teal-300 truncate">
                  Rol activo: {ROLE_MANUALS[role].label}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 bg-slate-100 p-1 border-b border-slate-200 shrink-0 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab("CHAT")}
              className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === "CHAT"
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat de Dudas
            </button>
            <button
              type="button"
              onClick={() => setTab("MANUAL")}
              className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === "MANUAL"
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Manual por Rol (6)
            </button>
          </div>

          {tab === "CHAT" ? (
            <>
              <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50/70 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.sender === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    {m.sender === "user" ? (
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-teal-600 text-white px-3.5 py-2 font-medium shadow-sm">
                        {m.text}
                      </div>
                    ) : (
                      <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-white border border-slate-200 p-3 shadow-sm space-y-2 text-slate-700">
                        <p className="leading-relaxed">
                          {renderFormattedText(m.reply?.text ?? "")}
                        </p>
                        {m.reply?.bullets && m.reply.bullets.length > 0 && (
                          <ul className="space-y-1 text-[11px] text-slate-600">
                            {m.reply.bullets.map((b, i) => (
                              <li key={i} className="leading-snug">
                                {b}
                              </li>
                            ))}
                          </ul>
                        )}
                        {m.reply?.links && m.reply.links.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {m.reply.links.map((lk) => (
                              <Link
                                key={lk.href + lk.label}
                                href={lk.href}
                                onClick={() => setOpen(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                              >
                                {lk.label}
                                <ChevronRight className="w-3 h-3" />
                              </Link>
                            ))}
                          </div>
                        )}
                        {m.reply?.followUps && m.reply.followUps.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                            {m.reply.followUps.map((q) => (
                              <button
                                key={q}
                                type="button"
                                onClick={() => askQuestion(q)}
                                className="text-left px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[11px] font-medium cursor-pointer"
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  askQuestion(input);
                }}
                className="p-2.5 bg-white border-t border-slate-200 flex gap-2 shrink-0"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Escribe tu duda (ej. ¿cómo escaneo código?)..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-slate-50/70 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {ROLE_ORDER.map((r) => {
                  const selected = manualRole === r;
                  const isMine = r === role;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setManualRole(r)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        selected
                          ? "bg-teal-600 text-white border-teal-600"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {ROLE_MANUALS[r].label}
                      {isMine ? " (Tú)" : ""}
                    </button>
                  );
                })}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5 shadow-sm">
                <div>
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                    {activeManual.label}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {activeManual.tagline}
                  </p>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase text-emerald-700 mb-1">
                    Qué puedes hacer
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-700">
                    {activeManual.canDo.map((c, idx) => (
                      <li key={idx}>✓ {c}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase text-amber-700 mb-1">
                    Restricciones
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-600">
                    {activeManual.cannotDo.map((c, idx) => (
                      <li key={idx}>✗ {c}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-slate-700">
                    Guía paso a paso
                  </div>
                  {activeManual.steps.map((st, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div className="font-bold text-slate-900">{st.title}</div>
                      <div className="text-[11px] text-slate-600">{st.detail}</div>
                      {manualRole === role && (
                        <Link
                          href={st.href}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-teal-700 hover:underline"
                        >
                          Abrir módulo <ChevronRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => askQuestion(`¿Cuál es el manual del rol ${activeManual.label}?`)}
                  className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Hacer preguntas sobre {activeManual.label} en el Chat
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
