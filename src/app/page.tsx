"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    async function checkAuth() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        router.replace("/dashboard");
      } else {
        router.replace("/login");
      }
    }

    checkAuth();
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <p className="text-sm text-gray-500">Redirection vers Recouvre Pro...</p>
    </main>
  );
}
