import { Guard } from "@/components/auth";
import { TemplateBuilder } from "@/components/template-builder";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Guard admin>
      <TemplateBuilder id={id} />
    </Guard>
  );
}
