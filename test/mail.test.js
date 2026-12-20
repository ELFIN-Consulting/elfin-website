import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildChecklistMessage,
  buildMessage,
  buildRegistrationConfirmation,
  eventReplyTo,
  buildRegistrationNotification,
  mailConfig,
  registrationsCsv,
  sendSubmission,
} from "../src/mail.js";
import { EVENTS } from "../src/events.js";

test("ohne vollständige Einstellungen wird nichts versendet", async () => {
  const env = { FORM_RECIPIENT: "a@example.com" };
  assert.deepEqual(mailConfig(env).ok, false);
  assert.ok(mailConfig(env).missing.includes("M365_CLIENT_SECRET"));
  assert.equal(
    await sendSubmission({ form: "kontakt", page: "/", fields: {} }, env),
    false,
  );
});

test("Mail: Klartext, Antwort an die einsendende Person, mehrere Empfänger", () => {
  const msg = buildMessage(
    {
      at: "2026-10-09T10:00:00.000Z",
      form: "kontakt",
      page: "/contact/",
      lang: "en",
      fields: {
        Name: "Erika <b>",
        "E-mail address": "erika@example.com",
        Message: "Hallo",
      },
    },
    ["a@elfin.works", "b@elfin.works"],
  );
  assert.equal(msg.subject, "[Website] Kontaktformular");
  assert.equal(msg.body.contentType, "Text");
  assert.match(msg.body.content, /Message:\nHallo/);
  assert.match(msg.body.content, /https:\/\/elfin-consulting\.com\/contact\//);
  assert.deepEqual(msg.replyTo, [
    { emailAddress: { address: "erika@example.com" } },
  ]);
  assert.equal(msg.toRecipients.length, 2);
});

test("Checkliste: PDF im Anhang, an die anfordernde Person, Antwort an ELFIN", async () => {
  const pdf = Buffer.from("%PDF-1.7\n% Test\n");
  const msg = buildChecklistMessage(
    { name: "Erika\nMuster", email: "erika@example.com", lang: "de" },
    ["service@elfin.works"],
    pdf,
  );
  assert.match(msg.subject, /EcoVadis/);
  assert.match(msg.body.content, /^Guten Tag Erika Muster,/);
  assert.deepEqual(msg.toRecipients, [
    { emailAddress: { address: "erika@example.com" } },
  ]);
  assert.deepEqual(msg.replyTo, [
    { emailAddress: { address: "service@elfin.works" } },
  ]);
  assert.equal(msg.attachments[0].contentType, "application/pdf");
  assert.equal(
    Buffer.from(msg.attachments[0].contentBytes, "base64").length,
    pdf.length,
  );
});

const reg = (over = {}) => ({
  at: "2026-12-20T10:00:00.000Z",
  form: "handprint-workshop-2027",
  page: "/focus/handprint-workshop/",
  lang: "en",
  fields: {
    "First name": "Erika",
    "Last name": "Muster",
    Email: "erika@example.com",
    Company: "=HYPERLINK(1)",
    Role: 'Head of "Sales"',
    Industry: "Food",
    "Why join": "Line one\nline two",
    "Consent registration": "yes",
    "Consent follow-up contact": "no",
  },
  ...over,
});

test("EVENT_RECIPIENT ersetzt FORM_RECIPIENT nur für Anmeldungen", () => {
  const base = {
    M365_TENANT_ID: "t",
    M365_CLIENT_ID: "c",
    M365_CLIENT_SECRET: "s",
    MAIL_FROM: "website@elfin.works",
    FORM_RECIPIENT: "service@example.com",
  };
  assert.deepEqual(mailConfig(base).eventTo, ["service@example.com"]);
  const cfg = mailConfig({ ...base, EVENT_RECIPIENT: "events@example.com" });
  assert.deepEqual(cfg.to, ["service@example.com"]);
  assert.deepEqual(cfg.eventTo, ["events@example.com"]);
  const many = mailConfig({
    ...base,
    EVENT_RECIPIENT: "events@example.com, a@example.com,b@example.com",
  });
  assert.deepEqual(many.eventTo, [
    "events@example.com",
    "a@example.com",
    "b@example.com",
  ]);
  assert.deepEqual(eventReplyTo(many), ["events@example.com"]);
});

test("Anmeldung: Mail ans Team mit CSV aller Anmeldungen, Antwort an die Person", () => {
  const all = [reg(), reg({ lang: "de" })];
  const msg = buildRegistrationNotification(all[1], all, [
    "events@example.com",
  ]);
  assert.match(
    msg.subject,
    /Workshop registration: =HYPERLINK\(1\) \(2 in total\)/,
  );
  assert.deepEqual(msg.replyTo, [
    { emailAddress: { address: "erika@example.com" } },
  ]);
  assert.deepEqual(msg.toRecipients, [
    { emailAddress: { address: "events@example.com" } },
  ]);
  const csv = Buffer.from(msg.attachments[0].contentBytes, "base64").toString(
    "utf8",
  );
  assert.equal(
    msg.attachments[0].name,
    "handprint-workshop-2027-registrations.csv",
  );
  assert.equal(csv, registrationsCsv(all));
});

test("CSV: BOM, Semikolon, Anführungszeichen, keine Formeln, keine Zeilenumbrüche in Zellen", () => {
  const csv = registrationsCsv([reg()]);
  assert.ok(csv.startsWith('\ufeff"Received";"Language";"First name"'));
  const [, row] = csv.slice(1).trim().split("\r\n");
  assert.match(row, /"'=HYPERLINK\(1\)"/);
  assert.match(row, /"Head of ""Sales"""/);
  assert.match(row, /"Line one line two"/);
});

test("Anmeldung: Bestätigung an die Person, noch nicht bestätigt, Antwort an events@", () => {
  const event = EVENTS["handprint-workshop-2027"];
  const de = buildRegistrationConfirmation(reg({ lang: "de" }), event, [
    "events@example.com",
  ]);
  assert.match(
    de.subject,
    /Ihre Anmeldung: Value Selling with Sustainability Handprints/,
  );
  assert.match(de.body.content, /^Guten Tag Erika,/);
  assert.match(de.body.content, /noch nicht bestätigt/);
  assert.match(de.body.content, /25\. Februar 2027/);
  assert.deepEqual(de.toRecipients, [
    { emailAddress: { address: "erika@example.com" } },
  ]);
  assert.deepEqual(de.replyTo, [
    { emailAddress: { address: "events@example.com" } },
  ]);
  const en = buildRegistrationConfirmation(reg(), event, [
    "events@example.com",
  ]);
  assert.match(en.body.content, /^Hello Erika,/);
  assert.match(en.body.content, /not confirmed yet/);
});
