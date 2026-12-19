import type { Metadata } from "next";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Privacy" };

// TODO(owner): legal review. This plain-language page must be reviewed before launch.
export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-[680px] px-4 pb-24 pt-12 md:pt-16">
      <h1 className="display-m" tabIndex={-1}>
        Privacy
      </h1>
      <div className="mt-8 space-y-8 text-[15px] leading-[23px] text-ink-2">
        <section>
          <h2 className="h2 mb-2 text-ink">What we store</h2>
          <p>
            Your email address, your profile answers (year, majors, interests, goals and availability), the clubs you save and track, your
            notes, reminders and personal calendar events. We also log which club pages you view so we can show them under
            &ldquo;Recently viewed&rdquo;.
          </p>
        </section>
        <section>
          <h2 className="h2 mb-2 text-ink">Google Calendar</h2>
          <p>
            If you connect Google Calendar, Quad asks for the <code className="meta">calendar.app.created</code> scope plus your email address.
            That scope lets Quad create one calendar called &ldquo;Quad&rdquo; in your account and manage only the events inside it. Quad cannot
            read your other calendars. Your Google token is encrypted before it is stored. Disconnecting in Settings revokes Quad&apos;s access
            and can delete the Quad calendar.
          </p>
        </section>
        <section>
          <h2 className="h2 mb-2 text-ink">Email</h2>
          <p>We use your email to sign you in with a one-time code and to notify you when a club updates an application you submitted. If you turn them on, we also send reminders.</p>
        </section>
        <section>
          <h2 className="h2 mb-2 text-ink">No selling, no ads</h2>
          <p>Quad does not sell your data and does not show ads.</p>
        </section>
        <section>
          <h2 className="h2 mb-2 text-ink">Deleting your data</h2>
          <p>Go to Settings → Delete account. This removes your profile, saved and tracked clubs, notes, reminders, events and Google connection.</p>
        </section>
        {env.contactEmail && (
          <section>
            <h2 className="h2 mb-2 text-ink">Contact</h2>
            <p>
              <a className="text-blue-700 underline-offset-[3px] hover:underline" href={`mailto:${env.contactEmail}`}>
                {env.contactEmail}
              </a>
            </p>
          </section>
        )}
        <section id="how-it-works" className="scroll-mt-20 border-t border-rule pt-8">
          <h2 className="h2 mb-2 text-ink">How Quad works</h2>
          <p>
            The club list comes from the UCLA student organization directory. Club details such as recruitment dates and essay prompts are
            added by the Quad team and by students who suggest corrections. When something isn&apos;t known, Quad says so instead of guessing.
          </p>
          <p className="mt-3">
            Your matches come from a simple, explainable score: your interests, majors, goals and available time compared with each
            club&apos;s category and tags. Every match lists the reasons it was shown.
          </p>
          <p className="mt-3">
            Saving a club keeps it in Saved. Tracking a club adds it to your Tracker and, unless you turn it off, puts its events on your
            calendar and in your Google Calendar if you connected it.
          </p>
        </section>
      </div>
    </article>
  );
}
