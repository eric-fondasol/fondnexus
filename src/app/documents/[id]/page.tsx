import { Suspense } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { parseNorms } from "@/lib/norms";
import { Workspace } from "./workspace";

export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <DocumentView params={params} />
    </Suspense>
  );
}

async function DocumentView({ params }: { params: PageProps<"/documents/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireUser();
  const doc = await db.document.findFirst({
    where: { id, ownerId: user.id },
    include: { sections: { orderBy: { position: "asc" } } },
  });
  if (!doc) notFound();

  return (
    <Workspace
      documentId={doc.id}
      initial={{
        title: doc.title,
        brief: doc.brief,
        missionKey: doc.missionType,
        norms: parseNorms(doc.norms),
        sections: doc.sections.map(({ id, key, title, mode, notes, content }) => ({ id, key, title, mode, notes, content })),
      }}
    />
  );
}

/** Silhouette des trois volets pendant le chargement du rapport. */
function WorkspaceSkeleton() {
  return (
    <div className="pageLoading grid h-[calc(100dvh-4rem)] grid-cols-[17rem_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-2 border-r border-border bg-card p-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="bone h-10 rounded-lg" style={{ ["--i" as string]: i }} />
        ))}
      </div>
      <div className="space-y-5 p-6">
        <div className="bone h-40 rounded-2xl" />
        <div className="bone h-72 rounded-2xl" style={{ ["--i" as string]: 1 }} />
      </div>
      <div className="bg-secondary p-6">
        <div className="h-full rounded-md bg-white" />
      </div>
    </div>
  );
}
