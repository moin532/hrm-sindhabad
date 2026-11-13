export type MergeFieldDef = {
  key: string;
  label: string;
  group: "Employee" | "Company" | "Salary" | "Document";
};

export const MERGE_FIELDS: MergeFieldDef[] = [
  { key: "employee.full_name_en", label: "Employee name (EN)", group: "Employee" },
  { key: "employee.full_name_ar", label: "Employee name (AR)", group: "Employee" },
  { key: "employee.employee_number", label: "Employee number", group: "Employee" },
  { key: "employee.job_title_en", label: "Job title", group: "Employee" },
  { key: "employee.department", label: "Department", group: "Employee" },
  { key: "employee.nationality", label: "Nationality", group: "Employee" },
  { key: "employee.hire_date", label: "Join / hire date", group: "Employee" },
  { key: "employee.email", label: "Work email", group: "Employee" },
  { key: "employee.phone", label: "Mobile", group: "Employee" },
  { key: "company.name_en", label: "Company name (EN)", group: "Company" },
  { key: "company.name_ar", label: "Company name (AR)", group: "Company" },
  { key: "company.cr_number", label: "CR number", group: "Company" },
  { key: "salary.basic", label: "Basic salary", group: "Salary" },
  { key: "salary.housing", label: "Housing allowance", group: "Salary" },
  { key: "salary.transport", label: "Transport allowance", group: "Salary" },
  { key: "salary.other", label: "Other allowances", group: "Salary" },
  { key: "document.issue_date", label: "Issue date", group: "Document" },
];

export type MergeValues = Record<string, string>;

export function fieldLabel(key: string) {
  return MERGE_FIELDS.find((f) => f.key === key)?.label ?? key;
}

/** Serialize editor HTML: chips → {{field}} tokens (keeps draft re-editable). */
export function serializeEditorHtml(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-merge-field]").forEach((el) => {
    const key = el.getAttribute("data-merge-field");
    if (!key) return;
    el.replaceWith(document.createTextNode(`{{${key}}}`));
  });
  return clone.innerHTML;
}

/** Resolve tokens to values for PDF / issuance. */
export function resolveMergeTokens(html: string, values: MergeValues): string {
  let out = html;
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === "") continue;
    out = out.replaceAll(`{{${key}}}`, value);
  }
  return out;
}

/** Load stored HTML into editor: {{field}} → visual chips */
export function hydrateTokensToChips(html: string, values?: MergeValues): string {
  return html.replace(/\{\{([^}]+)\}\}/g, (_m, keyRaw: string) => {
    const key = keyRaw.trim();
    const resolved = values?.[key];
    const shown = resolved && resolved.length ? resolved : fieldLabel(key);
    return chipHtml(key, shown, Boolean(resolved));
  });
}

export function chipHtml(key: string, display: string, filled: boolean) {
  const safeKey = escapeAttr(key);
  const safeDisplay = escapeHtml(display);
  const cls = filled ? "merge-chip merge-chip--filled" : "merge-chip";
  return `<span class="${cls}" data-merge-field="${safeKey}" contenteditable="false" draggable="true">${safeDisplay}</span>`;
}

export function applyMergeValuesToHtml(html: string, values: MergeValues): string {
  // Update chip displays; keep tokens if hydrating from raw
  if (html.includes("data-merge-field")) {
    // Work in DOM
    const wrap = document.createElement("div");
    wrap.innerHTML = html;
    wrap.querySelectorAll("[data-merge-field]").forEach((el) => {
      const key = el.getAttribute("data-merge-field") ?? "";
      const val = values[key];
      if (val != null && val !== "") {
        el.textContent = val;
        el.classList.add("merge-chip--filled");
      } else {
        el.textContent = fieldLabel(key);
        el.classList.remove("merge-chip--filled");
      }
    });
    return wrap.innerHTML;
  }
  return hydrateTokensToChips(html, values);
}

export function employeeToMergeValues(emp: {
  firstNameEn: string;
  lastNameEn: string;
  firstNameAr?: string | null;
  lastNameAr?: string | null;
  employeeNumber: string;
  jobTitleEn?: string | null;
  nationality?: string | null;
  email?: string | null;
  phone?: string | null;
  hireDate?: string | null;
  basicSalary?: string | number | null;
  housingAllowance?: string | number | null;
  transportAllowance?: string | number | null;
  otherAllowances?: string | number | null;
  department?: { nameEn: string } | null;
  company?: { nameEn: string; nameAr: string; crNumber?: string | null } | null;
}): MergeValues {
  const hire =
    emp.hireDate != null
      ? String(emp.hireDate).slice(0, 10)
      : "";
  return {
    "employee.full_name_en": `${emp.firstNameEn} ${emp.lastNameEn}`.trim(),
    "employee.full_name_ar": `${emp.firstNameAr ?? ""} ${emp.lastNameAr ?? ""}`.trim(),
    "employee.employee_number": emp.employeeNumber,
    "employee.job_title_en": emp.jobTitleEn ?? "",
    "employee.department": emp.department?.nameEn ?? "",
    "employee.nationality": emp.nationality ?? "",
    "employee.hire_date": hire,
    "employee.email": emp.email ?? "",
    "employee.phone": emp.phone ?? "",
    "company.name_en": emp.company?.nameEn ?? "",
    "company.name_ar": emp.company?.nameAr ?? "",
    "company.cr_number": emp.company?.crNumber ?? "",
    "salary.basic": emp.basicSalary != null ? String(emp.basicSalary) : "",
    "salary.housing": emp.housingAllowance != null ? String(emp.housingAllowance) : "",
    "salary.transport": emp.transportAllowance != null ? String(emp.transportAllowance) : "",
    "salary.other": emp.otherAllowances != null ? String(emp.otherAllowances) : "",
    "document.issue_date": new Date().toISOString().slice(0, 10),
  };
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string) {
  return s.replace(/"/g, "&quot;");
}

export const BLOCK_SNIPPETS = [
  {
    id: "greeting",
    label: "Greeting block",
    html: `<p>Dear <span class="merge-chip" data-merge-field="employee.full_name_en" contenteditable="false">Employee name (EN)</span>,</p><p><br/></p>`,
  },
  {
    id: "salary_table",
    label: "Salary package",
    html: `<p><strong>Compensation package</strong></p><ul><li>Basic: <span class="merge-chip" data-merge-field="salary.basic" contenteditable="false">Basic salary</span> SAR</li><li>Housing: <span class="merge-chip" data-merge-field="salary.housing" contenteditable="false">Housing allowance</span> SAR</li><li>Transport: <span class="merge-chip" data-merge-field="salary.transport" contenteditable="false">Transport allowance</span> SAR</li></ul>`,
  },
  {
    id: "employment_line",
    label: "Employment line",
    html: `<p>This confirms that <span class="merge-chip" data-merge-field="employee.full_name_en" contenteditable="false">Employee name (EN)</span> (ID <span class="merge-chip" data-merge-field="employee.employee_number" contenteditable="false">Employee number</span>) is employed with <span class="merge-chip" data-merge-field="company.name_en" contenteditable="false">Company name (EN)</span> as <span class="merge-chip" data-merge-field="employee.job_title_en" contenteditable="false">Job title</span>.</p>`,
  },
  {
    id: "offer_letter",
    label: "Offer letter draft",
    html: `<h2>Offer of Employment</h2><p>Dear <span class="merge-chip" data-merge-field="employee.full_name_en" contenteditable="false">Employee name (EN)</span>,</p><p>We are pleased to offer you the position of <span class="merge-chip" data-merge-field="employee.job_title_en" contenteditable="false">Job title</span> at <span class="merge-chip" data-merge-field="company.name_en" contenteditable="false">Company name (EN)</span> (<span class="merge-chip" data-merge-field="employee.department" contenteditable="false">Department</span>).</p><p><strong>Package</strong></p><ul><li>Basic: <span class="merge-chip" data-merge-field="salary.basic" contenteditable="false">Basic salary</span> SAR</li><li>Housing: <span class="merge-chip" data-merge-field="salary.housing" contenteditable="false">Housing allowance</span> SAR</li><li>Transport: <span class="merge-chip" data-merge-field="salary.transport" contenteditable="false">Transport allowance</span> SAR</li></ul><p>Proposed join date: <span class="merge-chip" data-merge-field="employee.hire_date" contenteditable="false">Join / hire date</span>.</p><p>Date: <span class="merge-chip" data-merge-field="document.issue_date" contenteditable="false">Issue date</span></p>`,
  },
  {
    id: "joining_letter",
    label: "Joining letter draft",
    html: `<h2>Joining Letter</h2><p>This is to confirm that <span class="merge-chip" data-merge-field="employee.full_name_en" contenteditable="false">Employee name (EN)</span> (Employee No. <span class="merge-chip" data-merge-field="employee.employee_number" contenteditable="false">Employee number</span>) has joined <span class="merge-chip" data-merge-field="company.name_en" contenteditable="false">Company name (EN)</span> as <span class="merge-chip" data-merge-field="employee.job_title_en" contenteditable="false">Job title</span> effective <span class="merge-chip" data-merge-field="employee.hire_date" contenteditable="false">Join / hire date</span>.</p><p>Department: <span class="merge-chip" data-merge-field="employee.department" contenteditable="false">Department</span></p><p>Date: <span class="merge-chip" data-merge-field="document.issue_date" contenteditable="false">Issue date</span> · CR: <span class="merge-chip" data-merge-field="company.cr_number" contenteditable="false">CR number</span></p>`,
  },
  {
    id: "signature",
    label: "Signature block",
    html: `<p><br/></p><p>Yours sincerely,</p><p><br/></p><p>________________________</p><p>Authorized Signatory</p><p><span class="merge-chip" data-merge-field="company.name_en" contenteditable="false">Company name (EN)</span></p>`,
  },
];
