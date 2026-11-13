"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ContactSuccessModal from "@/components/forms/ContactSuccessModal";
import EnquiryForm, { useEnquirySubmit } from "@/components/forms/EnquiryForm";
import { enquiryForms, type EnquiryTab } from "@/lib/enquiry";

const tabs: { id: EnquiryTab; label: string }[] = [
  { id: "contact", label: "Contact Us" },
  { id: "distributor", label: "Become a Distributor" },
];

function TabFromQuery({ onTab }: { onTab: (tab: EnquiryTab) => void }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const tab = tabs.find((t) => t.id === searchParams.get("tab"));
    if (tab) onTab(tab.id);
  }, [searchParams, onTab]);
  return null;
}

export default function ContactForms() {
  const [activeTab, setActiveTab] = useState<EnquiryTab>("contact");
  const enquiry = useEnquirySubmit();

  return (
    <div className="c-contact_section">
      <Suspense fallback={null}>
        <TabFromQuery onTab={setActiveTab} />
      </Suspense>
      <ContactSuccessModal isOpen={enquiry.success.open} message={enquiry.success.message} onClose={enquiry.closeSuccess} />
      <div className="c-contact_form_card">
        <header className="c-contact_form_head">
          <p className="c-contact_form_eyebrow">Enquiry</p>
          <h2 className="c-contact_form_title">{enquiryForms[activeTab].title}</h2>
          <p className="c-contact_form_lead">Tell us what you need — our team will get back to you shortly.</p>
        </header>
        <div className="c-contact_tabs" role="tablist" aria-label="Enquiry type">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`c-contact_tab ${activeTab === tab.id ? "c-active" : ""}`}
              onClick={() => {
                setActiveTab(tab.id);
                enquiry.resetErrors();
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {tabs.map((tab) => (
          <EnquiryForm
            key={tab.id}
            tab={tab.id}
            variant="contact"
            hidden={activeTab !== tab.id}
            errors={activeTab === tab.id ? enquiry.errors : {}}
            submitting={enquiry.submitting}
            onFieldChange={enquiry.clearError}
            onSubmit={enquiry.submit}
          />
        ))}
      </div>
    </div>
  );
}
