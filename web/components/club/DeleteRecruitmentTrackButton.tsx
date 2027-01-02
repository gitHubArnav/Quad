"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteRecruitmentTrack } from "@/app/(app)/actions/recruitment";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

export function DeleteRecruitmentTrackButton({ clubId, trackId, trackName }: { clubId: string; trackId: string; trackName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const remove = () => {
    const form = new FormData();
    form.set("clubId", clubId);
    form.set("id", trackId);
    setError("");
    startTransition(async () => {
      const result = await deleteRecruitmentTrack(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  };

  return <>
    <Button variant="danger" size="md" onClick={() => setOpen(true)}>Delete track</Button>
    <ConfirmDialog
      open={open}
      onClose={() => { if (!pending) { setOpen(false); setError(""); } }}
      title={`Delete “${trackName}”?`}
      body="Applicants who selected this track will have it removed from their application. Questions assigned to this track will become questions for all tracks."
      confirmLabel={pending ? "Deleting…" : "Delete track"}
      danger
      loading={pending}
      onConfirm={remove}
    >
      {error && <p role="alert" className="mt-3 text-[14px] text-danger-700">{error}</p>}
    </ConfirmDialog>
  </>;
}
