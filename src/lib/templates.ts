import type { ApplicationDetails, LetterBlock, TemplateLayoutConfig, Draft, Sender, TemplateInput, TemplateVariables } from "./types";

export const detailLabels = {
 gender:"Jenis kelamin",jobSource:"Sumber lowongan",placement:"Penempatan",subject:"Hal",attachmentLabel:"Label lampiran",recipientBranch:"Cabang penerima",jobUrl:"Link lowongan",appliedDate:"Tanggal kirim",notes:"Catatan",
} as const;
export const detailKeys = Object.keys(detailLabels) as (keyof ApplicationDetails)[];
function details(data?:ApplicationDetails|null): ApplicationDetails {
 return Object.fromEntries(detailKeys.filter(k=>typeof data?.[k]==="string").map(k=>[k,data?.[k]]));
}

export const defaultLayout: TemplateLayoutConfig = {
 fontFamily:"serif",fontSizePt:10.5,lineHeight:1.45,marginTopMm:18,marginBottomMm:18,marginRightMm:20,marginLeftMm:20,
 attachmentColumns:2,signatureAlign:"left",showSignatureContact:true,signatureHeightPx:64
};
export const MAX_BLOCKS = 14;
export function block(type:LetterBlock["type"],label:string,content:string,id:string=type,align:LetterBlock["align"]="left"): LetterBlock {
 return {id,type,label,content,align,visible:true,bold:false,spaceTopPx:0,spaceBottomPx:10};
}
export function blockText(blocks:LetterBlock[]){
 return blocks.filter(b=>b.visible).map(b=>b.content).join("\n\n");
}

const formalBlocks:LetterBlock[]=[
 block("date_city","Kota & tanggal","{{city}}, {{date}}","date_city","right"),
 block("subject_meta","Hal & lampiran","Hal: {{subject}}\nLampiran: {{attachmentLabel}}"),
 block("recipient","Tujuan surat","Yth.\n{{recipientName}}\n{{companyName}}\n{{recipientBranch}}\n{{companyAddress}}\nDi Tempat"),
 block("salutation","Salam pembuka","Dengan hormat,"),
 block("paragraph","Paragraf pembuka","Berdasarkan informasi lowongan yang saya peroleh melalui {{jobSource}}, saya bermaksud melamar posisi {{position}} di {{companyName}} untuk penempatan di {{placement}}. Berikut data diri saya:","opening","justify"),
 block("biodata","Biodata","Nama Lengkap: {{fullName}}\nTempat, Tanggal Lahir: {{birthInfo}}\nJenis Kelamin: {{gender}}\nPendidikan Terakhir: {{education}}\nAlamat Domisili: {{address}}"),
 block("paragraph","Pengalaman","Pengalaman saya dalam bekerja sama dengan tim dan mengelola tugas secara terstruktur menjadi bekal untuk menjalankan tanggung jawab di posisi ini. Saya juga terbuka untuk posisi lain yang sesuai dengan kompetensi saya.","experience","justify"),
 block("attachments","Daftar lampiran","Sebagai bahan pertimbangan, saya lampirkan:\n{{attachments}}"),
 block("closing","Penutup","Besar harapan saya untuk memperoleh kesempatan mengikuti tahap seleksi berikutnya. Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.","closing","justify"),
 block("signature","Tanda tangan","Hormat Saya,")
];
export const formalTemplate: TemplateInput={
 title:"Formal Standar Indonesia (Perbankan / BUMN / Swasta)",slug:"formal-id",category:"Formal",language:"id",description:"Surat resmi dengan biodata, lampiran dua kolom, dan kontak pengirim.",isActive:true,layoutStyle:"formal-id",
 bodyContent:blockText(formalBlocks),blocks:formalBlocks,layoutConfig:defaultLayout,
 defaultAttachments:["CV","KTP","Ijazah Terakhir","Transkrip Nilai","SKCK Aktif","Sertifikat Pendukung"]
};

export function editableTemplate(t:TemplateInput){
 const blocks=t.blocks?.length?t.blocks:[block("paragraph","Isi surat",t.bodyContent,"body"),block("signature","Tanda tangan","")];
 return {...t,blocks,layoutConfig:t.layoutConfig??{...defaultLayout,fontFamily:t.layoutStyle==="classic"?"serif" as const:"sans" as const,showSignatureContact:false,signatureAlign:t.layoutStyle==="classic"?"right" as const:"left" as const,attachmentColumns:1 as const}};
}
export function ensureDraftBlocks(d:Draft):{blocks:LetterBlock[];layoutConfig:TemplateLayoutConfig}{
 const layoutConfig:TemplateLayoutConfig=d.layoutConfig
  ?{...defaultLayout,...d.layoutConfig}
  :{
   ...defaultLayout,
   fontFamily:d.layoutStyle==="classic"||d.layoutStyle==="formal-id"?"serif":"sans",
   attachmentColumns:d.layoutStyle==="formal-id"?2:1,
   signatureAlign:d.layoutStyle==="classic"?"right":"left",
   showSignatureContact:d.layoutStyle==="formal-id",
   signatureHeightPx:64
  };
 if(d.blocks?.length){
  return {blocks:d.blocks.map(b=>({...b})),layoutConfig};
 }
 const raw=d.bodyContent.trim();
 const chunks=raw?raw.split(/\n\n+/).map(c=>c.trim()).filter(Boolean):[];
 const blocks:LetterBlock[]=[];
 let hasSig=false;
 chunks.forEach((chunk,i)=>{
  if(i===0 && /\{\{\s*city\s*\}\}|\{\{\s*date\s*\}\}/.test(chunk) && chunk.length<120){
   blocks.push(block("date_city","Kota & tanggal",chunk,"date_city","right"));
  }else if(/^(hal|perihal|subject)\s*:/im.test(chunk) && chunk.length<200){
   blocks.push(block("subject_meta","Hal & lampiran",chunk,"subject_meta","left"));
  }else if(/^(yth\.?|kepada|dear\s)/i.test(chunk) && chunk.split("\n").length<=7 && !/hormat saya|sincerely/i.test(chunk)){
   blocks.push(block("recipient","Tujuan surat",chunk,"recipient","left"));
  }else if(/^(dengan hormat|dear\s)/i.test(chunk) && chunk.length<80){
   blocks.push(block("salutation","Salam pembuka",chunk,"salutation","left"));
  }else if(/\{\{\s*attachments\s*\}\}/.test(chunk)){
   blocks.push(block("attachments","Daftar lampiran",chunk,"attachments","left"));
  }else if(/^(hormat saya|sincerely|best regards|regards)/i.test(chunk) && chunk.length<80){
   blocks.push(block("signature","Tanda tangan",chunk,"signature",layoutConfig.signatureAlign));
   hasSig=true;
  }else{
   blocks.push(block("paragraph",i===chunks.length-1?"Penutup":`Paragraf ${blocks.length+1}`,chunk,`para-${i+1}`,"justify"));
  }
 });
 if(!hasSig){
  blocks.push(block("signature","Tanda tangan",d.language==="en"?"Sincerely,":"Hormat Saya,","signature",layoutConfig.signatureAlign));
 }
 return {blocks:blocks.slice(0,MAX_BLOCKS),layoutConfig};
}
export function attachmentCount(files:string[],language:"id"|"en"){
 const count=files.filter(f=>f.trim()).length;
 return language==="en"?count+" file"+(count===1?"":"s"):count+" berkas";
}

const regionKeys = [
  "provinceId",
  "provinceName",
  "cityId",
  "birthProvinceId",
  "birthCityId",
  "birthPlace",
  "birthDate",
] as const;
function pickRegions(data?: Partial<Sender> | null): Partial<Sender> {
  if (!data) return {};
  const out: Partial<Sender> = {};
  for (const k of regionKeys) {
    if (typeof data[k] === "string") out[k] = data[k];
  }
  return out;
}

// Old profiles and letters can lack the entire sender map, not just the signature.
export function normalizeSender(
  data?: Partial<Sender> | null,
  account?: { displayName?: string | null; email?: string | null },
): Sender {
  const text = (value: unknown, fallback?: string | null) =>
    typeof value === "string"
      ? value
      : typeof fallback === "string"
        ? fallback
        : "";
  return {
    ...details(data),
    ...pickRegions(data),
    fullName: text(data?.fullName, account?.displayName),
    emailContact: text(data?.emailContact, account?.email),
    city: text(data?.city),
    birthInfo: text(data?.birthInfo),
    address: text(data?.address),
    phone: text(data?.phone),
    education: text(data?.education),
    signatureUrl: text(data?.signatureUrl),
  };
}

const emptyFieldPhrases = {
  jobSource: /\bmelalui[ \t]+\{\{\s*jobSource\s*\}\}/gi,
  placement: /\b(?:untuk[ \t]+)?penempatan(?:[ \t]+di)?[ \t]+\{\{\s*placement\s*\}\}/gi,
  position: /\b(?:(?:untuk[ \t]+)?posisi[ \t]+\{\{\s*position\s*\}\}|for[ \t]+the[ \t]+\{\{\s*position\s*\}\}[ \t]+position\b)/gi,
  companyName: /\b(?:di|at)[ \t]+\{\{\s*companyName\s*\}\}/gi,
} as const;

export function renderTemplateContent(
  templateText: string,
  data: TemplateVariables,
): string {
  let content = templateText;
  if (!data.position.trim()) {
    content = content.replace(
      /\bmengisi[ \t]+posisi[ \t]+\{\{\s*position\s*\}\}/gi,
      "melamar pekerjaan",
    );
  }
  for (const field of Object.keys(emptyFieldPhrases) as (keyof typeof emptyFieldPhrases)[]) {
    if (!data[field].trim()) content = content.replace(emptyFieldPhrases[field], "");
  }
  if (!data.city.trim() || !data.date.trim()) {
    content = content.replace(
      /\{\{\s*city\s*\}\},[ \t]*\{\{\s*date\s*\}\}/g,
      data.date.trim() ? "{{date}}" : "{{city}}",
    );
  }
  return content
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (match: string, key: string) =>
      Object.hasOwn(data, key) ? data[key as keyof TemplateVariables].trim() : match,
    )
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;])/g, "$1")
    .replace(/^[ \t]+|[ \t]+$/gm, "");
}
export function dateInput() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function variables(d: Draft): TemplateVariables {
  const {
    signatureUrl: _,
    provinceId: _p,
    provinceName: _pn,
    cityId: _c,
    birthProvinceId: _bp,
    birthCityId: _bc,
    birthPlace: _bpl,
    birthDate: _bd,
    ...sender
  } = normalizeSender(d.senderSnapshot);
  const en = d.language === "en";
  const files = d.attachments.map((f) => f.trim()).filter(Boolean);
  return {
    ...sender,
    gender:d.gender??sender.gender??"",jobSource:d.jobSource??"",placement:d.placement??"",recipientBranch:d.recipientBranch??"",
    subject:d.subject || (en?"Job Application":"Lamaran Pekerjaan"),attachmentLabel:d.attachmentLabel || attachmentCount(files,d.language),
    jobUrl:d.jobUrl??"",appliedDate:d.appliedDate??"",notes:d.notes??"",
    city: d.city,
    companyName: d.companyName,
    companyAddress: d.companyAddress,
    recipientName: d.recipientName,
    position: d.position,
    date: d.letterDate
      ? new Date(d.letterDate + "T00:00:00").toLocaleDateString(
          en ? "en-US" : "id-ID",
          { dateStyle: "long" },
        )
      : "",
    attachments: files.length
      ? [
          en ? "Attachments:" : "Lampiran:",
          ...files.map((f, i) => i + 1 + ". " + f),
        ].join("\n")
      : "",
  };
}
const fieldNames: Record<keyof TemplateVariables, string> = {
  ...detailLabels,
  fullName: "nama lengkap",
  birthInfo: "tempat dan tanggal lahir",
  education: "pendidikan",
  address: "alamat pengirim",
  emailContact: "email",
  phone: "nomor HP",
  city: "kota",
  companyName: "perusahaan",
  companyAddress: "alamat perusahaan",
  recipientName: "penerima",
  position: "posisi",
  date: "tanggal",
  attachments: "lampiran",
};
export function missingFields(draft: Draft) {
  const values = variables(draft);
  const content=draft.blocks?.length?blockText(draft.blocks):draft.bodyContent;
  const used = new Set(
    Array.from(
      content.matchAll(/\{\{\s*(\w+)\s*\}\}/g),
      (match) => match[1],
    ),
  );
  used.add("fullName");
  const result: string[] = [];
  for (const name of used) {
    if (name === "attachments") continue;
    if (!Object.hasOwn(values, name))
      result.push("variabel tidak dikenal: " + name);
    else if (!values[name as keyof TemplateVariables].trim())
      result.push(fieldNames[name as keyof TemplateVariables]);
  }
  if (!content.trim()) result.push("isi surat");
  return result;
}
export const seeds: TemplateInput[] = [
  {
    title: "Formal Instansi",
    slug: "formal-instansi",
    category: "Formal",
    description:
      "Format resmi untuk instansi pemerintah, BUMN, dan seleksi CPNS.",
    language: "id",
    isActive: true,
    layoutStyle: "classic",
    defaultAttachments: [
      "Daftar riwayat hidup",
      "Fotokopi ijazah dan transkrip nilai",
      "Fotokopi KTP",
    ],
    bodyContent: `{{city}}, {{date}}

Perihal: Lamaran Pekerjaan

Yth. {{recipientName}}
{{companyName}}
{{companyAddress}}

Dengan hormat,

Saya yang bertanda tangan di bawah ini:
Nama: {{fullName}}
Tempat, tanggal lahir: {{birthInfo}}
Pendidikan: {{education}}
Alamat: {{address}}
Nomor HP: {{phone}}
Email: {{emailContact}}

Dengan ini saya mengajukan permohonan untuk mengisi posisi {{position}} di {{companyName}}. Saya bersedia mengikuti seluruh tahapan seleksi sesuai dengan ketentuan yang berlaku.

{{attachments}}

Demikian surat lamaran ini saya sampaikan. Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.

Hormat saya,`,
  },
  {
    title: "Modern Swasta",
    slug: "modern-swasta",
    category: "Modern",
    description:
      "Tampilan bersih untuk perusahaan swasta, industri kreatif, dan startup.",
    language: "id",
    isActive: true,
    layoutStyle: "modern",
    defaultAttachments: ["Curriculum Vitae (CV)", "Portofolio"],
    bodyContent: `{{city}}, {{date}}

Yth. {{recipientName}}
{{companyName}}
{{companyAddress}}

Dengan hormat,

Berdasarkan informasi lowongan pekerjaan yang saya peroleh, saya bermaksud mengajukan lamaran untuk posisi {{position}} di {{companyName}}.

Saya merupakan lulusan {{education}}. Saya terbiasa bekerja secara kolaboratif, mengelola prioritas, dan mencari solusi yang sesuai dengan kebutuhan tim.

Saya berharap mendapat kesempatan untuk menjelaskan lebih lanjut bagaimana pengalaman dan keterampilan saya dapat berkontribusi bagi perusahaan.

{{attachments}}

Atas perhatian dan kesempatan yang diberikan, saya ucapkan terima kasih.

Hormat saya,`,
  },
  {
    title: "English Cover Letter",
    slug: "english-cover-letter",
    category: "English",
    description:
      "Surat berbahasa Inggris untuk posisi internasional dan multinasional.",
    language: "en",
    isActive: true,
    layoutStyle: "minimal",
    defaultAttachments: ["Résumé"],
    bodyContent: `{{city}}, {{date}}

{{recipientName}}
{{companyName}}
{{companyAddress}}

Dear Hiring Team,

I am writing to apply for the {{position}} position at {{companyName}}. My academic background in {{education}} has prepared me to approach complex problems thoughtfully and collaborate across teams.

I would welcome the opportunity to discuss how my experience and skills could support your team's goals. Please feel free to contact me by phone or email to arrange an interview.

{{attachments}}

Thank you for your time and consideration.

Sincerely,`,
  },
  formalTemplate,
];
export function makeDraft(
  t: TemplateInput,
  sender: Partial<Sender> | null | undefined,
  date: string,
): Draft {
  const senderSnapshot = normalizeSender(sender);
  return {
    ...details(senderSnapshot),
    ...(t.blocks?.length?{blocks:t.blocks.map(b=>({...b}))}:{}),
    ...(t.layoutConfig?{layoutConfig:{...t.layoutConfig}}:{}),
    title: t.title,
    companyName: "",
    companyAddress: "",
    recipientName: t.language === "en" ? "Hiring Manager" : "Kepala HRD",
    position: "",
    letterDate: date,
    city: senderSnapshot.city,
    senderSnapshot,
    attachments: [...t.defaultAttachments],
    bodyContent: t.bodyContent,
    layoutStyle: t.layoutStyle,
    status: "draft",
    language: t.language,
  };
}
// Only for the public design catalogue and admin's live example.
export function sample(t: TemplateInput): Draft {
  return {
    ...makeDraft(
      t,
      {
        fullName: "Raka Pratama",
        birthInfo: "Bandung, 8 April 1999",
        address: "Jl. Merdeka No. 12, Bandung",
        education:
          t.language === "en"
            ? "Visual Communication Design"
            : "S1 Desain Komunikasi Visual",
        city: "Bandung",
        phone: "0812 3456 7890",
        emailContact: "raka@example.com",
        signatureUrl: "",
      },
      "2026-05-12",
    ),
    companyName: "PT Kreasi Digital Indonesia",
    companyAddress: "Jl. Jenderal Sudirman No. 25, Jakarta",
    position: "Graphic Designer",
    gender:"Laki-laki",jobSource:"situs karier perusahaan",placement:"Bandung",recipientBranch:"Kantor Cabang Bandung",
  };
}
