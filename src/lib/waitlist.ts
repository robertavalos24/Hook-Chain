import { readReply, whyNotSaved } from "./studioSave";

/**
 * Puts a customer on the waitlist for a colour or option that isn't ready yet.
 * It fails, with the sentence to show them, unless the studio has their email.
 */
export async function joinWaitlist(entry: { variationName: string; customerEmail: string; stepId?: string; optionId?: string }): Promise<void> {
  const reply = await readReply(
    fetch("/api/waitlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry)
    })
  );
  if (!reply.ok) throw new Error(whyNotSaved(reply, "Could not join waitlist. Please try again."));
}
