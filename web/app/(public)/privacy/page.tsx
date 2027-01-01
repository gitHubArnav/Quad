import type { Metadata } from "next";
import { LegalDocument, LegalList, LegalSection, LegalTable } from "@/components/legal/LegalDocument";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy" lastUpdated="01/01/2027">
      <LegalSection title="1. Who we are">
        <p>Quad is an independent student project.</p>
        <p>It is not affiliated with UCLA.</p>
        <p>Questions go to <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a>.</p>
      </LegalSection>
      <LegalSection title="2. What we collect">
        <p><strong>When you create an account:</strong></p>
        <p>Your email address.</p>
        <p>We suggest a display name from it, which you can change.</p>
        <p><strong>When you set up your profile (you choose what to fill in):</strong></p>
        <LegalList>
          <li>Your year</li><li>Majors</li><li>Minors</li><li>Interests</li><li>Goals</li><li>Weekly hours</li><li>The kind of clubs you want</li><li>The days you&apos;re available</li><li>An optional profile photo</li>
        </LegalList>
        <p><strong>When you use Quad:</strong></p>
        <LegalList>
          <li>Clubs you save, dismiss or track</li><li>Tracker status and its history</li><li>Your notes</li><li>Coffee chat and interview times</li><li>Reminders</li><li>Personal calendar events</li><li>Your settings</li>
        </LegalList>
        <p><strong>Automatically:</strong></p>
        <p>Which club pages you view and when, so we can show &ldquo;Recently viewed&rdquo;.</p>
        <p><strong>When you apply through Quad:</strong></p>
        <p>Your answers to the club&apos;s questions and your resume (PDF).</p>
        <p>The club then adds decisions such as coffee chat, interview, accepted, waitlisted or rejected.</p>
        <p><strong>When you contact us:</strong></p>
        <p>Feedback and corrections you send about clubs.</p>
        <p><strong>Club officers:</strong></p>
        <p>The same account information, plus the club information you add.</p>
        <p>We do not ask for passwords, payment details, government IDs or student ID numbers.</p>
      </LegalSection>
      <LegalSection title="3. How we use it">
        <LegalList>
          <li>To run your account and sign you in with one-time codes.</li>
          <li>To recommend clubs. Matches use a simple score that compares your interests, majors, goals and time with each club&apos;s category and tags, and each match shows why it appeared.</li>
          <li>To show your tracker, calendar and reminders, and to send reminder emails if you turn them on.</li>
          <li>To send your application to the club you choose.</li>
          <li>To fix problems, answer feedback and keep Quad secure.</li>
        </LegalList>
        <p>We do not sell your information, we do not show ads, and we do not use your data for advertising.</p>
      </LegalSection>
      <LegalSection title="4. Who can see it">
        <LegalList>
          <li><strong>You:</strong> You can see and export your data from Settings.</li>
          <li><strong>Clubs you apply to:</strong> They see your submitted answers, your resume and your name, email, year and majors. They never see drafts you haven&apos;t submitted. Clubs can download applications, including a resume link valid for 7 days. Copies a club downloads are held by that club, and we cannot delete them.</li>
          <li><strong>The Quad team:</strong> can access account details and submitted applications or resumes when needed to operate, support, or secure Quad.</li>
          <li><strong>Anyone with your profile photo link:</strong> Can view the photo, because photos are stored publicly.</li>
          <li><strong>Anyone you give your calendar feed link:</strong> Can see the events in your Quad calendar. You can reset the link in Settings.</li>
          <li><strong>Others, if the law requires:</strong> For example, in response to a valid legal request.</li>
        </LegalList>
        <p>If Quad is ever transferred to new operators, your information may go with it under this policy, and we will tell you first.</p>
      </LegalSection>
      <LegalSection title="5. Service providers">
        <p>These companies process data for us to run Quad. Each has its own privacy terms.</p>
        <LegalTable>
          <thead className="bg-surface-sunken text-ink"><tr>{["Provider", "What it does", "Data involved"].map((x) => <th key={x} className="border-b border-rule px-3 py-2 font-semibold">{x}</th>)}</tr></thead>
          <tbody>
            <tr><td className="border-b border-rule px-3 py-2">Database and file storage provider</td><td className="border-b border-rule px-3 py-2">Database, file storage, sign-in</td><td className="border-b border-rule px-3 py-2">Everything stored in your account</td></tr>
            <tr><td className="border-b border-rule px-3 py-2">Hosting provider</td><td className="border-b border-rule px-3 py-2">Hosting and scheduled jobs</td><td className="border-b border-rule px-3 py-2">Requests to the site, including IP addresses in server logs</td></tr>
            <tr><td className="px-3 py-2">Resend</td><td className="px-3 py-2">Sends sign-in code emails, and reminder emails if you turn them on</td><td className="px-3 py-2">Your email address, sign-in codes and reminder text</td></tr>
            <tr><td className="px-3 py-2">Google</td><td className="px-3 py-2">Creates and syncs the Quad calendar in your Google account, if you connect it</td><td className="px-3 py-2">Your Google account email and the Quad events and reminders you choose to sync</td></tr>
          </tbody>
        </LegalTable>
      </LegalSection>
      <LegalSection title="6. Google Calendar">
        <p>If you choose to connect Google Calendar in Settings, Quad creates a separate calendar in your Google account and syncs Quad events and reminders to that calendar. Quad does not read or change your other Google calendars.</p>
        <p>Quad stores the Google authorization needed to keep that calendar in sync. You can disconnect at any time in Settings. Disconnecting revokes Quad&apos;s access and removes its sync data; you can also choose whether to delete the Quad calendar from Google.</p>
      </LegalSection>
      <LegalSection title="7. Cookies and browser storage">
        <p>Quad uses a small number of first-party cookies and browser storage.</p>
        <p>It does not use analytics, advertising or tracking cookies, and no third party tracks you across sites through Quad.</p>
        <LegalTable>
          <thead className="bg-surface-sunken text-ink"><tr>{["Name or type", "Purpose", "How long"].map((x) => <th key={x} className="border-b border-rule px-3 py-2 font-semibold">{x}</th>)}</tr></thead>
          <tbody>
            <tr><td className="border-b border-rule px-3 py-2">Sign-in cookies</td><td className="border-b border-rule px-3 py-2">Keep you signed in</td><td className="border-b border-rule px-3 py-2">Until you sign out or the session expires</td></tr>
            <tr><td className="border-b border-rule px-3 py-2">Appearance cookie</td><td className="border-b border-rule px-3 py-2">Remember your theme settings</td><td className="border-b border-rule px-3 py-2">1 year</td></tr>
            <tr><td className="px-3 py-2">Browser storage</td><td className="px-3 py-2">Remember view mode, calendar filters and whether you&apos;ve seen the welcome tour</td><td className="px-3 py-2">Until you clear it</td></tr>
          </tbody>
        </LegalTable>
        <p>Because Quad does not track you across other websites, it does not change its behavior in response to browser &ldquo;Do Not Track&rdquo; signals.</p>
        <p>Blocking cookies will stop you from signing in.</p>
        <p>A separate cookie policy is not needed while this stays true.</p>
        <p>If analytics or other tracking is ever added, this section and its date must be updated first.</p>
      </LegalSection>
      <LegalSection title="8. How long we keep it">
        <p>We keep your account data while your account is active. We do not currently set a separate automatic deletion date for inactive accounts or submitted applications.</p>
        <p>Server logs kept by our hosting provider follow that provider&apos;s retention.</p>
        <p>When account deletion completes, we delete your profile, saved and tracked clubs, notes, reminders, events, applications, essay answers, resumes and profile photo.</p>
        <p>Copies already downloaded by clubs are not affected.</p>
      </LegalSection>
      <LegalSection title="9. Your choices and rights">
        <LegalList>
          <li><strong>See and download your data:</strong> View your applications in Applicant Portal and export your profile, saved clubs, tracker details, reminders and personal events from Settings.</li>
          <li><strong>Change it:</strong> Edit your profile and settings at any time.</li>
          <li><strong>Delete it:</strong> Settings → Delete account, or email <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a>.</li>
          <li><strong>Emails:</strong> Reminder emails are off unless you turn them on, and every reminder email has an unsubscribe link. Sign-in codes are sent only when you request one.</li>
          <li><strong>Withdraw an application:</strong> Possible while the club&apos;s deadline is open, where the club allows it.</li>
        </LegalList>
        <p>We will answer privacy requests sent to <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a> within a week.</p>
      </LegalSection>
      <LegalSection title="10. Security">
        <p>We use access rules so you can only reach your own data and clubs only reach applications submitted to them.</p>
        <p>We keep resumes in private storage. Access is limited by account permissions: assigned officers can access applications for their club, and Quad administrators can access applications to operate and support the service.</p>
        <p>No system is completely secure, and we cannot guarantee that your information will never be accessed without permission.</p>
        <p>If we learn of a breach affecting your information, we will tell you as the law requires.</p>
      </LegalSection>
      <LegalSection title="11. Where your data is stored">
        <p>Quad&apos;s service providers may process or store data in different locations.</p>
      </LegalSection>
      <LegalSection title="12. Children">
        <p>Quad is for university students and is not meant for children under 13.</p>
        <p>We do not knowingly collect information from children under 13.</p>
        <p>If you believe a child under 13 has an account, email <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a> and we will delete it.</p>
      </LegalSection>
      <LegalSection title="13. Changes">
        <p>When this policy changes, we will update the &ldquo;Last updated&rdquo; date.</p>
        <p>For material changes, we will tell you by email or on the website before they take effect.</p>
      </LegalSection>
      <LegalSection title="14. Contact">
        <p>Quad Support</p>
        <p><a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a></p>
      </LegalSection>
    </LegalDocument>
  );
}
