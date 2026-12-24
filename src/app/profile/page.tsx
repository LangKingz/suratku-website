import { Guard } from "@/components/auth";
import { Profile } from "@/components/profile";
export default function Page() {
  return (
    <Guard>
      <Profile />
    </Guard>
  );
}
