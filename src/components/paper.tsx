import { Mail, Phone } from "lucide-react";
import type { CSSProperties } from "react";
import type {
  Draft,
  LetterBlock,
  TemplateLayoutConfig,
  TemplateVariables,
  UserPreferences,
} from "@/lib/types";
import { FONT_SIZES, MARGINS } from "@/lib/preferences";
import { defaultLayout, renderTemplateContent, variables } from "@/lib/templates";

function Ink() {
  return (
    <svg
      className="ink"
      viewBox="0 0 142 50"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 29C15 7 56-2 52 9S12 39 19 24 36 6 36 6L14 45Q31 8 35 23T59 40M34 32Q51 17 51 22T43 29 56 21L51 29Q68 17 72 6L60 31Q69 18 75 20T64 26Q78 32 82 22 87 18 82 27T93 21L90 26Q102 23 104 15M10 41 133 17M39 39Q76 29 109 31" />
    </svg>
  );
}

function resolveText(text: string, v: TemplateVariables, raw: boolean) {
  if (raw) return text;
  const cleaned =
    !v.city || !v.date
      ? text.replace(
          /\{\{\s*city\s*\}\},\s*\{\{\s*date\s*\}\}/g,
          v.date ? "{{date}}" : "{{city}}",
        )
      : text;
  return renderTemplateContent(cleaned, v);
}

function fallbackConfig(d: Draft): TemplateLayoutConfig {
  if (d.layoutConfig) return d.layoutConfig;
  const isClassic = d.layoutStyle === "classic" || d.layoutStyle === "formal-id";
  return {
    ...defaultLayout,
    fontFamily: isClassic ? "serif" : "sans",
    attachmentColumns: d.layoutStyle === "formal-id" ? 2 : 1,
    signatureAlign: d.layoutStyle === "classic" ? "right" : "left",
    showSignatureContact: d.layoutStyle === "formal-id",
  };
}

function blockStyle(b: LetterBlock, alignOverride?: LetterBlock["align"]): CSSProperties {
  return {
    textAlign: alignOverride ?? b.align,
    marginTop: `calc(${b.spaceTopPx} * 100cqw / 794)`,
    marginBottom: `calc(${b.spaceBottomPx} * 100cqw / 794)`,
    fontWeight: b.bold ? 700 : undefined,
    ["--b-top" as string]: `${(b.spaceTopPx * 0.75).toFixed(2)}pt`,
    ["--b-bottom" as string]: `${(b.spaceBottomPx * 0.75).toFixed(2)}pt`,
  } as CSSProperties;
}

function renderKeyValueGrid(
  rawLines: string,
  v: TemplateVariables,
  raw: boolean,
  boldMatcher: (rawLine: string, label: string) => boolean,
  indented: boolean,
) {
  const rows = rawLines
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(":");
      if (idx === -1) {
        return {
          plain: true,
          text: resolveText(line, v, raw),
          bold: boldMatcher(line, ""),
        };
      }
      const label = resolveText(line.slice(0, idx).trim(), v, raw);
      const val = resolveText(line.slice(idx + 1).trim(), v, raw);
      return {
        plain: false,
        label,
        value: val,
        bold: boldMatcher(line, label),
      };
    })
    .filter((row) =>
      row.plain
        ? (row.text ?? "").trim() !== ""
        : raw || (row.value ?? "").trim() !== "",
    );

  return (
    <div className={"paper-kv" + (indented ? " indented" : "")}>
      {rows.map((row, i) =>
        row.plain ? (
          <div className="paper-kv-plain" key={i}>
            {row.bold ? <strong>{row.text}</strong> : row.text}
          </div>
        ) : (
          <div className="paper-kv-row" key={i}>
            <span className="paper-kv-label">{row.label}</span>
            <span className="paper-kv-sep">:</span>
            <span className="paper-kv-val">
              {row.bold ? <strong>{row.value}</strong> : row.value}
            </span>
          </div>
        ),
      )}
    </div>
  );
}

function renderRecipient(content: string, v: TemplateVariables, raw: boolean) {
  const lines = content
    .split("\n")
    .map((rawLine) => {
      const text = resolveText(rawLine, v, raw).trim();
      const shouldBold =
        /\{\{\s*(recipientName|companyName)\s*\}\}/.test(rawLine);
      return { text, bold: shouldBold };
    })
    .filter((l) => l.text !== "");
  return (
    <div className="paper-recipient">
      {lines.map((l, i) => (
        <div key={i}>{l.bold ? <strong>{l.text}</strong> : l.text}</div>
      ))}
    </div>
  );
}

function renderAttachmentsBlock(
  content: string,
  d: Draft,
  v: TemplateVariables,
  cfg: TemplateLayoutConfig,
  raw: boolean,
) {
  const files = d.attachments.map((f) => f.trim()).filter(Boolean);
  const marker = /\{\{\s*attachments\s*\}\}/;
  if (!marker.test(content)) {
    return <p className="paper-text">{resolveText(content, v, raw)}</p>;
  }
  const [before = "", after = ""] = content.split(marker);
  const intro = resolveText(before, v, raw).trim();
  const outro = resolveText(after, v, raw).trim();
  if (raw && !files.length) {
    return (
      <div className="paper-attachments">
        {intro && <p className="paper-text">{intro}</p>}
        <p className="paper-text">{"{{attachments}}"}</p>
        {outro && <p className="paper-text">{outro}</p>}
      </div>
    );
  }
  if (!files.length) {
    return intro || outro ? (
      <div className="paper-attachments">
        {intro && <p className="paper-text">{intro}</p>}
        {outro && <p className="paper-text">{outro}</p>}
      </div>
    ) : null;
  }
  const twoCol = cfg.attachmentColumns === 2 && files.length >= 2;
  const mid = Math.ceil(files.length / 2);
  const left = twoCol ? files.slice(0, mid) : files;
  const right = twoCol ? files.slice(mid) : [];
  return (
    <div className="paper-attachments">
      {intro && <p className="paper-text">{intro}</p>}
      <div className={"paper-att-grid" + (twoCol ? " two-col" : "")}>
        <ol start={1}>
          {left.map((f, i) => (
            <li key={i}>
              <span>{i + 1}.</span>
              <span>{f}</span>
            </li>
          ))}
        </ol>
        {twoCol && right.length > 0 && (
          <ol start={mid + 1}>
            {right.map((f, i) => (
              <li key={i}>
                <span>{mid + i + 1}.</span>
                <span>{f}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {outro && <p className="paper-text">{outro}</p>}
    </div>
  );
}

export function Paper({
  draft: d,
  signature,
  example = false,
  format,
  selectedBlockId,
  onSelectBlock,
  showGuides = false,
  raw = false,
}: {
  draft: Draft;
  signature?: string;
  example?: boolean;
  format?: Pick<
    UserPreferences,
    "defaultFont" | "defaultFontSize" | "defaultMargin"
  >;
  selectedBlockId?: string;
  onSelectBlock?: (id: string) => void;
  showGuides?: boolean;
  raw?: boolean;
}) {
  const v = variables(d);

  // Block-based precision rendering (formal-id & Template Builder)
  if (d.blocks && d.blocks.length > 0) {
    const cfg = fallbackConfig(d);
    const paperVars = {
      "--paper-size": cfg.fontSizePt,
      "--paper-line": cfg.lineHeight,
      "--m-top": cfg.marginTopMm,
      "--m-right": cfg.marginRightMm,
      "--m-bottom": cfg.marginBottomMm,
      "--m-left": cfg.marginLeftMm,
      padding: `calc(${cfg.marginTopMm} * 100cqw / 210) calc(${cfg.marginRightMm} * 100cqw / 210) calc(${cfg.marginBottomMm} * 100cqw / 210) calc(${cfg.marginLeftMm} * 100cqw / 210)`,
      fontSize: `calc(${cfg.fontSizePt} * 100cqw / 595.276)`,
      lineHeight: cfg.lineHeight,
    } as CSSProperties;

    const showBanner = d.layoutStyle === "modern" || d.layoutStyle === "minimal";
    const visibleBlocks = d.blocks.filter((b) => b.visible);
    const interactive = typeof onSelectBlock === "function";

    return (
      <div className="paper-frame">
        <article
          lang={d.language}
          className={"paper paper-blocks " + d.layoutStyle}
          style={paperVars}
          data-font={cfg.fontFamily}
          data-blocks="true"
        >
          {showGuides && (
            <div
              className="paper-guides"
              aria-hidden="true"
              style={{
                top: `calc(${cfg.marginTopMm} * 100cqw / 210)`,
                right: `calc(${cfg.marginRightMm} * 100cqw / 210)`,
                bottom: `calc(${cfg.marginBottomMm} * 100cqw / 210)`,
                left: `calc(${cfg.marginLeftMm} * 100cqw / 210)`,
              }}
            />
          )}
          {showBanner && (
            <header>
              <strong>{raw ? "{{fullName}}" : v.fullName}</strong>
              <div className="contact">
                {(raw || v.emailContact) && (
                  <span>
                    <Mail />
                    {raw ? "{{emailContact}}" : v.emailContact}
                  </span>
                )}
                {(raw || v.phone) && (
                  <span>
                    <Phone />
                    {raw ? "{{phone}}" : v.phone}
                  </span>
                )}
              </div>
            </header>
          )}
          {visibleBlocks.map((b) => {
            const isSelected = selectedBlockId === b.id;
            let bodyNode: React.ReactNode = null;
            let alignOverride: LetterBlock["align"] | undefined;

            switch (b.type) {
              case "date_city":
                bodyNode = (
                  <p className="paper-text">
                    {resolveText(b.content, v, raw)}
                  </p>
                );
                break;
              case "subject_meta":
                bodyNode = renderKeyValueGrid(
                  b.content,
                  v,
                  raw,
                  (rawLine, label) =>
                    /\{\{\s*subject\s*\}\}/.test(rawLine) ||
                    /^(hal|perihal|subject)$/i.test(label),
                  false,
                );
                break;
              case "recipient":
                bodyNode = renderRecipient(b.content, v, raw);
                break;
              case "biodata":
                bodyNode = renderKeyValueGrid(
                  b.content,
                  v,
                  raw,
                  (rawLine, label) =>
                    /\{\{\s*fullName\s*\}\}/.test(rawLine) ||
                    /^(nama|name)/i.test(label),
                  true,
                );
                break;
              case "attachments":
                bodyNode = renderAttachmentsBlock(b.content, d, v, cfg, raw);
                break;
              case "signature": {
                alignOverride = cfg.signatureAlign;
                const greeting = resolveText(b.content, v, raw).trim();
                const displayPhone = raw ? "{{phone}}" : v.phone;
                const displayEmail = raw ? "{{emailContact}}" : v.emailContact;
                const sigHeightPx = cfg.signatureHeightPx ?? 64;
                const sigSpaceStyle = {
                  height: `calc(${sigHeightPx} * 100cqw / 794)`,
                  ["--sig-h" as string]: `${(sigHeightPx * 0.75).toFixed(2)}pt`,
                } as CSSProperties;
                bodyNode = (
                  <div
                    className={
                      "paper-sign" +
                      (cfg.signatureAlign === "right" ? " is-right" : " is-left")
                    }
                  >
                    {greeting && <p className="paper-sign-greet">{greeting}</p>}
                    <div className="paper-sign-space" style={sigSpaceStyle}>
                      {example ? (
                        <Ink />
                      ) : signature ? (
                        <img alt="Tanda tangan" src={signature} />
                      ) : null}
                    </div>
                    <strong className="paper-sign-name">
                      {raw ? "{{fullName}}" : v.fullName}
                    </strong>
                    {cfg.showSignatureContact && (
                      <div className="paper-sign-contact">
                        {(raw || displayPhone) && (
                          <div>No Hp: {displayPhone}</div>
                        )}
                        {(raw || displayEmail) && (
                          <div>Email: {displayEmail}</div>
                        )}
                      </div>
                    )}
                  </div>
                );
                break;
              }
              default:
                bodyNode = (
                  <p className="paper-text">
                    {resolveText(b.content, v, raw)}
                  </p>
                );
            }

            if (!bodyNode && interactive) {
              bodyNode = (
                <p className="paper-empty-block">[{b.label} — kosong]</p>
              );
            }
            if (!bodyNode) return null;

            return (
              <div
                key={b.id}
                data-block-id={b.id}
                data-block-type={b.type}
                style={blockStyle(b, alignOverride)}
                className={
                  "paper-block" +
                  (interactive ? " is-interactive" : "") +
                  (isSelected ? " is-selected" : "")
                }
                {...(interactive
                  ? {
                      role: "button",
                      tabIndex: 0,
                      onClick: () => onSelectBlock(b.id),
                      onKeyDown: (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectBlock(b.id);
                        }
                      },
                    }
                  : {})}
              >
                {interactive && (
                  <span className="paper-block-tag" aria-hidden="true">
                    {b.label}
                  </span>
                )}
                {bodyNode}
              </div>
            );
          })}
        </article>
      </div>
    );
  }

  // Legacy bodyContent rendering (full backward compatibility)
  const style = format
    ? ({
        "--paper-size": FONT_SIZES[format.defaultFontSize],
        "--paper-margin": MARGINS[format.defaultMargin],
      } as CSSProperties)
    : undefined;
  const body = resolveText(d.bodyContent, v, raw)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return (
    <div className="paper-frame">
      <article
        lang={d.language}
        className={"paper " + d.layoutStyle}
        style={style}
        data-font={format?.defaultFont}
      >
        {d.layoutStyle !== "classic" && d.layoutStyle !== "formal-id" && (
          <header>
            <strong>{raw ? "{{fullName}}" : v.fullName}</strong>
            <div className="contact">
              {(raw || v.emailContact) && (
                <span>
                  <Mail />
                  {raw ? "{{emailContact}}" : v.emailContact}
                </span>
              )}
              {(raw || v.phone) && (
                <span>
                  <Phone />
                  {raw ? "{{phone}}" : v.phone}
                </span>
              )}
            </div>
          </header>
        )}
        {body.split(/\n\n/).map((p, i) => (
          <p
            className={
              i === 0 && v.date && p.includes(v.date) ? "date-line" : ""
            }
            key={i}
          >
            {p}
          </p>
        ))}
        <div className="sign">
          {example ? (
            <Ink />
          ) : signature ? (
            <img alt="Tanda tangan" src={signature} />
          ) : (
            <div />
          )}
          <strong>{raw ? "{{fullName}}" : v.fullName}</strong>
        </div>
      </article>
    </div>
  );
}
