"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function DeleteAccountCard({ email }: { email: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch("/api/account/delete", { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error ?? "Unable to delete account.");
        return;
      }
      toast.success("Your account and all saved data have been permanently deleted.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Network error deleting account.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="border-destructive/35">
      <CardHeader>
        <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
        <CardDescription>
          Permanently delete your account ({email}), uploaded resumes, job listings, applications, tailored cover letters, and usage records. This action cannot be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!confirming ? (
          <Button variant="destructive" onClick={() => setConfirming(true)}>
            <Trash2 className="h-4 w-4" /> Delete My Account & Data
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="destructive" disabled={deleting} onClick={() => void handleDelete()}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Yes, Permanently Delete Everything
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={deleting}>
              Cancel
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
