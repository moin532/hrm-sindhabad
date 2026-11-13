"use client";

import { useState, type FormEvent } from "react";
import FormFieldError from "@/components/forms/FormFieldError";

type Mode = "login" | "register";
type Errors = Record<string, string>;

const LOGIN_USER_TYPES = [
  { value: "machine-owner", label: "Machine Owner" },
  { value: "dealer", label: "Dealer" },
];
const REGISTER_USER_TYPES = [{ value: "machine-owner", label: "Machine Owner" }];

const REGISTER_FIELDS = [
  { name: "firstName", id: "register-first-name", label: "First Name", type: "text", autoComplete: "given-name", lettersOnly: true },
  { name: "lastName", id: "register-last-name", label: "Last Name", type: "text", autoComplete: "family-name", lettersOnly: true },
  { name: "phone", id: "register-phone", label: "Phone Number", type: "tel", autoComplete: "tel" },
  { name: "machineSerialNumber", id: "register-serial", label: "Machine Serial Number", type: "text" },
  { name: "sellingDealer", id: "register-dealer", label: "Selling Dealer", type: "text" },
  { name: "dateOfPurchase", id: "register-purchase-date", label: "Date of Purchase", type: "date" },
  { name: "email", id: "register-email", label: "Email address", type: "email", autoComplete: "email" },
  { name: "password", id: "register-password", label: "Password", type: "password", autoComplete: "new-password" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_PATTERN = /^[A-Za-z]{2,50}$/;
const PHONE_PATTERN = /^[0-9+\-]{7,20}$/;
const SERIAL_PATTERN = /^[A-Za-z0-9\-]{4,50}$/;
const DEALER_PATTERN = /^[A-Za-z0-9 ]{2,100}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ACCOUNTS_UNAVAILABLE = "Online accounts are not available yet. Please contact us and our team will help you.";

const getString = (data: FormData, name: string) => String(data.get(name) || "");

function isValidDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function validateEmailField(email: string) {
  if (!email) return "Email is required.";
  if (email.length > 100 || !EMAIL_PATTERN.test(email)) return "Email must be a valid email address of at most 100 characters.";
  return null;
}

function validateLogin(data: FormData, userType: string) {
  const errors: Errors = {};
  if (!userType) errors.type = "Please select a user type.";
  const emailError = validateEmailField(getString(data, "email").trim());
  if (emailError) errors.email = emailError;
  if (!getString(data, "password")) errors.password = "Password is required.";
  return errors;
}

function validateRegister(data: FormData) {
  const errors: Errors = {};
  const value = (name: string) => getString(data, name).trim();

  const firstName = value("firstName");
  if (!firstName) errors.firstName = "First name is required.";
  else if (!NAME_PATTERN.test(firstName)) errors.firstName = "First name must contain letters only and be between 2 and 50 characters.";

  const lastName = value("lastName");
  if (!lastName) errors.lastName = "Last name is required.";
  else if (!NAME_PATTERN.test(lastName)) errors.lastName = "Last name must contain letters only and be between 2 and 50 characters.";

  const phone = value("phone");
  if (!phone) errors.phone = "Phone number is required.";
  else if (!PHONE_PATTERN.test(phone))
    errors.phone = 'Phone number may only contain digits, "+" and "-", and must be between 7 and 20 characters.';

  const emailError = validateEmailField(value("email"));
  if (emailError) errors.email = emailError;

  const serial = value("machineSerialNumber");
  if (!serial) errors.machineSerialNumber = "Machine serial number is required.";
  else if (!SERIAL_PATTERN.test(serial))
    errors.machineSerialNumber = "Machine serial number must contain letters, numbers or hyphens only and be between 4 and 50 characters.";

  const dealer = value("sellingDealer");
  if (!dealer) errors.sellingDealer = "Selling dealer is required.";
  else if (!DEALER_PATTERN.test(dealer))
    errors.sellingDealer = "Selling dealer must contain letters, numbers or spaces only and be between 2 and 100 characters.";

  const purchaseDate = value("dateOfPurchase");
  if (!purchaseDate) errors.dateOfPurchase = "Date of purchase is required.";
  else if (!isValidDate(purchaseDate)) errors.dateOfPurchase = "Date of purchase must be a valid date.";

  const password = getString(data, "password");
  if (!password) errors.password = "Password is required.";
  else if (password.length < 8 || password.length > 64) errors.password = "Password must be between 8 and 64 characters.";

  if (!value("description")) errors.description = "Description is required.";
  return errors;
}

function Label({ htmlFor, children }: { htmlFor: string; children: string }) {
  return (
    <label htmlFor={htmlFor} className="a-field_label">
      {children}
      <span className="a-required">*</span>
    </label>
  );
}

export default function MyAccount() {
  const [mode, setMode] = useState<Mode>("login");
  const [userType, setUserType] = useState("machine-owner");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");

  const clearError = (name: string) => {
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    if (next === "register") setUserType("machine-owner");
    setErrors({});
    setFormError("");
  };

  const onLogin = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = validateLogin(new FormData(e.currentTarget), userType);
    setErrors(found);
    setFormError(Object.keys(found).length > 0 ? "" : ACCOUNTS_UNAVAILABLE);
  };

  const onRegister = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = validateRegister(new FormData(e.currentTarget));
    setErrors(found);
    setFormError(Object.keys(found).length > 0 ? "" : ACCOUNTS_UNAVAILABLE);
  };

  const describedBy = (name: string, id: string) => (errors[name] ? `${id}-error` : undefined);

  return (
    <section className="a-page">
      <div className="wrapper">
        <h1 className="a-title">My account</h1>
        <div className="a-tabs">
          <button type="button" className={`a-tab ${mode === "login" ? "a-tab_active" : ""}`} onClick={() => switchMode("login")}>
            LOG IN
          </button>
          <button
            type="button"
            className={`a-tab ${mode === "register" ? "a-tab_active" : ""}`}
            onClick={() => switchMode("register")}
          >
            REGISTER
          </button>
        </div>
        <div className="a-user_type_group">
          {(mode === "login" ? LOGIN_USER_TYPES : REGISTER_USER_TYPES).map((option) => (
            <label key={option.value} className="a-user_type_option">
              <input
                type="radio"
                name="user-type"
                value={option.value}
                checked={userType === option.value}
                onChange={() => setUserType(option.value)}
                className="a-user_type_input"
              />
              <span className="a-user_type_indicator" aria-hidden="true" />
              <span>{option.label}</span>
            </label>
          ))}
        </div>

        {mode === "login" ? (
          <form className="a-form_box" onSubmit={onLogin} noValidate>
            <div className="a-form_grid">
              <div className="a-form_field">
                <Label htmlFor="login-email">Email</Label>
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  className="a-field_input"
                  autoComplete="email"
                  aria-invalid={!!errors.email}
                  aria-describedby={describedBy("email", "login-email")}
                  onChange={() => clearError("email")}
                />
                <FormFieldError id="login-email-error" message={errors.email} />
              </div>
              <div className="a-form_field">
                <Label htmlFor="login-password">Password</Label>
                <input
                  id="login-password"
                  type="password"
                  name="password"
                  className="a-field_input"
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  aria-describedby={describedBy("password", "login-password")}
                  onChange={() => clearError("password")}
                />
                <FormFieldError id="login-password-error" message={errors.password} />
              </div>
            </div>
            <div className="a-form_actions">
              <label className="a-remember_me">
                <input
                  type="checkbox"
                  name="remember"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="a-remember_input"
                />
                <span className="a-remember_indicator" aria-hidden="true" />
                <span>Remember Me</span>
              </label>
              <button type="submit" className="a-submit_btn">
                Log in
              </button>
              {formError && (
                <p className="a-form_error a-form_error_below" role="alert">
                  {formError}
                </p>
              )}
            </div>
          </form>
        ) : (
          <form className="a-form_box" onSubmit={onRegister} noValidate>
            {formError && (
              <p className="a-form_error" role="alert">
                {formError}
              </p>
            )}
            <div className="a-form_grid">
              {REGISTER_FIELDS.map((field) => (
                <div key={field.name} className="a-form_field">
                  <Label htmlFor={field.id}>{field.label}</Label>
                  <input
                    id={field.id}
                    type={field.type}
                    name={field.name}
                    className="a-field_input"
                    autoComplete={field.autoComplete}
                    inputMode={field.lettersOnly ? "text" : undefined}
                    aria-invalid={!!errors[field.name]}
                    aria-describedby={describedBy(field.name, field.id)}
                    onChange={(e) => {
                      if (field.lettersOnly) {
                        const clean = e.target.value.replace(/[^A-Za-z]/g, "");
                        if (clean !== e.target.value) e.target.value = clean;
                      }
                      clearError(field.name);
                    }}
                  />
                  <FormFieldError id={`${field.id}-error`} message={errors[field.name]} />
                </div>
              ))}
              <div className="a-form_field a-form_field_full">
                <Label htmlFor="register-work-description">Current Application Work Description</Label>
                <textarea
                  id="register-work-description"
                  name="description"
                  className="a-field_textarea"
                  rows={5}
                  aria-invalid={!!errors.description}
                  aria-describedby={describedBy("description", "register-work-description")}
                  onChange={() => clearError("description")}
                />
                <FormFieldError id="register-work-description-error" message={errors.description} />
              </div>
            </div>
            <div className="a-form_actions">
              <button type="submit" className="a-submit_btn">
                Register
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
