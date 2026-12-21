import Link from "next/link";
import { ArrowLeftIcon, ScanSearchIcon } from "lucide-react";
import { MISSION_STAGES, shortMissionName } from "@/lib/mission-stages";
import { createReport } from "../actions";
import { MissionCardButton } from "./mission-card-button";

/** Premier écran d'un nouveau rapport : choix du type de document (mission NF P 94-500). */
export default function NewReportPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-8 lg:pt-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        Mes rapports
      </Link>
      <div className="mt-4">
        <div className="eyebrow mb-2">Nouveau rapport · NF P 94-500</div>
        <h1 className="font-heading text-[clamp(2rem,1.4rem+2.5vw,3.4rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
          Quel <span className="text-brand">type de document</span> ?
        </h1>
        <p className="mt-3 max-w-[62ch] text-[15px] text-muted-foreground">
          Le type de document fixe la structure du rapport : ses sections et ce que chacune doit contenir.
        </p>
      </div>

      <ol className="mt-8 space-y-8">
        {MISSION_STAGES.map((stage) => (
          <li key={stage.key}>
            <div className="mb-3 flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-heading text-sm font-extrabold text-white">
                {stage.step ?? <ScanSearchIcon className="size-4" strokeWidth={2.5} />}
              </span>
              <h2 className="font-heading text-lg font-bold tracking-tight">{stage.title}</h2>
              {stage.detail && <Chip>{stage.detail}</Chip>}
            </div>

            <div className="space-y-4">
              {stage.groups.map((group, g) => (
                <div key={g}>
                  {group.detail && <Chip className="mb-2">{group.detail}</Chip>}
                  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {group.missions.map((m) => (
                      <li key={m.key}>
                        <form action={createReport.bind(null, m.key)} className="h-full">
                          <MissionCardButton
                            label={m.label}
                            name={shortMissionName(m.name)}
                            summary={m.summary}
                            sectionCount={m.sections.length}
                          />
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Chip({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`inline-block rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground ${className}`}
    >
      {children}
    </span>
  );
}
