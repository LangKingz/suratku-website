"use client";

import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import {
  attachmentColumns,
  attachmentsMarker,
  keyValueRows,
  recipientLines,
  resolveLetterText,
} from "@/lib/letter-content";
import type { Draft, LetterBlock, TemplateLayoutConfig, TemplateVariables } from "@/lib/types";

const MM_TO_PT = 2.83465;
const PX_TO_PT = 0.75;
const keepWord = (word: string) => [word];

export function LetterPdfDocument({
  blocks,
  layoutConfig: cfg,
  variables,
  attachments,
  signatureUrl,
  signatureSizePx,
  layoutStyle,
  language,
}: {
  blocks: LetterBlock[];
  layoutConfig: TemplateLayoutConfig;
  variables: TemplateVariables;
  attachments: string[];
  signatureUrl?: string;
  signatureSizePx: number;
  layoutStyle: Draft["layoutStyle"];
  language: Draft["language"];
}) {
  const em = cfg.fontSizePt;
  const normal = cfg.fontFamily === "serif" ? "Times-Roman" : "Helvetica";
  const bold = cfg.fontFamily === "serif" ? "Times-Bold" : "Helvetica-Bold";
  const resolve = (content: string) => resolveLetterText(content, variables);
  const contacts = [variables.emailContact, variables.phone].filter(Boolean);

  function blockContent(block: LetterBlock) {
    const fontFamily = block.bold ? bold : normal;
    const textStyle = { fontFamily, textAlign: block.align };
    switch (block.type) {
      case "subject_meta":
      case "biodata": {
        const rows = keyValueRows(block.content, variables, block.type);
        return (
          <View style={{ rowGap: 0.16 * em, paddingLeft: block.type === "biodata" ? 2.2 * em : 0 }}>
            {rows.map(({ plain, label, value, bold: boldValue }, index) => {
              const valueStyle = { ...textStyle, fontFamily: boldValue ? bold : fontFamily };
              return plain ? (
                <Text key={index} style={valueStyle}>{value}</Text>
              ) : (
                <View key={index} wrap={false} style={{ flexDirection: "row" }}>
                  <Text style={{ ...textStyle, width: 11.8 * em, flexShrink: 0 }}>{label}</Text>
                  <Text style={{ width: 0.9 * em, flexShrink: 0, textAlign: "center" }}>:</Text>
                  <Text style={{ ...valueStyle, flex: 1 }}>{value}</Text>
                </View>
              );
            })}
          </View>
        );
      }
      case "recipient":
        return recipientLines(block.content, variables).map(({ text, bold: boldLine }, index) => (
          <Text key={index} style={{ ...textStyle, fontFamily: boldLine ? bold : fontFamily, lineHeight: `${1.42 * em}pt` }}>
            {text}
          </Text>
        ));
      case "attachments": {
        if (!attachmentsMarker.test(block.content)) {
          return <Text style={textStyle}>{resolve(block.content)}</Text>;
        }
        const [before = "", after = ""] = block.content.split(attachmentsMarker);
        const intro = resolve(before).trim();
        const outro = resolve(after).trim();
        const columns = attachmentColumns(attachments, cfg.attachmentColumns);
        if (!intro && !outro && !columns[0].length) return null;
        return (
          <>
            {intro && <Text style={textStyle}>{intro}</Text>}
            {columns[0].length > 0 && (
              <View style={{ flexDirection: "row", columnGap: 1.8 * em, marginTop: intro ? 0.45 * em : 0 }}>
                {columns.map((column) => (
                  <View key={column[0].number} style={{ flex: 1, rowGap: 0.16 * em }}>
                    {column.map(({ number, text }) => (
                      <View key={number} wrap={false} style={{ flexDirection: "row" }}>
                        <Text style={{ ...textStyle, width: 1.65 * em, flexShrink: 0 }}>{number}.</Text>
                        <Text style={{ ...textStyle, flex: 1 }}>{text}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}
            {outro && <Text style={textStyle}>{outro}</Text>}
          </>
        );
      }
      case "signature": {
        const style = { textAlign: cfg.signatureAlign };
        const greeting = resolve(block.content);
        return (
          <View wrap={false}>
            {greeting && <Text style={style}>{greeting}</Text>}
            <View style={{
              height: signatureSizePx * PX_TO_PT,
              marginTop: (greeting ? 0.5 : 0.25) * em,
              marginBottom: 0.25 * em,
              alignItems: cfg.signatureAlign === "right" ? "flex-end" : "flex-start",
            }}>
              {signatureUrl && (
                <Image src={signatureUrl} cache={false} style={{
                  height: signatureSizePx * PX_TO_PT,
                  maxWidth: 14 * em,
                  objectFit: "contain",
                }} />
              )}
            </View>
            <Text style={{ ...style, fontFamily: bold }}>{variables.fullName}</Text>
            {cfg.showSignatureContact && contacts.length > 0 && (
              <View style={{ marginTop: 0.18 * em, lineHeight: `${1.38 * em}pt` }}>
                {variables.phone && <Text style={style}>No Hp: {variables.phone}</Text>}
                {variables.emailContact && <Text style={style}>Email: {variables.emailContact}</Text>}
              </View>
            )}
          </View>
        );
      }
      default:
        return (
          <Text style={textStyle} hyphenationCallback={keepWord} orphans={3} widows={3}>
            {resolve(block.content)}
          </Text>
        );
    }
  }

  return (
    <Document title={variables.subject} author={variables.fullName} language={language}>
      <Page size="A4" style={{
        paddingTop: cfg.marginTopMm * MM_TO_PT,
        paddingRight: cfg.marginRightMm * MM_TO_PT,
        paddingBottom: cfg.marginBottomMm * MM_TO_PT,
        paddingLeft: cfg.marginLeftMm * MM_TO_PT,
        fontFamily: normal,
        fontSize: em,
        lineHeight: `${em * cfg.lineHeight}pt`,
        color: "#000",
      }}>
        {(layoutStyle === "modern" || layoutStyle === "minimal") && (
          <View wrap={false} style={{
            paddingBottom: 1.35 * em,
            borderBottomWidth: layoutStyle === "minimal" ? PX_TO_PT : 0.14 * em,
            marginBottom: 1.8 * em,
          }}>
            <Text style={{
              fontFamily: layoutStyle === "minimal" ? normal : bold,
              fontSize: (layoutStyle === "minimal" ? 2.2 : 2.15) * em,
              lineHeight: 1.2,
            }}>{variables.fullName}</Text>
            {contacts.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 1.5 * em, marginTop: 0.7 * em }}>
                {contacts.map((contact, index) => (
                  <Text key={index} style={{ fontSize: 0.95 * em }}>{contact}</Text>
                ))}
              </View>
            )}
          </View>
        )}
        {blocks.filter((block) => block.visible).map((block) => {
          const content = blockContent(block);
          return content ? (
            <View key={block.id} style={{
              fontFamily: block.bold ? bold : normal,
              marginTop: block.spaceTopPx * PX_TO_PT,
              marginBottom: block.spaceBottomPx * PX_TO_PT,
            }}>
              {content}
            </View>
          ) : null;
        })}
      </Page>
    </Document>
  );
}
