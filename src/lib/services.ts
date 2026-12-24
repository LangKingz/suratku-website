import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  writeBatch,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentSnapshot,
} from "firebase/firestore";
import { deleteObject, getBlob, ref, uploadBytes } from "firebase/storage";
import { COLLECTIONS } from "./collections";
import { auth, db, required, storage } from "./firebase";
import { templateSchema } from "./template-json";
import { dateInput, formalTemplate, makeDraft, normalizeSender, seeds } from "./templates";
import type {
  Draft,
  JobApplication,
  LetterTemplate,
  Role,
  Sender,
  TemplateInput,
  Snippet,SnippetInput,TrackerUpdate,ReapplyInput,
  UserPreferences,
  UserProfile,
} from "./types";

const database = () => required(db);
const uid = () => required(required(auth).currentUser).uid;
const profiles = () => collection(database(), COLLECTIONS.USERS);
const templates = () => collection(database(), "templates");
const snippets=()=>collection(database(),COLLECTIONS.SNIPPETS);
const letters = () => collection(database(), "applications");
const dates = () => ({
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});
function read<T>(snapshot: DocumentSnapshot): T {
  if (!snapshot.exists()) throw new Error("Data tidak ditemukan.");
  return snapshot.data({ serverTimestamps: "estimate" }) as T;
}
function withId<T>(snapshot: DocumentSnapshot): T {
  return { ...read<T>(snapshot), id: snapshot.id };
}

function readProfile(snapshot: DocumentSnapshot): UserProfile {
  const profile = read<UserProfile>(snapshot);
  return {
    ...profile,
    uid: snapshot.id,
    photoURL: profile.photoURL ?? "",
    defaultData: normalizeSender(profile.defaultData, profile),
  };
}

function readApplication(snapshot: DocumentSnapshot): JobApplication {
  const letter = withId<JobApplication>(snapshot);
  return { ...letter, senderSnapshot: normalizeSender(letter.senderSnapshot) };
}

export async function ensureProfile(user: User) {
  const ref = doc(profiles(), user.uid);
  await runTransaction(database(), async (tx) => {
    if ((await tx.get(ref)).exists()) return;
    const { uid, email, displayName, photoURL } = user;
    const profile = {
      uid,
      email: email ?? "",
      displayName: displayName ?? "",
      photoURL: photoURL ?? "",
      role: "user",
      defaultData: normalizeSender(undefined, user),
    } satisfies Omit<UserProfile, "createdAt" | "updatedAt">;
    tx.set(ref, { ...profile, ...dates() });
  });
}
export function watchProfile(
  id: string,
  onChange: (p: UserProfile) => void,
  onError: () => void,
) {
  return onSnapshot(
    doc(profiles(), id),
    (s) => (s.exists() ? onChange(readProfile(s)) : onError()),
    onError,
  );
}
export async function getUserProfile(id: string) {
  return readProfile(await getDoc(doc(profiles(), id)));
}
export async function updateUserProfile(id: string, defaultData: Sender) {
  await updateDoc(doc(profiles(), id), {
    defaultData,
    updatedAt: serverTimestamp(),
  });
}

export async function initializePreferences(
  id: string,
  preferences: UserPreferences,
) {
  const ref = doc(profiles(), id);
  // Two tabs can observe a legacy profile before either finishes initialization.
  await runTransaction(database(), async (tx) => {
    const current = await tx.get(ref);
    if (current.exists() && current.get("preferences") == null) {
      tx.update(ref, { preferences, updatedAt: serverTimestamp() });
    }
  });
}

export async function updatePreferences(preferences: UserPreferences) {
  await updateDoc(doc(profiles(), uid()), {
    preferences,
    updatedAt: serverTimestamp(),
  });
}
export function validateSignature(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 2097152 ||
    file.size === 0
  )
    throw new Error("Gunakan PNG, JPG, atau WEBP maksimal 2 MB.");
}
export async function uploadSignature(id: string, file: File) {
  validateSignature(file);
  const fileRef = ref(
    required(storage),
    "signatures/" + id + "/" + crypto.randomUUID(),
  );
  await uploadBytes(fileRef, file, {
    contentType: file.type,
    cacheControl: "private, no-store",
  });
  return fileRef.fullPath;
}
export async function deleteSignature(path: string) {
  try {
    await deleteObject(ref(required(storage), path));
  } catch (error) {
    if (!(
      error instanceof Error &&
      "code" in error &&
      error.code === "storage/object-not-found"
    ))
      throw error;
  }
}
export function readSignature(path: string) {
  return getBlob(ref(required(storage), path), 2097152);
}

export async function getActiveTemplates() {
  return (
    await getDocs(query(templates(), where("isActive", "==", true)))
  ).docs.map(withId<LetterTemplate>);
}
export async function getAllTemplates() {
  return (await getDocs(templates())).docs.map(withId<LetterTemplate>);
}
export async function getTemplateById(id: string) {
  return withId<LetterTemplate>(await getDoc(doc(templates(), id)));
}
export async function createTemplate(data: TemplateInput) {
  return (await addDoc(templates(), { ...data, createdBy: uid(), ...dates() }))
    .id;
}
export async function updateTemplate(id: string, data: Partial<TemplateInput>) {
  await updateDoc(doc(templates(), id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}
export async function deleteTemplate(id: string) {
  await deleteDoc(doc(templates(), id));
}
export async function seedTemplates() {
  const existing=await getAllTemplates();
  const items=existing.length?existing.some(t=>t.slug===formalTemplate.slug)?[]:[formalTemplate]:seeds;
  if(!items.length)return false;
  const refs=items.map(t=>doc(templates(),t.slug));
  return runTransaction(database(), async (tx) => {
    if ((await Promise.all(refs.map((r) => tx.get(r)))).some((s) => s.exists()))
      return false;
    refs.forEach((r, i) =>
      tx.set(r, { ...items[i], createdBy: uid(), ...dates() }),
    );
    return true;
  });
}
export async function importTemplates(input:TemplateInput[],overwrite:boolean){
 const all=await getAllTemplates();
 const existing=new Map(all.map(t=>[t.slug,t]));
 const seen=new Set<string>();
 const items=input.map(t=>templateSchema.parse(t)).filter(t=>{
 if(seen.has(t.slug)||(!overwrite&&existing.has(t.slug)))return false;
 seen.add(t.slug);return true;
 });
 let added=0,changed=0;
 for(let index=0;index<items.length;index+=50){
 const batch=writeBatch(database());
 for(const item of items.slice(index,index+50)){
 const old=existing.get(item.slug);
 if(old){
 batch.set(doc(templates(),old.id),{...item,createdBy:old.createdBy,createdAt:old.createdAt,updatedAt:serverTimestamp()});changed++;
 }else{
 batch.set(doc(templates()),{...item,createdBy:uid(),...dates()});added++;
 }
 }
 await batch.commit();
 }
 return {added,changed,skipped:input.length-items.length};
}

export async function getUserApplications() {
  const result = await getDocs(query(letters(), where("userId", "==", uid())));
  return result.docs
    .map(readApplication)
    .sort((a, b) => b.updatedAt.toMillis() - a.updatedAt.toMillis());
}
export async function getApplicationById(id: string) {
  const data = readApplication(await getDoc(doc(letters(), id)));
  if (data.userId !== uid()) throw new Error("Surat ini bukan milik Anda.");
  return data;
}
export async function createApplicationFromTemplate(templateId: string) {
  const userId = uid();
  const [template, profile] = await Promise.all([
    getTemplateById(templateId),
    getUserProfile(userId),
  ]);
  if (!template.isActive) throw new Error("Template sudah tidak aktif.");
  const draft = makeDraft(template, profile.defaultData, dateInput());
  return (await addDoc(letters(), { ...draft, userId, templateId, ...dates() }))
    .id;
}
export async function updateApplication(id: string, data: Draft) {
  await updateDoc(doc(letters(), id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}
export async function updateTracker(id:string,data:TrackerUpdate){
 await updateDoc(doc(letters(),id),{...data,updatedAt:serverTimestamp()});
}
export async function duplicateApplication(id: string, target?:ReapplyInput) {
  const { id: _, ...old } = await getApplicationById(id);
  return (
    await addDoc(letters(), {
      ...old,
      ...(target?{...target,companyAddress:"",recipientBranch:"",jobUrl:"",notes:"",appliedDate:"",letterDate:dateInput()}:{}),
      title: (target?target.position+" — "+target.companyName:"Salinan " + old.title).slice(0, 160),
      status: "draft",
      ...dates(),
    })
  ).id;
}
export async function deleteApplication(id: string) {
  await deleteDoc(doc(letters(), id));
}
export async function getSnippets(){
 const result=await getDocs(query(snippets(),where("userId","==",uid())));
 return result.docs.map(withId<Snippet>).sort((a,b)=>a.title.localeCompare(b.title,"id"));
}
export async function saveSnippet(data:SnippetInput,id?:string){
 if(id) await updateDoc(doc(snippets(),id),{...data,updatedAt:serverTimestamp()});
 else await addDoc(snippets(),{...data,userId:uid(),...dates()});
}
export async function deleteSnippet(id:string){await deleteDoc(doc(snippets(),id))}
export async function getAllUsers() {
  return (await getDocs(profiles())).docs.map(readProfile);
}
export async function updateUserRole(id: string, role: Role) {
  if (id === uid()) throw new Error("Anda tidak dapat mengubah peran sendiri.");
  await updateDoc(doc(profiles(), id), { role, updatedAt: serverTimestamp() });
}
export async function getAdminStats() {
  const [users, all, active, applications] = await Promise.all(
    [
      profiles(),
      templates(),
      query(templates(), where("isActive", "==", true)),
      letters(),
    ].map(async (q) => (await getCountFromServer(q)).data().count),
  );
  return { users, active, inactive: all - active, applications };
}
