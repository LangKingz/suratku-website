import { Dashboard } from "@/components/dashboard";
import { Guard } from "@/components/auth";
export default function Page() {
  return (
    <Guard>
      <Dashboard />
    </Guard>
  );
}
