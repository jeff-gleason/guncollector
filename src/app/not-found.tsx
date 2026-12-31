import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <h1 className="text-4xl">Nothing here</h1>
      <p>That page doesn&apos;t exist, or it was deleted.</p>
      <Link href="/" className="link">
        Back to your collections
      </Link>
    </main>
  );
}
