export function sendNewSignupAlertAsync(params: {
  name: string;
  email: string;
  phone?: string | null;
  source?: string | null;
}) {
  const enabled = process.env.NOTIFY_ON_NEW_SIGNUP?.trim().toLowerCase() === "true";
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const toEmail = process.env.ALERT_TO_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim();

  if (!enabled || !resendKey || !toEmail) return;

  void (async () => {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "JobPilot AI <alerts@scriptwise.dev>",
          to: [toEmail],
          subject: `New JobPilot AI Signup: ${params.name} (${params.source || "direct"})`,
          text: [
            `New user joined JobPilot AI by ScriptWise (@stackbyankaj):`,
            `Name: ${params.name}`,
            `Email: ${params.email}`,
            `Mobile: ${params.phone || "Not provided"}`,
            `Source: ${params.source || "direct"}`,
          ].join("\n"),
        }),
      });
    } catch (err) {
      console.warn("[notify] Signup alert skipped:", err instanceof Error ? err.message : err);
    }
  })();
}
