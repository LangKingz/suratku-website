import {z} from "zod";
import type {LetterTemplate,TemplateInput,LetterBlock,TemplateLayoutConfig} from "./types";

const title=z.string().trim().min(1).max(160);
const short=z.string().max(2000);
const space=z.number().min(0).max(48);
const margin=z.number().min(10).max(30);
const layoutSchema=z.strictObject({
 fontFamily:z.enum(["sans","serif"]),fontSizePt:z.number().min(9).max(12),lineHeight:z.number().min(1.2).max(1.8),
 marginTopMm:margin,marginRightMm:margin,marginBottomMm:margin,marginLeftMm:margin,
 attachmentColumns:z.union([z.literal(1),z.literal(2)]),signatureAlign:z.enum(["left","right"]),showSignatureContact:z.boolean(),
 signatureHeightPx:z.number().min(40).max(100).optional()
}) satisfies z.ZodType<TemplateLayoutConfig>;
const blockSchema=z.strictObject({
 id:title,type:z.enum(["date_city","subject_meta","recipient","salutation","paragraph","biodata","attachments","closing","signature"]),
 label:title,visible:z.boolean(),content:z.string().max(20000),align:z.enum(["left","center","right","justify"]),
 spaceTopPx:space,spaceBottomPx:space,bold:z.boolean()
}) satisfies z.ZodType<LetterBlock>;
export const templateSchema=z.strictObject({
 title,slug:z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/,"Gunakan huruf kecil, angka, dan tanda hubung.").max(2000),
 category:short.trim().min(1),description:short,language:z.enum(["id","en"]),isActive:z.boolean(),
 layoutStyle:z.enum(["classic","modern","minimal","formal-id"]),
 bodyContent:z.string().max(20000).default(""),defaultAttachments:z.array(short).max(12),
 layoutConfig:layoutSchema.optional(),blocks:z.array(blockSchema).min(1).max(14).optional()
}).superRefine((t,ctx)=>{
 if(!t.blocks && !t.bodyContent.trim())ctx.addIssue({code:"custom",message:"Isi surat atau blok wajib tersedia."});
 if(t.blocks){
 if(new Set(t.blocks.map(b=>b.id)).size!==t.blocks.length)ctx.addIssue({code:"custom",message:"ID blok harus unik."});
 if(!t.blocks.some(b=>b.visible))ctx.addIssue({code:"custom",message:"Tampilkan setidaknya satu blok."});
 if(t.blocks.map(b=>b.content).join("\n\n").length>20000)ctx.addIssue({code:"custom",message:"Total isi blok maksimal 20.000 karakter."});
 }
});
export function payload({id:_,createdAt:_c,updatedAt:_u,createdBy:_b,...value}:LetterTemplate):TemplateInput{return value}
export function exportJSON(list:LetterTemplate[]){
 return JSON.stringify({schemaVersion:1,exportedAt:new Date().toISOString(),templates:list.map(payload)},null,2);
}
const envelope=z.strictObject({schemaVersion:z.literal(1),exportedAt:z.string().min(1),templates:z.array(z.unknown()).min(1)});
export type ImportRow={title:string;error:string;value?:TemplateInput};
export function parseImport(raw:string):ImportRow[]{
 let input:unknown;
 try{input=JSON.parse(raw)}catch{throw new Error("JSON tidak dapat dibaca. Periksa kembali sintaksnya.")}
 const bundle=envelope.safeParse(input);
 if(!bundle.success)throw new Error("Gunakan berkas ekspor Suratku versi 1 dengan daftar template.");
 const seen=new Set<string>();
 return bundle.data.templates.map((item,i)=>{
 const result=templateSchema.safeParse(item);
 const name="Template "+(i+1);
 if(!result.success) { const issue=result.error.issues[0];return {title:name,error:[issue.path.join("."),issue.message].filter(Boolean).join(": ")} }
 const t=result.data;
 if(seen.has(t.slug))return {title:t.title,error:"Slug berulang dalam berkas: "+t.slug};
 seen.add(t.slug);
 return {title:t.title,value:t,error:""};
 });
}
