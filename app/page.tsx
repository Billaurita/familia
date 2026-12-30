"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/Loading";
import { beranda, useAuth } from "@/controllers/AuthProvider";

export default function Home() {
  const { profile, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading) router.replace(profile ? beranda(profile) : "/login");
  }, [loading, profile, router]);
  return <Loading />;
}
