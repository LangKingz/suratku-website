import { Login } from "@/components/auth";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <Login
      next={
        typeof next === "string" &&
        /^\/(dashboard|admin(\/templates\/[\w-]+)?|profile|settings|templates(\?use=[\w-]+)?|editor\/[\w-]+(\?print=1)?)$/.test(
          next,
        )
          ? next
          : "/dashboard"
      }
    />
  );
}
