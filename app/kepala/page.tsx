"use client";

import { RingkasanAsuransi } from "@/components/Asuransi";
import { DashboardRuang } from "@/components/DashboardRuang";
import { Loading } from "@/components/Loading";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/controllers/AuthProvider";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtWaktu } from "@/lib/format";

export default function DashboardPage() {
  const { profile } = useAuth();
  const { data, siap, id_ruang } = useRuang();

  return (
    <>
      <PageHeader title="Dashboard Ruang" subtitle={`Ruang ${id_ruang}, per ${fmtWaktu(new Date().toISOString())} WIB`} />
      {siap ? (
        <>
          <DashboardRuang data={data} nama={profile!.nama.split(" ")[0]} />
          <RingkasanAsuransi />
        </>
      ) : (
        <Loading />
      )}
    </>
  );
}
