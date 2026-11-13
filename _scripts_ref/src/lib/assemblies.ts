import assembliesData from "@/data/assemblies.json";
import { partNameSlug, parts } from "@/lib/parts";

export type AssemblyPart = {
  id: string;
  sortOrder: number;
  partNumber: string;
  partName: string;
  categoryName: string;
  qty: number;
  slug: string;
  image: string | null;
  imageAlt: string;
};

export type Assembly = {
  diagramImage: string;
  imageAlt: string;
  status: string;
  partsList: AssemblyPart[];
};

const assemblies = assembliesData as Record<string, Assembly>;

export function getPartDetailsParams() {
  const seen = new Set<string>();
  return parts.flatMap((part) => {
    if (!part.categorySlug || !assemblies[part.categorySlug]) return [];
    const key = `${part.categorySlug}/${partNameSlug(part)}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ category: part.categorySlug, part: partNameSlug(part) }];
  });
}

export function findPartByPath(category: string, nameSlug: string) {
  const part = parts.find((p) => p.categorySlug === category && partNameSlug(p) === nameSlug);
  const assembly = part ? assemblies[category] : undefined;
  return part && assembly ? { part, assembly } : null;
}
