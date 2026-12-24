import { Guard } from "@/components/auth";
import { TemplateBuilder } from "@/components/template-builder";

export default function Page() {
  return (
    <Guard admin>
      <TemplateBuilder />
    </Guard>
  );
}
