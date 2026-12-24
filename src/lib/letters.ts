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
 const contact=[phone,emailContact].filter(Boolean).join(" · ");
 const emailSubject=["Lamaran Pekerjaan",position,company,fullName].filter(Boolean).join(" - ");
 const emailBody=["Yth. "+who+(company?"\n"+company:""),"Dengan hormat,",
 (fullName?"Perkenalkan, saya "+fullName+". ":"")+"Melalui email ini, saya mengajukan lamaran kerja"+role+at+".",
 files.length?"Sebagai bahan pertimbangan, berikut dokumen yang saya lampirkan:\n"+files.map((f,i)=>i+1+". "+f).join("\n"):"",
 "Saya berharap dapat mengikuti proses seleksi selanjutnya. Atas waktu dan perhatian Bapak/Ibu, saya ucapkan terima kasih.",
 ["Hormat saya,",fullName,phone,emailContact].filter(Boolean).join("\n")].filter(Boolean).join("\n\n");
 const whatsapp=["Salam, "+who+".",fullName?"Perkenalkan, saya "+fullName+".":"","Saya ingin mengajukan lamaran"+role+at+".",files.length?"Saya sertakan "+files.join(", ")+" sebagai bahan pertimbangan.":"","Terima kasih atas waktu Bapak/Ibu.",contact].filter(Boolean).join(" ");
 return {emailSubject,emailBody,whatsapp};
}
export function safeJobUrl(value?:string) {
 if(!value?.trim())return "";
 try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)?url.href:""}catch{return ""}
}
