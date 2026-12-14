"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { Decision } from "@/types";

/** The checker's half of both maker-checker steps. Anything but an approval needs a comment. */
export function ReviewDialog({ title, description, blocked, allowChanges, busy, onDecide, onClose, children }: {
  title: string;
  description: React.ReactNode;
  blocked?: string;
  allowChanges?: boolean;
  busy: boolean;
  onDecide: (decision: Decision, comment: string) => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const decide = (decision: Decision) => {
    const text = comment.trim();
    if (decision !== "approve" && !text) return setError(decision === "reject" ? "Say why you're rejecting it." : "Say what needs to change.");
    onDecide(decision, text);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <Field id="review-comment" label="Comment" error={error} hint={`Needed if you reject${allowChanges ? " or ask for changes" : ""}. The other side sees it.`}>
          <Textarea id="review-comment" value={comment} onChange={(e) => { setComment(e.target.value); setError(""); }} />
        </Field>
        {blocked && <p className="text-sm text-destructive">{blocked}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="destructive" disabled={busy} onClick={() => decide("reject")}>Reject</Button>
          {allowChanges && <Button variant="outline" disabled={busy} onClick={() => decide("changes")}>Request changes</Button>}
          <Button disabled={!!blocked} loading={busy} onClick={() => decide("approve")}>Approve</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
