import { writeFile } from "node:fs/promises";
import path from "node:path";
import { getAdminClient } from "../src/lib/supabase.ts";

const stamp = Date.now();
const password = `Check-${stamp}-Aa1`;
const adminEmail = `anabin-admin-${stamp}@example.com`;
const studentEmail = `anabin-student-${stamp}@example.com`;
const adminClient = getAdminClient();
const apiBase = "http://localhost:4000";

const exampleNote = {
  en: [
    "Instructions",
    "1. Open your Anabin fiches and check the H+ status of your institution.",
    "2. Download or print the fiche if the embassy asks for it.",
    "",
    "Warning: use only the official Anabin website. Do not send a screenshot from another site.",
    "",
    "Official site: https://anabin.kmk.org/db/institutionen?land=tun",
  ].join("\n"),
  fr: [
    "Consignes",
    "1. Ouvrez vos fiches Anabin et vérifiez le statut H+ de votre établissement.",
    "2. Téléchargez ou imprimez la fiche si l'ambassade la demande.",
    "",
    "Attention : utilisez uniquement le site officiel Anabin. N'envoyez pas une capture venant d'un autre site.",
    "",
    "Site officiel : https://anabin.kmk.org/db/institutionen?land=tun",
  ].join("\n"),
  ar: [
    "تعليمات",
    "1. افتح بطاقات أنابين وتحقق من حالة H+ لمؤسستك.",
    "2. حمّل البطاقة أو اطبعها إذا طلبتها السفارة.",
    "",
    "تحذير: استخدم موقع أنابين الرسمي فقط. لا ترسل لقطة شاشة من موقع آخر.",
    "",
    "الموقع الرسمي: https://anabin.kmk.org/db/institutionen?land=tun",
  ].join("\n"),
};

type Field = {
  key: string;
  type: string;
  required?: boolean;
  options?: Array<{ value: string }>;
  showWhen?: { key: string; value: string } | null;
};

type Step = {
  id: string;
  slug: string;
  statusNote?: { en: string; fr: string; ar: string };
  fields: Field[];
};

async function createUser(email: string, role: "admin" | "student") {
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(error?.message || "Could not create the example user.");
  }
  const { error: profileError } = await adminClient.from("profiles").upsert({
    id: data.user.id,
    email,
    full_name: role === "admin" ? "Anabin Admin" : "Anabin Student",
    role,
  });
  if (profileError) {
    throw new Error(profileError.message);
  }
  return data.user.id;
}

function cookieFrom(response: Response) {
  return (response.headers.getSetCookie?.() ?? []).map((item) => item.split(";")[0]).join("; ");
}

async function login(email: string) {
  const response = await fetch(`${apiBase}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new Error(`Login failed with ${response.status}`);
  }
  return cookieFrom(response);
}

async function call(cookie: string, method: string, route: string, body?: unknown) {
  const response = await fetch(`${apiBase}${route}`, {
    method,
    headers: {
      cookie,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!response.ok) {
    throw new Error(`${method} ${route} failed with ${response.status}: ${text}`);
  }
  return parsed;
}

function visible(field: Field, answers: Record<string, string>) {
  if (!field.showWhen) return true;
  return (answers[field.showWhen.key] ?? "") === field.showWhen.value;
}

function answersFor(fields: Field[], institutionId: string) {
  const answers: Record<string, string> = {};
  for (const field of fields) {
    if (field.type === "radio" || field.type === "select") {
      answers[field.key] = field.options?.[0]?.value ?? "";
    }
  }
  for (const field of fields) {
    if (!visible(field, answers)) continue;
    if (field.required === false) continue;
    if (field.type === "checkbox") answers[field.key] = "true";
    else if (field.type === "date") answers[field.key] = "2000-01-15";
    else if (field.type === "anabin") answers[field.key] = institutionId;
    else if (field.type === "file") {
      throw new Error(`Required file field ${field.key} needs an upload.`);
    } else if (field.type === "radio" || field.type === "select") {
      answers[field.key] = field.options?.[0]?.value ?? "";
    } else {
      answers[field.key] = "Example";
    }
  }
  return answers;
}

function profileValues(fields: Array<Field & { options?: Array<{ value: string }> }>) {
  const values: Record<string, string> = {};
  for (const field of fields) {
    if (field.type === "country") values[field.key] = "TN";
    else if (field.type === "phone") {
      values[field.key] = "20123456";
      values[field.key === "phone" ? "phoneCountry" : `${field.key}Country`] = "TN";
    } else if (field.type === "date") values[field.key] = "2000-01-15";
    else if (field.type === "checkbox") values[field.key] = "true";
    else if (field.type === "select" || field.type === "radio") values[field.key] = field.options?.[0]?.value ?? "";
    else if (field.type === "file") {
      if (field.required) throw new Error(`Required profile file ${field.key}`);
    } else if (field.key === "firstName") values[field.key] = "Anabin";
    else if (field.key === "lastName") values[field.key] = "Student";
    else values[field.key] = "Example";
  }
  return values;
}

const adminId = await createUser(adminEmail, "admin");
const studentId = await createUser(studentEmail, "student");
const adminCookie = await login(adminEmail);
const stepsBody = (await call(adminCookie, "GET", "/admin/parcours/steps")) as { steps: Step[] };
const anabin = stepsBody.steps.find((step) => step.slug === "anabin-file");
if (!anabin) {
  throw new Error("Anabin file step missing.");
}
const previousNote = anabin.statusNote ?? { en: "", fr: "", ar: "" };
await call(adminCookie, "PUT", `/admin/parcours/steps/${anabin.id}`, {
  ...anabin,
  statusNote: exampleNote,
});

const studentCookie = await login(studentEmail);
const profileForm = (await call(studentCookie, "GET", "/student/profile-form")) as {
  form: { fields: Field[] };
};
await call(studentCookie, "PATCH", "/student/profile", profileValues(profileForm.form.fields));

const institutionsBody = (await call(studentCookie, "GET", "/student/parcours/institutions")) as {
  institutions: Array<{ id: string; status: string }>;
};
const institution = institutionsBody.institutions.find((item) => item.status === "H+") ?? institutionsBody.institutions[0];
if (!institution) {
  throw new Error("No Anabin institution available.");
}

const order = ["profile", "university", "passport", "financing"];
for (const slug of order) {
  const step = (await call(studentCookie, "GET", `/student/parcours/${slug}`)) as { step: Step };
  const submitted = (await call(studentCookie, "POST", `/student/parcours/${slug}/submit`, {
    answers: answersFor(step.step.fields, institution.id),
  })) as { progress?: { status?: string } };
  if (submitted.progress?.status !== "completed") {
    throw new Error(`${slug} ended as ${submitted.progress?.status ?? "unknown"}`);
  }
}

const opened = (await call(studentCookie, "GET", "/student/parcours/anabin-file")) as {
  step: { statusNote?: { fr?: string } };
};
if (!opened.step.statusNote?.fr?.includes("anabin.kmk.org")) {
  throw new Error("Student Anabin step did not return the example note.");
}

const credsPath = path.join(process.env.TEMP || "/tmp", "headaway-anabin-example.json");
await writeFile(
  credsPath,
  JSON.stringify({
    adminEmail,
    studentEmail,
    password,
    adminId,
    studentId,
    anabinId: anabin.id,
    previousNote,
  }),
);
console.log("anabin example ready");
