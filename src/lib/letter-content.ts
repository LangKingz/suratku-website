import { renderTemplateContent } from "./templates";
import type { TemplateVariables } from "./types";

export function resolveLetterText(text: string, variables: TemplateVariables, raw = false) {
  return raw ? text : renderTemplateContent(text, variables);
}

export function keyValueRows(
  content: string,
  variables: TemplateVariables,
  kind: "subject_meta" | "biodata",
  raw = false,
) {
  return content.split("\n").flatMap((line) => {
    const separator = line.indexOf(":");
    const label = separator < 0 ? "" : resolveLetterText(line.slice(0, separator).trim(), variables, raw);
    const value = resolveLetterText(line.slice(separator + 1).trim(), variables, raw);
    if (!value && (!raw || separator < 0)) return [];
    const bold = kind === "subject_meta"
      ? /\{\{\s*subject\s*\}\}/.test(line) || /^(hal|perihal|subject)$/i.test(label)
      : /\{\{\s*fullName\s*\}\}/.test(line) || /^(nama|name)/i.test(label);
    return [{ plain: separator < 0, label, value, bold }];
  });
}

export function recipientLines(content: string, variables: TemplateVariables, raw = false) {
  return content.split("\n").flatMap((line) => {
    const text = resolveLetterText(line, variables, raw).trim();
    return text ? [{ text, bold: /\{\{\s*(recipientName|companyName)\s*\}\}/.test(line) }] : [];
  });
}

export const attachmentsMarker = /\{\{\s*attachments\s*\}\}/;

export function attachmentColumns(attachments: string[], count: 1 | 2) {
  const files = attachments.map((file) => file.trim()).filter(Boolean);
  const items = files.map((text, index) => ({ text, number: index + 1 }));
  if (count === 1 || items.length < 2) return [items];
  const middle = Math.ceil(items.length / 2);
  return [items.slice(0, middle), items.slice(middle)];
}
