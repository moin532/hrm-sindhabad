import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PartDetail from "@/components/partdetail/PartDetail";
import { findPartByPath, getPartDetailsParams } from "@/lib/assemblies";
import { getPartDetailsPath } from "@/lib/parts";

export const dynamicParams = false;

export function generateStaticParams() {
  return getPartDetailsParams();
}

export async function generateMetadata({ params }: PageProps<"/findpartdetails/[category]/[part]">): Promise<Metadata> {
  const { category, part: nameSlug } = await params;
  const found = findPartByPath(category, nameSlug);
  if (!found) return {};
  const { part, assembly } = found;
  const title = `${part.name} | Find Parts | Dannii`;
  const description = `View exploded diagram and parts list for ${part.name} (${part.partNo}). Order genuine Dannii parts.`;
  const image = assembly.partsList.find((row) => row.slug === part.slug)?.image || assembly.diagramImage;
  return {
    title,
    description,
    alternates: { canonical: getPartDetailsPath(part) },
    openGraph: { title, description, url: getPartDetailsPath(part), images: [{ url: image, alt: part.name }] },
  };
}

export default async function PartDetailsPage({ params }: PageProps<"/findpartdetails/[category]/[part]">) {
  const { category, part: nameSlug } = await params;
  const found = findPartByPath(category, nameSlug);
  if (!found) notFound();
  const { part, assembly } = found;

  return (
    <PartDetail
      key={part.slug}
      assembly={{ title: part.name, status: assembly.status, diagramImage: assembly.diagramImage, imageAlt: assembly.imageAlt }}
      partsList={assembly.partsList}
    />
  );
}
