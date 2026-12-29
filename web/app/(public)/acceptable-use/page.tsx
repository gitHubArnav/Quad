import type { Metadata } from "next";
import { LegalDocument, LegalList, LegalSection } from "@/components/legal/LegalDocument";

export const metadata: Metadata = { title: "Acceptable Use Policy" };

export default function AcceptableUsePage() {
  return (
    <LegalDocument title="Acceptable Use Policy">
      <p>Part of the Terms of Service.</p>
      <p>Quad works because students trust it with applications and clubs trust it with recruiting.</p>
      <p>Please keep it that way.</p>
      <LegalSection title="Everyone">
        <p><strong>Don&apos;t:</strong></p>
        <LegalList>
          <li>Spam, send bulk messages, or use Quad to advertise.</li>
          <li>Harass, threaten, discriminate against or abuse anyone.</li>
          <li>Pretend to be someone else, or claim to represent a club you don&apos;t represent.</li>
          <li>Try to access accounts, applications or data that aren&apos;t yours, or get around access controls.</li>
          <li>Scrape, crawl or bulk-download Quad, or use bots or automated scripts, without our written permission.</li>
          <li>Upload malware, or interfere with Quad&apos;s servers or other people&apos;s use of it.</li>
          <li>Submit false or misleading club information, or content you don&apos;t have the right to share.</li>
          <li>Use Quad for anything illegal or against UCLA&apos;s rules for students and student organizations.</li>
        </LegalList>
      </LegalSection>
      <LegalSection title="Students">
        <LegalList>
          <li>Submit your own work in applications. Follow each club&apos;s rules on what you may submit.</li>
          <li>Don&apos;t share another applicant&apos;s information you come across.</li>
        </LegalList>
      </LegalSection>
      <LegalSection title="Club officers">
        <LegalList>
          <li>Use applicant information only for your club&apos;s own recruitment.</li>
          <li>Don&apos;t sell it, post it, or share it outside your recruiting team.</li>
          <li>Don&apos;t use applicants&apos; emails for unrelated messages or mailing lists without their consent.</li>
          <li>Delete downloaded applicant files when recruitment ends.</li>
          <li>Keep your club&apos;s page accurate, and use only logos and content your club owns or may use.</li>
          <li>Make recruitment decisions on fair, lawful grounds.</li>
        </LegalList>
      </LegalSection>
      <LegalSection title="If someone breaks these rules">
        <p>We may remove content, suspend or delete accounts, restrict a club&apos;s officer access, or take down a club page, and we may report illegal activity.</p>
        <p>Report problems to <a className="underline underline-offset-4" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a>.</p>
      </LegalSection>
    </LegalDocument>
  );
}
