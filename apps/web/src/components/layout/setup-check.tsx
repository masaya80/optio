"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

export function SetupCheck() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    // Optio Local uses the paired machine's CLI login. The pod credential
    // wizard is still available at /setup. This does not change authentication.
    if (pathname === "/setup" || process.env.NEXT_PUBLIC_OPTIO_LOCAL_FIRST === "1") return;

    api
      .getSetupStatus()
      .then((res) => {
        if (!res.isSetUp) {
          router.replace("/setup");
        }
      })
      .catch(() => {
        // API not reachable — don't redirect, let user see the dashboard
      });
  }, [pathname, router]);

  return null;
}
