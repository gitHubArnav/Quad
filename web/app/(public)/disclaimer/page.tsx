import type { Metadata } from "next";
import { LegalDocument, LegalList, LegalSection } from "@/components/legal/LegalDocument";

export const metadata: Metadata = { title: "Disclaimer" };

export default function DisclaimerPage() {
  return (
    <LegalDocument title="Disclaimer">
      <p>Quad is an independent student project.</p>
      <p>It is not affiliated with, sponsored by or endorsed by UCLA.</p>
      <LegalSection title="Independent student project">
        <p>Quad was built and is run by two UCLA students, Krishiv Jaiswal and Arnav Tiwari, on their own.</p>
        <p>It is not owned, operated, sponsored, endorsed, administered or maintained by the University of California, Los Angeles (UCLA), the Regents of the University of California, or any UCLA department, office or student government.</p>
        <p>Quad is not a registered student organization, and it is not an official UCLA tool for recruitment, admissions or student organizations.</p>
        <p>The official UCLA directory of student organizations is run by Student Organizations, Leadership and Engagement (SOLE).</p>
      </LegalSection>
      <LegalSection title="Clubs listed on Quad">
        <p>Clubs appear on Quad only after they have agreed to be listed.</p>
        <p>A listing means the club has partnered with Quad for its club page, its application portal, or both.</p>
        <p>It does not mean that UCLA endorses Quad or any club&apos;s partnership with Quad.</p>
      </LegalSection>
      <LegalSection title="Names and trademarks">
        <p>&ldquo;UCLA&rdquo;, &ldquo;University of California&rdquo;, &ldquo;Bruin&rdquo; and related names and marks belong to the Regents of the University of California.</p>
        <p>Club names and logos belong to their clubs.</p>
        <p>Quad uses these names only to identify the university and the clubs it lists, and claims no ownership of them.</p>
        <p>Quad does not use UCLA logos or seals.</p>
      </LegalSection>
      <LegalSection title="Accuracy of club information">
        <p>Club descriptions, deadlines, events, requirements and essay prompts come from the SOLE directory, from clubs, from the Quad team and from student suggestions.</p>
        <p>They can change without notice and may be incomplete, out of date or wrong.</p>
        <LegalList>
          <li>Check important dates and requirements with the club before you rely on them.</li>
          <li>Quad is not responsible for missed deadlines caused by information that was wrong or changed.</li>
          <li>Clubs make their own recruitment decisions. Quad does not influence or guarantee them.</li>
        </LegalList>
        <p><strong>Spot something wrong?</strong></p>
        <p>Email <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a>.</p>
      </LegalSection>
      <LegalSection title="Other websites">
        <p>Club websites, external application forms and other linked sites are run by their owners.</p>
        <p>Quad does not control them and is not responsible for their content or how they handle your information.</p>
        <p>Read their privacy policies before sharing information with them.</p>
      </LegalSection>
      <LegalSection title="Questions">
        <p><a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a></p>
      </LegalSection>
    </LegalDocument>
  );
}
