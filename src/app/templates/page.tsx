import { Gallery } from "@/components/catalog";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ use?: string }>;
}) {
  return (
    <main className="shell section">
      <h1>Galeri template</h1>
      <p className="muted">
        Pilih desain surat, lalu sesuaikan isinya dengan pekerjaan yang Anda
        tuju.
      </p>
      <Gallery useId={(await searchParams).use} />
    </main>
  );
}
