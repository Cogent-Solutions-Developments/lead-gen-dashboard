"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, GitFork } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildCampaignDetailHref } from "@/lib/campaignNavigation";
import { getCampaignLineage, type CampaignLineage, type CampaignReference } from "@/lib/campaignReuse";
import type { Persona } from "@/lib/persona";
import { playgroundHref } from "@/lib/playgroundScope";

export function CampaignReferenceMetadata({ campaign }: { campaign: CampaignReference }) {
  const eventDate = campaign.eventDate && new Date(`${campaign.eventDate}T00:00:00`).toLocaleDateString(undefined, {
    dateStyle: "medium",
  });
  const createdAt = campaign.createdAt && new Date(campaign.createdAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  const metadata = [
    campaign.category,
    eventDate && `Event ${eventDate}`,
    createdAt && `Created ${createdAt}`,
  ].filter(Boolean);

  return metadata.length > 0 && <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{metadata.join(" · ")}</p>;
}

function CampaignReferenceLink({ campaign }: { campaign: CampaignReference }) {
  return (
    <div className="min-w-0">
      <Link
        href={playgroundHref(buildCampaignDetailHref(campaign.id, 1))}
        className="inline-flex max-w-full items-start gap-1.5 break-words text-sm font-semibold text-blue-700 underline-offset-4 hover:underline dark:text-blue-300"
      >
        <span className="min-w-0">{campaign.name}</span>
        <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      </Link>
      <CampaignReferenceMetadata campaign={campaign} />
    </div>
  );
}

export function CampaignLineagePanel({ campaignId, persona }: { campaignId: string; persona: Persona }) {
  const [lineage, setLineage] = useState<CampaignLineage | null>(null);
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getCampaignLineage(campaignId, persona, 0, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setLineage(data);
        setOffset(data.clones.length);
      })
      .catch((error: { status?: number }) => {
        if (!controller.signal.aborted && error.status !== 404) setError("Related campaigns could not be loaded.");
      });
    return () => controller.abort();
  }, [attempt, campaignId, persona]);

  async function loadMore() {
    if (!lineage || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const page = await getCampaignLineage(campaignId, persona, offset);
      const knownIds = new Set(lineage.clones.map((clone) => clone.id));
      setLineage({ ...page, clones: [...lineage.clones, ...page.clones.filter((clone) => !knownIds.has(clone.id))] });
      setOffset(offset + page.clones.length);
    } catch {
      setError("More clones could not be loaded.");
    } finally {
      setLoadingMore(false);
    }
  }

  if (!lineage && !error) return null;
  if (lineage && !lineage.isClone && !lineage.sourceCampaign && !lineage.clones.length) return null;

  return (
    <section aria-labelledby="campaign-lineage-title" className="mt-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 dark:border-blue-900/80 dark:bg-blue-950/30">
      <h2 id="campaign-lineage-title" className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        <GitFork className="h-4 w-4 text-blue-700 dark:text-blue-300" aria-hidden="true" />
        Related campaigns
      </h2>
      {lineage && (
        <div className="mt-2 space-y-3">
          {(lineage.isClone || lineage.sourceCampaign) && (
            <div>
              <h3 className="mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">Cloned from</h3>
              {lineage.sourceCampaign
                ? <CampaignReferenceLink campaign={lineage.sourceCampaign} />
                : <p className="text-sm text-zinc-700 dark:text-zinc-300">Source campaign unavailable</p>}
            </div>
          )}
          {lineage.clones.length > 0 && (
            <div>
              <h3 className="mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">Clones of this campaign</h3>
              <ul className="divide-y divide-blue-200/70 dark:divide-blue-900/70">
                {lineage.clones.map((clone) => (
                  <li key={clone.id} className="py-2 first:pt-0 last:pb-0"><CampaignReferenceLink campaign={clone} /></li>
                ))}
              </ul>
              {lineage.hasMore && (
                <Button type="button" variant="outline" size="sm" className="mt-3" disabled={loadingMore} onClick={loadMore}>
                  {loadingMore ? "Loading clones…" : "Show more clones"}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {error && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          <p role="alert">{error}</p>
          {!lineage && (
            <Button type="button" variant="outline" size="sm" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>
              Retry
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
