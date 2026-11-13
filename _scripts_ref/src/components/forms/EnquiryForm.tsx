"use client";

import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import FormFieldError from "@/components/forms/FormFieldError";
import PhoneField from "@/components/forms/PhoneField";
import {
  buildEnquiryPayload,
  CONTACT_SUCCESS_MESSAGE,
  enquiryForms,
  isNameOnlyField,
  sanitizeNameInput,
  scopedFieldName,
  submitEnquiry,
  validateFormFields,
  type EnquiryField,
  type EnquiryTab,
} from "@/lib/enquiry";

type Variant = "footer" | "contact";

const classes = {
  footer: {
    form: "l-footer_form",
    grid: "l-footer_form_grid",
    field: "l-footer_form_field",
    fullWidth: "l-full_width",
    label: "l-footer_form_label",
    required: "l-required",
    input: "l-footer_form_input",
    select: "l-footer_form_select",
    textarea: "l-footer_form_textarea",
    submit: "l-footer_form_submit",
    phonePrefix: "l-",
  },
  contact: {
    form: "c-contact_form",
    grid: "c-contact_form_grid",
    field: "c-contact_form_field",
    fullWidth: "c-full_width",
    label: "c-contact_form_label",
    required: "c-required",
    input: "c-contact_form_input",
    select: "c-contact_form_select",
    textarea: "c-contact_form_textarea",
    submit: "c-contact_form_submit",
    phonePrefix: "c-",
  },
} as const;

const contactPlaceholders: Record<string, string> = {
  fullName: "John Doe",
  contactPerson: "John Doe",
  email: "you@company.com",
  companyName: "Your company",
  message: "Write your message here...",
  cityCountry: "City, Country",
};

const iconProps = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true } as const;

const icons = {
  person: (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 19.5c1.8-3.2 4.2-4.8 7-4.8s5.2 1.6 7 4.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  mail: (
    <svg {...iconProps}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 8l7.3 5.2a1.2 1.2 0 0 0 1.4 0L20 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  building: (
    <svg {...iconProps}>
      <path d="M4 20V7.5L12 4l8 3.5V20" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 20v-6h6v6M10 10h.01M14 10h.01M10 13h.01M14 13h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  document: (
    <svg {...iconProps}>
      <path
        d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14 3.5V8h4.5M8.5 12h7M8.5 15.5h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  chat: (
    <svg {...iconProps}>
      <path d="M5 18.5 6.2 15A7.5 7.5 0 1 1 9 19.2L5 18.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  ),
  globe: (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9s-1.3 6.2-3.8 9c-2.5-2.8-3.8-5.8-3.8-9s1.3-6.2 3.8-9z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  ),
};

const fieldIcons: Record<string, ReactNode> = {
  fullName: icons.person,
  contactPerson: icons.person,
  email: icons.mail,
  companyName: icons.building,
  role: icons.document,
  designation: icons.document,
  message: icons.chat,
  cityCountry: icons.globe,
  country: icons.globe,
};

export function useEnquirySubmit() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ open: boolean; message: string }>({ open: false, message: CONTACT_SUCCESS_MESSAGE });

  const clearError = useCallback((name: string) => {
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const resetErrors = useCallback(() => setErrors({}), []);
  const closeSuccess = useCallback(() => setSuccess((s) => ({ ...s, open: false })), []);

  const submit = async (e: FormEvent<HTMLFormElement>, tab: EnquiryTab) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const found = validateFormFields(enquiryForms[tab].fields, data, tab);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const result = await submitEnquiry(buildEnquiryPayload(tab, data));
      if (result?.success) {
        form.reset();
        setSuccess({ open: true, message: CONTACT_SUCCESS_MESSAGE });
      }
    } catch (err) {
      console.error("Contact form submission failed:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return { errors, submitting, success, clearError, resetErrors, closeSuccess, submit };
}

type EnquiryFormProps = {
  tab: EnquiryTab;
  variant: Variant;
  hidden: boolean;
  errors: Record<string, string>;
  submitting: boolean;
  onFieldChange: (name: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>, tab: EnquiryTab) => void;
  submitLabel?: string;
};

export default function EnquiryForm({
  tab,
  variant,
  hidden,
  errors,
  submitting,
  onFieldChange,
  onSubmit,
  submitLabel = "Send Message",
}: EnquiryFormProps) {
  const cls = classes[variant];
  const isContact = variant === "contact";

  const renderControl = (field: EnquiryField, id: string, error?: string) => {
    const describedBy = error ? `${id}-error` : undefined;
    const invalid = error ? "true" : undefined;
    const placeholder = field.placeholder ?? (isContact ? contactPlaceholders[field.name] : undefined);

    if (field.type === "phone") {
      return <PhoneField id={id} name={id} prefix={cls.phonePrefix} error={error} onChange={() => onFieldChange(field.name)} />;
    }

    let control: ReactNode;
    if (field.type === "textarea") {
      control = (
        <textarea
          id={id}
          name={id}
          className={cls.textarea}
          placeholder={placeholder}
          onChange={() => onFieldChange(field.name)}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        />
      );
    } else if (field.type === "select") {
      control = (
        <select
          id={id}
          name={id}
          className={cls.select}
          defaultValue=""
          onChange={() => onFieldChange(field.name)}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        >
          <option value="" disabled>
            {field.placeholder}
          </option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    } else {
      const nameOnly = isNameOnlyField(field.name);
      control = (
        <input
          id={id}
          name={id}
          type={field.type}
          className={cls.input}
          placeholder={placeholder}
          inputMode={nameOnly ? "text" : undefined}
          onChange={(e) => {
            if (nameOnly) {
              const clean = sanitizeNameInput(e.target.value);
              if (clean !== e.target.value) e.target.value = clean;
            }
            onFieldChange(field.name);
          }}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        />
      );
    }

    if (!isContact) return control;
    return (
      <div className={`c-contact_form_control ${field.type === "textarea" ? "c-contact_form_control_textarea" : ""}`}>
        <span className="c-contact_form_icon">{fieldIcons[field.name]}</span>
        {control}
      </div>
    );
  };

  return (
    <form hidden={hidden} noValidate autoComplete="off" className={cls.form} onSubmit={(e) => onSubmit(e, tab)}>
      <div className={cls.grid}>
        {enquiryForms[tab].fields.map((field) => {
          const id = scopedFieldName(tab, field.name);
          const error = errors[field.name];
          return (
            <div key={field.name} className={`${cls.field} ${field.fullWidth ? cls.fullWidth : ""}`}>
              <label htmlFor={id} className={cls.label}>
                {isContact && field.label === "Phone" ? "Phone Number" : field.label}
                {field.required && <span className={cls.required}>*</span>}
              </label>
              {renderControl(field, id, error)}
              <FormFieldError id={`${id}-error`} message={error} />
            </div>
          );
        })}
      </div>
      <button type="submit" className={cls.submit} disabled={submitting}>
        {submitting ? "Sending..." : submitLabel}
      </button>
    </form>
  );
}
