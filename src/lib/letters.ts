import type {Draft} from "./types";

export const commonFiles=["CV","KTP","Ijazah Terakhir","Transkrip Nilai","NPWP","SKCK Aktif","Sertifikat Pendukung","Portofolio"];
export function pdfName(d:Draft) {
 const clean=(s:string,fallback:string)=>s.normalize("NFKC").replace(/[^\p{L}\p{N}-]+/gu,"_").replace(/^_+|_+$/g,"").slice(0,55)||fallback;
 return ["Surat_Lamaran",clean(d.senderSnapshot.fullName,"Pelamar"),clean(d.position,"Posisi"),clean(d.companyName,"Perusahaan")].join("_");
}
export function messages(d:Draft) {
 const {fullName,phone,emailContact}=d.senderSnapshot;
 const who=d.recipientName.trim()||"Bapak/Ibu HRD", company=d.companyName.trim(), position=d.position.trim();
 const role=position?" untuk posisi "+position:"";
 const at=company?" di "+company:"";
 const files=d.attachments.filter(f=>f.trim());
 const emailSubject=["Lamaran Pekerjaan",position,company,fullName].filter(Boolean).join(" - ");
 const emailBody=["Yth. "+who+(company?"\n"+company:""),"Dengan hormat,",
 (fullName?"Perkenalkan, saya "+fullName+". ":"")+"Melalui email ini, saya mengajukan lamaran kerja"+role+at+".",
 files.length?"Sebagai bahan pertimbangan, berikut dokumen yang saya lampirkan:\n"+files.map((f,i)=>i+1+". "+f).join("\n"):"",
 "Saya berharap dapat mengikuti proses seleksi selanjutnya. Atas waktu dan perhatian Bapak/Ibu, saya ucapkan terima kasih.",
 ["Hormat saya,",fullName,phone,emailContact].filter(Boolean).join("\n")].filter(Boolean).join("\n\n");
 return {emailSubject,emailBody};
}

export type WhatsAppStyle = "formal" | "short" | "follow-up";

export function whatsappMessage(draft: Draft, style: WhatsAppStyle, now = new Date()) {
  const inline = (value?: string) => (value ?? "").replace(/\s+/g, " ").trim();
  const plain = (value?: string) => inline(value?.replace(/\*/g, ""));
  const name = plain(draft.senderSnapshot?.fullName);
  const company = plain(draft.companyName);
  const position = plain(draft.position);
  const recipient = plain(draft.recipientName) || "Bapak/Ibu HRD";
  const source = plain(draft.jobSource);
  const placement = plain(draft.placement);
  const phone = plain(draft.senderSnapshot?.phone);
  const email = plain(draft.senderSnapshot?.emailContact);
  const files = draft.attachments.map(plain).filter(Boolean);
  const hour = now.getHours();
  const greeting = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : "Selamat sore";
  const salutation = `${greeting}, ${recipient}.`;
  const introduction = name ? `Perkenalkan, saya *${name}*.` : "";
  const application = [
    "lamaran",
    position && `untuk posisi *${position}*`,
    company && `di *${company}*`,
    placement && `untuk penempatan di ${placement}`,
  ].filter(Boolean).join(" ");
  const contact = [phone, email].filter(Boolean).join(" | ");
  const summary = files.length > 4
    ? `Surat Lamaran, CV, dan berkas pendukung lainnya (total ${files.length} berkas)`
    : "";
  const closing = "Terima kasih atas waktu dan perhatian Bapak/Ibu.";

  if (style === "short") {
    return [
      [salutation, introduction].filter(Boolean).join(" "),
      `Saya ingin mengajukan ${application}.`,
      files.length ? `Berkas terlampir: ${summary || files.join(", ")}.` : "",
      "Terima kasih atas perhatiannya.",
    ].filter(Boolean).join("\n");
  }

  if (style === "follow-up") {
    return [
      salutation,
      [introduction, `Saya ingin menindaklanjuti ${application} yang telah saya kirim.`].filter(Boolean).join(" "),
      "Apakah sudah ada kabar mengenai proses seleksinya? Saya siap melengkapi informasi jika diperlukan.",
      [closing, name && `*${name}*`, contact].filter(Boolean).join("\n"),
    ].join("\n\n");
  }

  return [
    salutation,
    [
      introduction,
      source ? `Saya memperoleh informasi lowongan melalui ${source}.` : "",
      `Saya bermaksud mengajukan ${application}.`,
    ].filter(Boolean).join(" "),
    files.length
      ? `Sebagai bahan pertimbangan, saya sertakan:\n${(summary ? [summary] : files).map((file) => "• " + file).join("\n")}`
      : "",
    closing,
    ["Hormat saya,", name && `*${name}*`, contact].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");
}
export function safeJobUrl(value?:string) {
 if(!value?.trim())return "";
 try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)?url.href:""}catch{return ""}
}
