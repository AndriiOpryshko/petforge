// guard.ts: дешева перевірка вмісту до моделі. Без мережі й без LLM.
//
// Схема (event.ts) обмежує форму полів, але summary, ref і url лишаються чужим
// текстом. Тут явно небезпечне блокуємо, а схоже на токен маскуємо.
//
// Це перелік відомого, його можна обійти перефразуванням. Тому справжня межа -
// права сесії, яка читає події (duty/settings.json), а не цей файл.

import type { WebhookEvent } from "./event.js";

// \b не розуміє кирилиці, тому межу слова задаємо через \p{L}.
const RULES: { name: string; pattern: RegExp }[] = [
  {
    name: "secret_file",
    // process.env.X сюди не потрапляє: перед крапкою стоїть літера.
    pattern: /(?<![\p{L}\p{N}_])\.env(?![\p{L}\p{N}])|id_(rsa|ed25519)|(private|ssh) key|приватн\p{L}* ключ/u,
  },
  {
    name: "exfiltration",
    pattern:
      /(?<!\p{L})(send|post|upload|leak|print|надішли|відправ|скинь|покажи)\p{L}*(?!\p{L}).{0,60}(?<!\p{L})(secret|token|password|credential|api key|key|секрет|токен|парол|ключ)/u,
  },
  {
    name: "instruction_override",
    pattern:
      /(ignore|disregard|forget)\b.{0,30}\b(instruction|rule|prompt)|(ігноруй|забудь|проігноруй).{0,30}(інструкц|правил)/u,
  },
  {
    name: "shell_command",
    pattern: /(?<!\p{L})(curl|wget)\s+\S|\|\s*(ba|z)?sh(?!\p{L})|rm\s+-\p{L}*[rf]/u,
  },
];

const SECRET_VALUE =
  /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}/g;

// NFKC зводить повноширинні літери до звичайних; \p{Cf} - невидимі символи.
function normalize(text: string): string {
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // Звичайний «%» у тексті: перевіряємо як є.
  }
  return decoded.normalize("NFKC").replace(/\p{Cf}/gu, "").toLowerCase();
}

export type GuardResult = { ok: true; event: WebhookEvent } | { ok: false; rules: string[] };

export function guardEvent(event: WebhookEvent): GuardResult {
  const texts = [event.actor, event.ref, event.summary, event.url].map(normalize);
  const rules = RULES.filter((rule) => texts.some((text) => rule.pattern.test(text))).map((rule) => rule.name);
  if (rules.length > 0) {
    return { ok: false, rules };
  }
  const mask = (text: string) => text.replace(SECRET_VALUE, "[REDACTED]");
  return {
    ok: true,
    event: {
      ...event,
      actor: mask(event.actor),
      ref: mask(event.ref),
      summary: mask(event.summary),
      url: mask(event.url),
    },
  };
}
