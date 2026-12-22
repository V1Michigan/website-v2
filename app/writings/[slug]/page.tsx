import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/header";
import Footer from "@/components/footer";
import { PostHogPageView } from "@/components/posthog-provider";
import { getWriting, writings } from "@/data/writings";

type WritingPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return writings.map((writing) => ({ slug: writing.slug }));
}

export async function generateMetadata({ params }: WritingPageProps) {
  const { slug } = await params;
  const writing = getWriting(slug);

  if (!writing) {
    return { title: "Writing not found | V1 at Michigan" };
  }

  return {
    title: `${writing.title} | V1 at Michigan`,
    description: writing.description,
    openGraph: {
      title: writing.title,
      description: writing.description,
      type: "article",
      publishedTime: writing.date,
      authors: [writing.author],
      images: writing.image ? [{ url: writing.image.src, alt: writing.image.alt }] : undefined,
    },
  };
}

export default async function WritingPage({ params }: WritingPageProps) {
  const { slug } = await params;
  const writing = getWriting(slug);

  if (!writing) notFound();

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <PostHogPageView />
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <Link href="/writings" className="text-sm text-gray-600 underline underline-offset-4 hover:text-gray-900">
          ← All writings
        </Link>
        <article className="mx-auto mt-12 max-w-3xl">
          <header className="border-b border-gray-300 pb-10">
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.16em] text-gray-500">
              <span>{writing.author}</span>
              <span aria-hidden="true">·</span>
              <time dateTime={writing.date}>{writing.date}</time>
            </div>
            <h1 className="mt-4 font-instrument text-5xl leading-[0.95] tracking-tight text-gray-900 md:text-7xl">{writing.title}</h1>
            <p className="mt-6 text-lg leading-8 text-gray-600">{writing.description}</p>
          </header>

          <div className="mt-12 space-y-8 text-base leading-8 text-gray-800">
            {writing.content.map((block, index) => {
              if (block.type === "heading") {
                const Heading = block.level === 2 ? "h2" : "h3";
                return <Heading key={index} className="pt-6 font-instrument text-3xl leading-tight text-gray-900">{block.text}</Heading>;
              }
              if (block.type === "image") {
                return (
                  <figure key={index} className="my-12">
                    <div className="relative aspect-[4/3] overflow-hidden bg-gray-200">
                      <Image src={block.src} alt={block.alt} fill sizes="(max-width: 768px) 100vw, 768px" className="object-cover" />
                    </div>
                    {block.caption ? <figcaption className="mt-3 text-sm leading-6 text-gray-500">{block.caption}</figcaption> : null}
                  </figure>
                );
              }
              return (
                <p key={index}>
                  {block.parts.map((part, partIndex) =>
                    part.type === "link" ? (
                      <Link key={partIndex} href={part.href} className="underline underline-offset-4 hover:text-gray-500">{part.text}</Link>
                    ) : (
                      <span key={partIndex}>{part.text}</span>
                    ),
                  )}
                </p>
              );
            })}
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
