import partsData from "@/data/parts.json";

export type PartStatus = "in-stock" | "pre-order" | "low-stock";

export type Part = {
  id: string;
  slug: string;
  name: string;
  partNo: string;
  sku: string;
  tags: string[];
  status: PartStatus;
  categoryId: string | null;
  categorySlug: string | null;
  categoryName: string;
  serialNumbers: string[];
};

export type FilterOption = { id: string; label: string; count: number };
export type FilterGroup = { id: "category" | "availability"; title: string; options: FilterOption[] };

export const parts = partsData as Part[];

export const AVAILABILITY_IDS = ["in-stock", "pre-order"];

export function partNameSlug(part: Pick<Part, "name" | "slug">) {
  return (
    String(part.name || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || part.slug
  );
}

export function getPartDetailsPath(part: Pick<Part, "name" | "slug" | "categorySlug">) {
  const nameSlug = partNameSlug(part);
  return part.categorySlug && nameSlug ? `/findpartdetails/${part.categorySlug}/${nameSlug}` : `/findpartdetails/${nameSlug || ""}`;
}

export function partMatchesQuery(part: Part, query: string, mode: "serial" | "part" = "part") {
  const q = query.trim().toUpperCase();
  if (!q) return false;
  const has = (value?: string | null) => (value || "").toUpperCase().includes(q);
  if (mode === "serial") return has(part.sku) || has(part.partNo) || (part.serialNumbers || []).some((s) => has(s));
  return has(part.partNo) || has(part.sku) || has(part.slug) || has(part.name) || (part.tags || []).some((t) => has(t));
}

export function buildFilterGroups(list: Part[]): FilterGroup[] {
  const categories = new Map<string, FilterOption>();
  list.forEach((part) => {
    if (!part.categorySlug) return;
    const existing = categories.get(part.categorySlug);
    categories.set(part.categorySlug, {
      id: part.categorySlug,
      label: part.categoryName,
      count: (existing?.count || 0) + 1,
    });
  });
  const inStock = list.filter((p) => p.status === "in-stock").length;
  return [
    {
      id: "category",
      title: "Category",
      options: Array.from(categories.values()).sort((a, b) => a.label.localeCompare(b.label)),
    },
    {
      id: "availability",
      title: "Availability",
      options: [
        { id: "in-stock", label: "In Stock", count: inStock },
        { id: "pre-order", label: "Pre-Order", count: list.length - inStock },
      ],
    },
  ];
}

export function normalizeFilterValue(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}
