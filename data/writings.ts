export type WritingPart =
  | { type: "text"; text: string }
  | { type: "link"; text: string; href: string };

export type WritingBlock =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "paragraph"; parts: WritingPart[] }
  | { type: "image"; src: string; alt: string; caption?: string };

export type Writing = {
  slug: string;
  title: string;
  description: string;
  author: string;
  date: string;
  image?: { src: string; alt: string };
  content: WritingBlock[];
};

/**
 * Writings are intentionally separate from Substack and other publishing
 * systems. Add complete entries here when an essay is ready to publish.
 */
export const writings: Writing[] = [];

export function getWriting(slug: string) {
  return writings.find((writing) => writing.slug === slug);
}
