import Image from "next/image";
import Link from "next/link";
import Header from "@/components/header";
import Footer from "@/components/footer";
import { PostHogPageView } from "@/components/posthog-provider";
import { writings } from "@/data/writings";

export const metadata = {
  title: "Writings | V1 at Michigan",
  description: "Original essays from the V1 at Michigan community.",
};

export default function WritingsPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <PostHogPageView />
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <header className="mb-12 max-w-2xl">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-gray-500">V1 at Michigan</p>
          <h1 className="font-instrument text-5xl tracking-tight text-gray-900 md:text-6xl">Writings</h1>
          <p className="mt-4 text-base leading-7 text-gray-600">
            Original, long-form essays from the people building, learning, and making their way through the V1 community.
          </p>
        </header>

        {writings.length > 0 ? (
          <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2">
            {writings.map((writing) => (
              <article key={writing.slug} className="group">
                <Link href={`/writings/${writing.slug}`} className="block">
                  {writing.image ? (
                    <div className="relative mb-5 aspect-[4/3] overflow-hidden bg-gray-200">
                      <Image
                        src={writing.image.src}
                        alt={writing.image.alt}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    </div>
                  ) : null}
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-gray-500">
                    <span>{writing.author}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={writing.date}>{writing.date}</time>
                  </div>
                  <h2 className="mt-3 font-instrument text-3xl leading-tight text-gray-900 group-hover:underline md:text-4xl">
                    {writing.title}
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-gray-600">{writing.description}</p>
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <section className="border-y border-gray-300 py-20 text-center" aria-label="Writings coming soon">
            <p className="font-instrument text-3xl text-gray-900">The first essay is on its way.</p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-gray-600">
              We are preparing the first piece for this collection. Check back soon for original writing from V1 at Michigan.
            </p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
