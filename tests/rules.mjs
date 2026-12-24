import { test, before, after } from "node:test";
import { readFile } from "node:fs/promises";
import {
  assertSucceeds as allow,
  assertFails as deny,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  setLogLevel,
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  deleteDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getMetadata, deleteObject } from "firebase/storage";

import { formalTemplate,makeDraft,normalizeSender,block } from "../src/lib/templates.ts";
import { COLLECTIONS } from "../src/lib/collections.ts";
import { DEFAULT_PREFERENCES } from "../src/lib/preferences.ts";

const profilePath = (uid) => `${COLLECTIONS.USERS}/${uid}`;
let env, alice, bob, admin, guest;
const person = (id, provider = "google.com") =>
  env.authenticatedContext(id, {
    email: id + "@example.com",
    firebase: { sign_in_provider: provider, identities: {} },
  });
const sender = {
  fullName: "Test",
  birthInfo: "",
  address: "",
  phone: "",
  emailContact: "",
  education: "",
  city: "",
  signatureUrl: "",
};
const times = () => ({
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});
const profile = (uid, role = "user") => ({
  uid,
  email: uid + "@example.com",
  displayName: uid,
  photoURL: "",
  role,
  defaultData: sender,
  ...times(),
});
const base = {
  title: "Test",
  bodyContent: "{{fullName}}",
  language: "id",
  layoutStyle: "modern",
};
const template = {
  ...base,
  slug: "test",
  category: "Formal",
  description: "Test",
  isActive: true,
  defaultAttachments: ["CV"],
  createdBy: "admin",
};
const letter = {
  ...base,
  userId: "alice",
  templateId: "t",
  companyName: "",
  recipientName: "",
  companyAddress: "",
  position: "",
  letterDate: "2026-12-24",
  city: "",
  senderSnapshot: sender,
  attachments: ["CV"],
  status: "draft",
};
const path = (ctx, key) => doc(ctx.firestore(), key);
const update = (ctx, key, data) =>
  updateDoc(path(ctx, key), { ...data, updatedAt: serverTimestamp() });
before(async () => {
  setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-suratku-rules",
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: await readFile("firestore.rules", "utf8"),
    },
    storage: {
      host: "127.0.0.1",
      port: 9199,
      rules: await readFile("storage.rules", "utf8"),
    },
  });
  await env.clearFirestore();
  [alice, bob, admin, guest] = [
    person("alice"),
    person("bob"),
    person("admin"),
    env.unauthenticatedContext(),
  ];
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(path(c, profilePath("admin")), profile("admin", "admin"));
    await setDoc(path(c, profilePath("bob")), profile("bob"));
  });
});
after(async () => {
  await env?.cleanup();
});
test("Google only; no self promotion, self demotion, or foreign profile edits", async () => {
  await deny(
    setDoc(
      path(person("password", "password"), profilePath("password")),
      profile("password"),
    ),
  );
  await deny(
    setDoc(path(alice, profilePath("alice")), profile("alice", "admin")),
  );
  await allow(setDoc(path(alice, profilePath("alice")), profile("alice")));
  await allow(
    update(alice, profilePath("alice"), {
      defaultData: { ...sender, signatureUrl: "signatures/alice/abc-123" },
    }),
  );
  await deny(
    update(alice, profilePath("alice"), {
      defaultData: { ...sender, signatureUrl: "signatures/bob/abc-123" },
    }),
  );
  await deny(update(alice, profilePath("alice"), { role: "admin" }));
  await deny(update(alice, profilePath("bob"), { defaultData: sender }));
  await deny(getDoc(path(alice, profilePath("bob"))));
  await deny(getDocs(collection(alice.firestore(), COLLECTIONS.USERS)));
  await allow(getDocs(collection(admin.firestore(), COLLECTIONS.USERS)));
  await deny(update(admin, profilePath("admin"), { role: "user" }));
  await allow(update(admin, profilePath("bob"), { role: "admin" }));
  await allow(update(admin, profilePath("bob"), { role: "user" }));
  await deny(update(admin, profilePath("alice"), { defaultData: sender }));
});
test("only owners can persist complete, valid preferences without changing roles", async () => {
  const owner = person("settings");
  const key = profilePath("settings");
  const preferences = {
    ...DEFAULT_PREFERENCES,
    theme: "dark",
    defaultFont: "sans",
    defaultFontSize: "lg",
    defaultMargin: "wide",
    defaultLanguage: "en",
    autoSave: false,
  };
  await deny(
    setDoc(path(owner, key), {
      ...profile("settings"),
      preferences: { ...preferences, autoSave: 0 },
    }),
  );
  await allow(
    setDoc(path(owner, key), {
      ...profile("settings"),
      preferences: DEFAULT_PREFERENCES,
    }),
  );
  await allow(update(owner, key, { preferences }));
  await deny(update(admin, key, { preferences: DEFAULT_PREFERENCES }));
  await deny(update(bob, key, { preferences: DEFAULT_PREFERENCES }));
  await deny(update(guest, key, { preferences: DEFAULT_PREFERENCES }));
  await deny(update(owner, key, { preferences, role: "admin" }));
  for (const invalid of [
    { theme: "blue" },
    { defaultFont: "css" },
    { defaultFontSize: 99 },
    { defaultMargin: "0" },
    { defaultLanguage: "xx" },
    { autoSave: "false" },
    { role: "admin" },
  ]) {
    await deny(
      update(owner, key, { preferences: { ...preferences, ...invalid } }),
    );
  }
  await deny(update(owner, key, { preferences: { theme: "dark" } }));
  await allow(
    update(owner, key, { defaultData: { ...sender, city: "Malang" } }),
  );
  await allow(update(owner, key, { preferences: DEFAULT_PREFERENCES }));
});

test("only admin manages templates; only active designs are public", async () => {
  const key = "templates/t";
  await deny(
    setDoc(path(alice, key), { ...template, createdBy: "alice", ...times() }),
  );
  await allow(setDoc(path(admin, key), { ...template, ...times() }));
  await allow(
    getDocs(
      query(
        collection(guest.firestore(), "templates"),
        where("isActive", "==", true),
      ),
    ),
  );
  await allow(getDoc(path(guest, key)));
  await deny(update(bob, key, { isActive: false }));
  await allow(update(admin, key, { isActive: false }));
  await deny(getDoc(path(guest, key)));
  await deny(getDoc(path(bob, key)));
  await allow(getDoc(path(admin, key)));
  await deny(deleteDoc(path(alice, key)));
  await allow(deleteDoc(path(admin, key)));
});
test("letters stay with their owner, including updates; admin can only read others", async () => {
  const key = "applications/a";
  await deny(setDoc(path(bob, key), { ...letter, ...times() }));
  await deny(
    setDoc(path(alice, key), { ...letter, status: "bad", ...times() }),
  );
  await allow(setDoc(path(alice, key), { ...letter, ...times() }));
  await allow(
    getDocs(
      query(
        collection(alice.firestore(), "applications"),
        where("userId", "==", "alice"),
      ),
    ),
  );
  await deny(getDocs(collection(alice.firestore(), "applications")));
  await deny(getDoc(path(bob, key)));
  await deny(getDoc(path(guest, key)));
  await allow(getDoc(path(admin, key)));
  await deny(update(admin, key, { title: "Changed" }));
  await deny(update(alice, key, { userId: "bob" }));
  await deny(update(bob, key, { userId: "bob" }));
  await deny(update(alice, key, { attachments: [1] }));
  await deny(update(alice, key, { attachments: Array(13).fill("CV") }));
  await allow(
    update(alice, key, { attachments: Array(12).fill("CV"), status: "sent" }),
  );
  await deny(deleteDoc(path(admin, key)));
  await allow(deleteDoc(path(alice, key)));
});
test("formal layout, extended tracker, invalid blocks and edge limits",async()=>{
 const key="templates/standard";
 const data={...formalTemplate,createdBy:"admin",...times()};
 await allow(setDoc(path(admin,key),data));
 await deny(update(admin,key,{layoutConfig:{...data.layoutConfig,fontSizePt:30}}));
 await deny(update(admin,key,{blocks:Array(15).fill(data.blocks[0])}));
 const full=[...data.blocks,...Array.from({length:4},(_,i)=>block("paragraph","Extra","test","extra"+i))];
 await allow(update(admin,key,{blocks:full}));
 const app={...makeDraft(formalTemplate,normalizeSender({...sender,gender:"Perempuan"}),"2026-12-24"),userId:"alice",templateId:"standard",status:"interview",placement:"Solo",appliedDate:"2026-12-24",customAttachments:["File"],...times()};
 await allow(setDoc(path(alice,"applications/formal"),app));
 await allow(update(alice,"applications/formal",{blocks:full,status:"accepted"}));
 await deny(update(alice,"applications/formal",{notes:123}));
 await deny(update(bob,"applications/formal",{status:"rejected"}));
});
test("snippets are private even from admin; titles, category and ownership are checked",async()=>{
 const key=COLLECTIONS.SNIPPETS+"/intro";
 const data={title:"Pembuka",category:"pembuka",content:"Dengan hormat,",userId:"alice",...times()};
 await deny(setDoc(path(bob,key),data));
 await allow(setDoc(path(alice,key),data));
 await allow(getDocs(query(collection(alice.firestore(),COLLECTIONS.SNIPPETS),where("userId","==","alice"))));
 await deny(getDoc(path(bob,key)));await deny(getDoc(path(admin,key)));
 await deny(update(alice,key,{userId:"bob"}));await deny(update(alice,key,{category:"unknown"}));
 await allow(update(alice,key,{content:"Teks baru"}));await deny(deleteDoc(path(bob,key)));await allow(deleteDoc(path(alice,key)));
});
test("signature reads, uploads, deletion, MIME and 2 MiB limit", async () => {
  const file = (c) =>
    ref(
      c.storage("gs://demo-suratku-rules.appspot.com"),
      "signatures/alice/abc",
    );
  const upload = (ctx, type = "image/png", size = 10) =>
    uploadBytes(file(ctx), new Uint8Array(size), { contentType: type });
  await deny(upload(bob));
  await deny(upload(guest));
  await deny(upload(alice, "image/svg+xml"));
  await deny(upload(alice, "image/png", 2097153));
  await allow(upload(alice, "image/png", 2097152));
  await allow(upload(alice, "image/jpeg"));
  await allow(upload(alice, "image/webp"));
  await allow(getMetadata(file(alice)));
  await deny(getMetadata(file(admin)));
  await deny(getMetadata(file(bob)));
  await deny(deleteObject(file(bob)));
  await allow(deleteObject(file(alice)));
});
