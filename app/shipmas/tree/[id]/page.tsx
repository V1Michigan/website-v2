import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { RUNS } from "../../schedule";
import { getSharedTree } from "./shared-tree";
import Tree from "./tree";
import "../../styles.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

const titleFor = (name: string) => (name ? `${name}’s Shipmas tree` : "A Shipmas tree");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const tree = await getSharedTree(id);
  if (!tree) return { title: "Shipmas 2026 · V1 Michigan" };

  const title = titleFor(tree.name);
  const shipped = tree.gifts.length;
  const description = `${shipped} of ${RUNS.length} shipped. Five prompts, five days, one ornament for each project.`;
  // The count keeps previews fresh: sites cache a picture by its address.
  const image = {
    url: `https://${(await headers()).get("host")}/shipmas/tree/${id}/image?n=${shipped}`,
    width: 1200,
    height: 630,
    alt: `${title}, ${shipped} of ${RUNS.length} ornaments hung`,
  };
  return {
    title,
    description,
    icons: { icon: "/shipmas/v1-logo-160.png" },
    robots: { index: false },
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function SharedTreePage({ params }: Props) {
  const tree = await getSharedTree((await params).id);
  if (!tree) notFound();
  return (
    <div className="shipmas">
      <Tree title={titleFor(tree.name)} gifts={tree.gifts} />
    </div>
  );
}
