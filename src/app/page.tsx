import { Suspense } from "react";
import Link from "next/link";
import { ArrowRightIcon, FileTextIcon, PlusIcon } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getMission } from "@/lib/missions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { createReport } from "./documents/actions";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-8 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow mb-2">NF P 94-500 · Missions G1 à G5</div>
          <h1 className="font-heading text-[clamp(2.2rem,1.5rem+3vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
            Mes <span className="text-brand">rapports</span>
          </h1>
          <p className="mt-3 max-w-[60ch] text-[15px] text-muted-foreground">
            Choisissez la mission, retenez les normes, puis rédigez chaque section vous-même ou avec l&apos;IA. Le
            rapport se construit sous vos yeux.
          </p>
        </div>
        <form action={createReport}>
          <Button type="submit" variant="brand" size="lg" className="h-11 rounded-full px-5 text-[15px]">
            <PlusIcon className="size-5" strokeWidth={2.5} />
            Nouveau rapport
          </Button>
        </form>
      </div>
      <Suspense fallback={<div className="bone mt-8 h-48 rounded-2xl" />}>
        <DocumentList />
      </Suspense>
    </div>
  );
}

async function DocumentList() {
  const user = await requireUser();
  const documents = await db.document.findMany({
    where: { ownerId: user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, missionType: true, updatedAt: true },
  });

  if (documents.length === 0) {
    return (
      <Empty className="mt-8 rounded-2xl border border-dashed bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileTextIcon />
          </EmptyMedia>
          <EmptyTitle>Aucun rapport pour l&apos;instant</EmptyTitle>
          <EmptyDescription>
            Créez votre premier rapport avec « Nouveau rapport » : mission G2 AVP par défaut, modifiable ensuite.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Card className="mt-8 gap-0 rounded-2xl py-0">
      <CardHeader className="flex items-center justify-between border-b py-4">
        <CardTitle className="font-heading text-base font-bold">Derniers rapports</CardTitle>
        <span className="eyebrow">{documents.length} rapport(s)</span>
      </CardHeader>
      <CardContent className="px-0">
        <ul className="divide-y divide-border">
          {documents.map((doc) => {
            const mission = getMission(doc.missionType);
            return (
              <li key={doc.id}>
                <Link
                  href={`/documents/${doc.id}`}
                  className="group flex min-h-16 items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/60 sm:px-5"
                >
                  <Badge className="w-20 shrink-0 justify-center bg-brand-soft font-mono text-brand-ink">{mission.label}</Badge>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{doc.title}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{mission.name}</span>
                  </span>
                  <span className="hidden text-[13px] text-muted-foreground tabular sm:inline">
                    {dateFormat.format(doc.updatedAt)}
                  </span>
                  <ArrowRightIcon className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
