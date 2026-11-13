"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import ContactSuccessModal from "@/components/forms/ContactSuccessModal";
import EnquiryForm from "@/components/forms/EnquiryForm";
import { clearCart, openCart, usePartsCart } from "@/lib/cart";
import {
  buildEnquiryPayload,
  CONTACT_SUCCESS_MESSAGE,
  enquiryForms,
  validateFormFields,
} from "@/lib/enquiry";

export default function PartsEnquiry() {
  const router = useRouter();
  const { items, totalCount } = usePartsCart();
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || successOpen) return;
    if (items.length === 0) router.replace("/parts");
  }, [ready, items.length, router, successOpen]);

  const clearError = (name: string) => {
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || items.length === 0) return;

    const form = e.currentTarget;
    const data = new FormData(form);
    const found = validateFormFields(enquiryForms.contact.fields, data, "contact");
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const customer = buildEnquiryPayload("contact", data);
      if (customer.type !== "contact-us") return;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "parts-enquiry",
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          dialCode: customer.dialCode,
          company: customer.company,
          role: customer.role,
          message: customer.message,
          items: items.map((item) => ({
            partNumber: item.partNumber,
            partName: item.partName,
            categoryName: item.categoryName,
            qty: item.qty,
          })),
        }),
      });
      const result = (await res.json().catch(() => ({ success: false }))) as { success?: boolean };
      if (result?.success) {
        form.reset();
        clearCart();
        setSuccessOpen(true);
      }
    } catch (err) {
      console.error("Parts enquiry submission failed:", err);
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready || (items.length === 0 && !successOpen)) {
    return (
      <section className="pe-page" aria-label="Parts enquiry">
        <div className="pe-inner wrapper">
          <p className="pe-empty">Loading your parts list…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="pe-page" aria-label="Parts enquiry">
      <ContactSuccessModal
        isOpen={successOpen}
        message={CONTACT_SUCCESS_MESSAGE}
        onClose={() => {
          setSuccessOpen(false);
          router.push("/parts");
        }}
      />
      <div className="pe-inner wrapper">
        <header className="pe-head">
          <p className="pe-eyebrow">Parts request</p>
          <h1 className="pe-title">Confirm your parts list</h1>
          <p className="pe-lead">Review the parts below, then fill in your details so we can send a quote.</p>
        </header>

        <div className="pe-layout">
          <aside className="pe-summary" aria-label="Selected parts">
            <div className="pe-summary_head">
              <h2 className="pe-summary_title">Selected Parts</h2>
              <span className="pe-summary_count">{totalCount} total</span>
            </div>
            <ul className="pe-summary_list">
              {items.map((item) => (
                <li key={item.key} className="pe-summary_item">
                  <div className="pe-summary_thumb">
                    {item.image && (
                      <Image src={item.image} alt={item.imageAlt} fill sizes="56px" className="pe-summary_thumb_img" />
                    )}
                  </div>
                  <div className="pe-summary_info">
                    <h3 className="pe-summary_name">{item.partName}</h3>
                    <p className="pe-summary_partno">{item.partNumber}</p>
                    <p className="pe-summary_qty">Qty {item.qty}</p>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="pe-summary_edit" onClick={openCart}>
              Edit list
            </button>
          </aside>

          <div className="c-contact_form_card pe-form_card">
            <header className="c-contact_form_head">
              <p className="c-contact_form_eyebrow">Enquiry</p>
              <h2 className="c-contact_form_title">Your details</h2>
              <p className="c-contact_form_lead">Share your contact information and we will respond with a quote.</p>
            </header>
            <EnquiryForm
              tab="contact"
              variant="contact"
              hidden={false}
              errors={errors}
              submitting={submitting}
              onFieldChange={clearError}
              onSubmit={onSubmit}
              submitLabel="Send Request"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
