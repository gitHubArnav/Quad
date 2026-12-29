import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/legal/LegalDocument";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalDocument title="Terms of Service" lastUpdated="01/01/2027">
      <LegalSection title="1. Who we are">
        <p>Quad is an independent project built and run by two UCLA students, Krishiv Jaiswal and Arnav Tiwari (&ldquo;Quad&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). Quad is not a company.</p>
        <p>Contact: <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a></p>
      </LegalSection>
      <LegalSection title="2. Accepting these terms">
        <p>By creating an account or using Quad, you agree to these Terms, our Privacy Policy, our Acceptable Use Policy and our Disclaimer.</p>
        <p>If you do not agree, please do not use Quad.</p>
      </LegalSection>
      <LegalSection title="3. What Quad is">
        <p>Quad helps students find student organizations, see recruitment dates and events, keep track of their applications, and, for clubs that use it, apply through Quad&apos;s applicant portal.</p>
        <p>Clubs can keep a club page and, if they choose, receive and review applications on Quad.</p>
      </LegalSection>
      <LegalSection title="4. Not affiliated with UCLA">
        <p>Quad is not owned, operated, sponsored or endorsed by the University of California, Los Angeles (UCLA) or the Regents of the University of California, and is not an official university platform.</p>
        <p>Clubs appear on Quad only after agreeing to be listed. A club&apos;s partnership with Quad does not mean UCLA endorses Quad.</p>
        <p>See our <a className="underline underline-offset-4" href="/disclaimer">Disclaimer</a>.</p>
      </LegalSection>
      <LegalSection title="5. Who can use Quad">
        <p>You must be at least 13 years old to use Quad.</p>
        <p>Quad is built for current and incoming university students and the officers of student organizations.</p>
        <p>If you are under 18, you confirm that a parent or guardian is aware of and agrees to your use of Quad.</p>
      </LegalSection>
      <LegalSection title="6. Your account">
        <p>You sign in with a one-time code sent to your email.</p>
        <p>Keep access to that email secure, because anyone who can read it can sign in as you.</p>
        <p>Give accurate information, use only your own account, and tell us at <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a> if you think someone else has accessed it.</p>
        <p>Club officer access is granted by Quad only to people who confirm they represent a club.</p>
        <p>If you use Quad on behalf of a club, you confirm you are authorized to do so.</p>
      </LegalSection>
      <LegalSection title="7. Club information">
        <p>Club details on Quad come from the UCLA student organization directory, the clubs themselves, the Quad team and student suggestions.</p>
        <p>Dates, deadlines, requirements and descriptions can change and may be incomplete or wrong.</p>
        <p>Always check important details with the club before relying on them.</p>
        <p>Quad is not responsible for a club&apos;s decisions, events or recruitment process.</p>
      </LegalSection>
      <LegalSection title="8. Applications through Quad">
        <p><strong>For students:</strong></p>
        <p>When you submit an application through Quad, the club you apply to can see your submission, your resume and basic profile details (name, email, year and majors).</p>
        <p>Clubs may download a copy, and Quad cannot delete copies a club has already downloaded.</p>
        <p>Clubs alone decide who they accept. Quad does not guarantee any interview, offer or outcome, and is not responsible for a club&apos;s decisions or how it communicates them.</p>
        <p>You can withdraw a submitted application while the club&apos;s deadline is open, where the club allows it.</p>
        <p><strong>For clubs:</strong></p>
        <p>You may use applicant information from Quad only to run your own club&apos;s recruitment.</p>
        <p>Do not sell it, share it outside your club&apos;s recruiting team, or use it to contact applicants about unrelated matters.</p>
        <p>Delete downloaded applicant data when you no longer need it for recruitment.</p>
        <p>You are responsible for your club&apos;s application questions, decisions and communications, and for complying with UCLA&apos;s rules for student organizations.</p>
      </LegalSection>
      <LegalSection title="9. Content and intellectual property">
        <p><strong>Your content:</strong></p>
        <p>You keep ownership of what you upload or write on Quad, including essays, resumes, notes and suggestions.</p>
        <p>You give Quad permission to store, display and process that content only as needed to run Quad for you, including sending your submitted applications to the clubs you choose.</p>
        <p>For club information and corrections you submit, you also allow us to publish and edit them on club pages.</p>
        <p><strong>Quad&apos;s content:</strong></p>
        <p>Quad&apos;s name, logo, design, code and original text belong to Quad&apos;s operators or their licensors.</p>
        <p>You may not copy or reuse them except as these Terms allow or the law permits.</p>
        <p><strong>Others&apos; marks:</strong></p>
        <p>Club names, club logos and the UCLA name belong to their owners.</p>
        <p>Quad uses club names and information to identify clubs and claims no ownership of them.</p>
        <p><strong>Copyright complaints:</strong></p>
        <p>If you believe something on Quad infringes your copyright or trademark, email <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a> with what it is, where it appears and how to reach you.</p>
        <p>We will review it and remove material where appropriate.</p>
      </LegalSection>
      <LegalSection title="10. Acceptable use">
        <p>You agree to follow our <a className="underline underline-offset-4" href="/acceptable-use">Acceptable Use Policy</a>.</p>
        <p>In short: no spam, harassment, impersonation, scraping, attempts to access other people&apos;s data, or misuse of applicant information.</p>
      </LegalSection>
      <LegalSection title="11. Third-party sites and services">
        <p>Quad links to club websites, external application forms and other services.</p>
        <p>Those services are run by others under their own terms and privacy policies.</p>
        <p>We do not control them and are not responsible for them.</p>
      </LegalSection>
      <LegalSection title="12. Changes to Quad">
        <p>Quad is a student project.</p>
        <p>Features may change, pause or end, and the service may sometimes be unavailable.</p>
        <p>If we plan to shut Quad down, we will try to give reasonable notice so you can export your data from Settings.</p>
      </LegalSection>
      <LegalSection title="13. Ending your use">
        <p>You can delete your account at any time in Settings.</p>
        <p>We may suspend or remove an account, a club page or content if it breaks these Terms or the Acceptable Use Policy, puts others at risk, or if the law requires it.</p>
        <p>Where reasonable, we will tell you why.</p>
      </LegalSection>
      <LegalSection title="14. Disclaimers">
        <p>Quad is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;.</p>
        <p>To the extent the law allows, we make no promises that Quad will be uninterrupted, error-free or secure, or that information on it is accurate, complete or current.</p>
      </LegalSection>
      <LegalSection title="15. Limitation of liability">
        <p>To the extent the law allows, Quad&apos;s operators are not liable for indirect or consequential losses, or for losses caused by clubs, other users or third-party services, including a missed deadline or an application decision.</p>
        <p>Nothing in these Terms limits liability that cannot be limited by law.</p>
      </LegalSection>
      <LegalSection title="16. Indemnity">
        <p>If you use Quad on behalf of a club and misuse applicant data or break these Terms, you are responsible for claims that result.</p>
      </LegalSection>
      <LegalSection title="17. Governing law and disputes">
        <p>These Terms are governed by the laws of the State of California.</p>
        <p>If you have a concern or disagreement about Quad, please contact us first at <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a>, and we will work with you in good faith to resolve it informally.</p>
      </LegalSection>
      <LegalSection title="18. Changes to these terms">
        <p>We may update these Terms.</p>
        <p>We will change the &ldquo;Last updated&rdquo; date and, for material changes, notify you by email or on the website before they take effect.</p>
        <p>Continuing to use Quad after that means you accept the updated Terms.</p>
      </LegalSection>
      <LegalSection title="19. Contact">
        <p>Krishiv Jaiswal and Arnav Tiwari, operators of Quad.</p>
        <p><a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a></p>
      </LegalSection>
    </LegalDocument>
  );
}
