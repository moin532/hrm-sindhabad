import { designations, phoneCountries } from "@/lib/content";

export type EnquiryTab = "contact" | "distributor";

export type EnquiryField = {
  name: string;
  label: string;
  type: "text" | "email" | "phone" | "select" | "textarea";
  required: boolean;
  fullWidth?: boolean;
  placeholder?: string;
  options?: string[];
};

export const CONTACT_SUCCESS_MESSAGE = "Your request has been submitted successfully.";

export const enquiryForms: Record<EnquiryTab, { title: string; fields: EnquiryField[] }> = {
  contact: {
    title: "Get in Touch",
    fields: [
      { name: "fullName", label: "Full Name", type: "text", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "phone", label: "Phone", type: "phone", required: true },
      { name: "companyName", label: "Company Name", type: "text", required: true },
      {
        name: "role",
        label: "Your Role",
        type: "text",
        required: true,
        fullWidth: true,
        placeholder: "Please specify if you're a Trader or End User",
      },
      { name: "message", label: "Message", type: "textarea", required: true, fullWidth: true },
    ],
  },
  distributor: {
    title: "Become Distributor",
    fields: [
      { name: "companyName", label: "Company Name", type: "text", required: true },
      { name: "contactPerson", label: "Contact Person Name", type: "text", required: true },
      { name: "phone", label: "Phone Number", type: "phone", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      {
        name: "designation",
        label: "Designation",
        type: "select",
        required: true,
        placeholder: "Select Designation",
        options: designations,
      },
      { name: "cityCountry", label: "City and Country", type: "text", required: true },
    ],
  },
};

const NAME_ONLY_FIELDS = new Set(["fullName", "contactPerson"]);

export const scopedFieldName = (tab: string, name: string) => `${tab}-${name}`;
export const isNameOnlyField = (name: string) => NAME_ONLY_FIELDS.has(name);
export const sanitizeNameInput = (value: string) => String(value || "").replace(/\d+/g, "");

function requiredMessage(field: EnquiryField) {
  if (field.type === "select") return `Please select ${field.label.toLowerCase()}`;
  if (field.type === "phone") return "Please enter your phone number";
  if (field.type === "email") return "Please enter your email";
  return `Please enter ${field.label.toLowerCase()}`;
}

function validatePhone(value: string, iso2?: string, dialCode?: string) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "Please enter your phone number";
  const dial = String(dialCode || "").replace(/\D/g, "");
  const country =
    (iso2 && phoneCountries.find((c) => c.iso2 === iso2)) || (dial && phoneCountries.find((c) => c.dial === dial)) || null;
  if (!country) return digits.length < 6 || digits.length > 15 ? "Please enter a valid phone number" : null;
  if (digits.length < country.minLen || digits.length > country.maxLen) {
    const range = country.minLen === country.maxLen ? `${country.minLen} digits` : `${country.minLen}-${country.maxLen} digits`;
    return `Please enter a valid phone number for ${country.name} (+${country.dial}) — ${range} without country code`;
  }
  return null;
}

export function validateEmail(value: string) {
  const email = String(value || "");
  if (!email.trim()) return "Please enter your email";
  const invalid = "Email id not valid";
  if (/\s/.test(email) || (email.match(/@/g) || []).length !== 1) return invalid;
  const [local, domain] = email.split("@");
  if (
    !local ||
    !domain ||
    /\.{2,}/.test(email) ||
    !/^[A-Za-z0-9._%+-]+$/.test(local) ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    !domain.includes(".")
  )
    return invalid;
  const labels = domain.split(".");
  for (const label of labels) {
    if (!label || !/^[A-Za-z0-9-]+$/.test(label) || label.startsWith("-") || label.endsWith("-")) return invalid;
  }
  return /^[A-Za-z]{2,}$/.test(labels[labels.length - 1]) ? null : invalid;
}

export function validateFormFields(fields: EnquiryField[], data: FormData, tab: string) {
  const errors: Record<string, string> = {};
  fields.forEach((field) => {
    if (!field.required) return;
    const key = scopedFieldName(tab, field.name);
    const raw = String(data.get(key) || "");
    const value = raw.trim();
    if (field.type === "phone") {
      const error = validatePhone(value, String(data.get(`${key}_iso2`) || ""), String(data.get(`${key}_dialCode`) || ""));
      if (error) errors[field.name] = error;
      return;
    }
    if (field.type === "email") {
      const error = validateEmail(raw);
      if (error) errors[field.name] = error;
      return;
    }
    if (!value) {
      errors[field.name] = requiredMessage(field);
      return;
    }
    if (isNameOnlyField(field.name) && /\d/.test(value)) errors[field.name] = "Please enter text only";
  });
  return errors;
}

export function buildEnquiryPayload(tab: EnquiryTab, data: FormData) {
  const get = (name: string) => String(data.get(scopedFieldName(tab, name)) || "").trim();
  const phone = get("phone").replace(/\D/g, "");
  const dialCode = get("phone_dialCode");
  switch (tab) {
    case "contact":
      return {
        type: "contact-us",
        name: get("fullName"),
        email: get("email"),
        phone,
        dialCode,
        company: get("companyName"),
        role: get("role"),
        message: get("message"),
      };
    case "distributor":
      return {
        type: "become-distributor",
        company: get("companyName"),
        name: get("contactPerson"),
        email: get("email"),
        phone,
        dialCode,
        designation: get("designation"),
        city: get("cityCountry"),
      };
  }
}

export async function submitEnquiry(payload: ReturnType<typeof buildEnquiryPayload>) {
  const res = await fetch("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return (await res.json().catch(() => ({ success: false }))) as { success?: boolean; message?: string };
}
