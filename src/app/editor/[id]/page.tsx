import { Guard } from "@/components/auth";
import { Editor } from "@/components/editor";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  const { id } = await params;
  return (
    <Guard>
      <Editor key={id} id={id} print={(await searchParams).print === "1"} />
    </Guard>
  );
}
