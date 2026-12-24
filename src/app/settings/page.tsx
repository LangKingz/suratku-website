import { Guard } from "@/components/auth";
import { Settings } from "@/components/settings";

export default function Page() {
  return (
    <Guard>
      <Settings />
    </Guard>
  );
}
