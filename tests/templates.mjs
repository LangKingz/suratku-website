import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PREFERENCES,
  normalizePreferences,
  isTheme,
} from "../src/lib/preferences.ts";
import {
  renderTemplateContent,
  sample,
  makeDraft,
  missingFields,
  normalizeSender,
  seeds,
  variables,
} from "../src/lib/templates.ts";

test("legacy preferences fall back safely and preserve explicit manual save", () => {
  assert.deepEqual(normalizePreferences(), {
    theme: "system",
    defaultFont: "serif",
    defaultFontSize: "md",
    defaultMargin: "normal",
    defaultLanguage: "id",
    autoSave: true,
  });
  assert.deepEqual(
    normalizePreferences({
      theme: "bad",
      autoSave: "false",
      defaultMargin: "0mm",
    }),
    DEFAULT_PREFERENCES,
  );
  const saved = {
    ...DEFAULT_PREFERENCES,
    theme: "dark",
    defaultFont: "sans",
    defaultFontSize: "lg",
    defaultMargin: "wide",
    defaultLanguage: "en",
    autoSave: false,
  };
  assert.deepEqual(normalizePreferences(saved), saved);
  assert.equal(isTheme("system"), true);
  assert.equal(isTheme("untrusted"), false);
});

test("profiles without defaultData still provide a complete editable sender", () => {
  const account = { displayName: "Dina", email: "dina@example.com" };
  for (const data of [undefined, null, {}]) {
    assert.deepEqual(normalizeSender(data, account), {
      fullName: "Dina",
      emailContact: "dina@example.com",
      phone: "",
      city: "",
      education: "",
      address: "",
      birthInfo: "",
      signatureUrl: "",
    });
  }
  const partial = normalizeSender(
    { fullName: "Nama pilihan", emailContact: "", signatureUrl: null },
    account,
  );
  assert.equal(partial.fullName, "Nama pilihan");
  assert.equal(partial.emailContact, "");
  assert.equal(partial.signatureUrl, "");
  assert.equal(
    normalizeSender({ signatureUrl: "signatures/id/abc" }).signatureUrl,
    "signatures/id/abc",
  );
});

test("missing sender snapshots never break the preview or expose a signature", () => {
  const draft = makeDraft(seeds[1], undefined, "2026-12-24");
  assert.equal(draft.senderSnapshot.signatureUrl, "");
  for (const senderSnapshot of [undefined, null, { phone: 123 }]) {
    const legacy = { ...draft, senderSnapshot };
    assert.ok(missingFields(legacy).includes("nama lengkap"));
    assert.equal(variables(legacy).phone, "");
    assert.equal(Object.hasOwn(variables(legacy), "signatureUrl"), false);
  }
});

test("replaces repeated variables literally without evaluating nested or inherited names", () => {
  const data = variables(sample(seeds[0]));
  data.fullName = "$& {{companyName}} <b>Name</b>";
  assert.equal(
    renderTemplateContent(
      "{{fullName}} / {{ fullName }} / {{toString}} / {{unknown}}",
      data,
    ),
    data.fullName + " / " + data.fullName + " / {{toString}} / {{unknown}}",
  );
});
test("all catalogue variables resolve and attachments follow language/order", () => {
  for (const t of seeds) {
    const draft = sample(t);
    draft.attachments = ["CV", "", "A", "B"];
    const vars = variables(draft);
    assert.equal(
      vars.attachments,
      (t.language === "en" ? "Attachments:" : "Lampiran:") +
        "\n1. CV\n2. A\n3. B",
    );
    assert.ok(!renderTemplateContent(t.bodyContent, vars).includes("{{"));
    draft.attachments = [];
    assert.equal(variables(draft).attachments, "");
  }
});
test("blank fields and unknown variables are flagged, empty attachments are optional", () => {
  const d = sample(seeds[1]);
  d.attachments = [];
  assert.deepEqual(missingFields(d), []);
  d.companyName = "";
  d.bodyContent += " {{typo}}";
  assert.deepEqual(missingFields(d), [
    "perusahaan",
    "variabel tidak dikenal: typo",
  ]);
});
test("new letters take independent copies of personal data and attachments", () => {
  const t = seeds[1];
  const sender = sample(t).senderSnapshot;
  const draft = makeDraft(t, sender, "2026-12-24");
  sender.fullName = "Changed";
  draft.attachments.length = 0;
  assert.notEqual(draft.senderSnapshot.fullName, sender.fullName);
  assert.ok(t.defaultAttachments.length);
  assert.equal(draft.status, "draft");
  assert.equal(draft.companyName, "");
});
