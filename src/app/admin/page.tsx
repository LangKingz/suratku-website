import { Guard } from "@/components/auth";
import { Admin } from "@/components/admin";
export default function Page() {
  return (
    <Guard admin>
      <Admin />
    </Guard>
  );
}
