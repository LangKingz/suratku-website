import type { Timestamp } from "firebase/firestore";

export interface ApplicationDetails {
 gender?:string; jobSource?:string; placement?:string; subject?:string; attachmentLabel?:string;
 recipientBranch?:string; jobUrl?:string; appliedDate?:string; notes?:string;
}
export interface Sender extends ApplicationDetails {
  fullName: string;
  birthInfo: string;
  address: string;
  phone: string;
  emailContact: string;
  education: string;
  city: string;
  signatureUrl: string;
  provinceId?: string;
  provinceName?: string;
  cityId?: string;
  birthProvinceId?: string;
  birthCityId?: string;
  birthPlace?: string;
  birthDate?: string;
}
interface Dates {
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
export type Role = "user" | "admin";
export interface UserPreferences {
  theme: "light" | "dark" | "system";
  defaultFont: "sans" | "serif";
  defaultFontSize: "sm" | "md" | "lg";
  defaultMargin: "compact" | "normal" | "wide";
  defaultLanguage: "id" | "en";
  autoSave: boolean;
}
export interface UserProfile extends Dates {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: Role;
  defaultData: Sender;
  preferences?: UserPreferences;
}
export type LayoutStyle = "classic" | "modern" | "minimal" | "formal-id";
export interface TemplateLayoutConfig {
 fontFamily:"sans"|"serif";fontSizePt:number;lineHeight:number;
 marginTopMm:number;marginRightMm:number;marginBottomMm:number;marginLeftMm:number;
 attachmentColumns:1|2;signatureAlign:"left"|"right";showSignatureContact:boolean;
 signatureHeightPx?:number;
}
export interface LetterBlock {
 id:string; type:"date_city"|"subject_meta"|"recipient"|"salutation"|"paragraph"|"biodata"|"attachments"|"closing"|"signature";
 label:string;visible:boolean;content:string;align:"left"|"center"|"right"|"justify";
 spaceTopPx:number;spaceBottomPx:number;bold:boolean;
}
export interface BlockDocument {blocks?:LetterBlock[]; layoutConfig?:TemplateLayoutConfig}
export type ApplicationStatus = keyof typeof statusLabels;
export interface Snippet extends Dates {
 id:string; userId:string; title:string; category:"pembuka"|"pengalaman"|"penutup"|"lainnya";content:string;
}
export type SnippetInput=Pick<Snippet,"title"|"category"|"content">;
export type TrackerUpdate=Pick<JobApplication,"status"|"jobUrl"|"appliedDate"|"notes">;
export type ReapplyInput=Pick<JobApplication,"companyName"|"position"|"placement"|"recipientName"|"jobSource">;
export interface LetterTemplate extends Dates, BlockDocument {
  id: string;
  title: string;
  slug: string;
  category: "Formal" | "Modern" | "English" | (string & {});
  description: string;
  language: "id" | "en";
  isActive: boolean;
  layoutStyle: LayoutStyle;
  bodyContent: string;
  defaultAttachments: string[];
  createdBy: string;
}
export type TemplateInput = Omit<
  LetterTemplate,
  keyof Dates | "id" | "createdBy"
>;
export interface JobApplication extends Dates, BlockDocument, ApplicationDetails {
  id: string;
  userId: string;
  templateId: string;
  title: string;
  companyName: string;
  recipientName: string;
  companyAddress: string;
  position: string;
  letterDate: string;
  city: string;
  senderSnapshot: Sender;
  attachments: string[];
  bodyContent: string;
  layoutStyle: LayoutStyle;
  status: ApplicationStatus;
  customAttachments?: string[];
  language: LetterTemplate["language"];
}
export type Draft = Omit<
  JobApplication,
  keyof Dates | "id" | "userId" | "templateId"
>;
export type RegionMetaKeys =
  | "provinceId"
  | "provinceName"
  | "cityId"
  | "birthProvinceId"
  | "birthCityId"
  | "birthPlace"
  | "birthDate";
export type TemplateVariables = Required<
  Omit<Sender, "signatureUrl" | RegionMetaKeys>
> &
  Pick<
    Draft,
    "companyName" | "recipientName" | "companyAddress" | "position"
  > & { date: string; attachments: string };
export const statusLabels = {
  draft: "Draft",
  ready: "Siap",
  sent: "Terkirim",
 test:"Tes",interview:"Interview",accepted:"Diterima",rejected:"Ditolak",
} as const;
export const layoutLabels = {
  "formal-id":"Formal Indonesia",
 classic: "Klasik",
  modern: "Modern",
  minimal: "Minimalis",
} as const;
