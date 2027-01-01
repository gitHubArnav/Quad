import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/quad/PageHeader";

export const metadata: Metadata = { title: "Frequently asked questions" };

function FaqItem({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-rule last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
        {question}
        <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
      </summary>
      <div className="max-w-[72ch] pb-5 pr-8 text-[15px] leading-7 text-ink-3">{children}</div>
    </details>
  );
}

function mailLink() {
  return <a className="font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:text-ink-2" href="mailto:quad.ucla@gmail.com">quad.ucla@gmail.com</a>;
}

function FaqSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="h2 mb-3 text-ink">{title}</h2>
      <div className="rounded-md border border-rule bg-surface px-5 shadow-pop md:px-6">{children}</div>
    </section>
  );
}

export default function FaqsPage() {
  return (
    <PageContainer className="max-w-[860px]!">
      <PageHeader title="Frequently asked questions" meta="Answers for students and clubs using Quad." />

      <FaqSection title="For students">
        <FaqItem question="What is Quad?">Quad is one place to find UCLA clubs that match your major and interests, keep track of recruitment deadlines and events, and apply to clubs, like a Common App for clubs.</FaqItem>
        <FaqItem question="Is Quad free?">Yes. Quad is, and will always be, free for students.</FaqItem>
        <FaqItem question="Is Quad run by UCLA?">No. Quad is an independent project built by UCLA students. It is not affiliated with, sponsored by or endorsed by UCLA.</FaqItem>
        <FaqItem question="How do I sign up?">Enter your email and we’ll send you a one-time sign-in code. There’s no password to remember.</FaqItem>
        <FaqItem question="Which clubs are on Quad?">Quad is new, and Winter 2027 is our first recruitment cycle. We’re launching with the clubs that have partnered with us this quarter, and more are joining every week. We expect many more clubs on Quad by Spring quarter, once they see it in action. If a club you’re interested in isn’t here yet, let us know at {mailLink()} and we’ll reach out to them.</FaqItem>
        <FaqItem question="Can I apply to clubs through Quad?">Yes, for clubs using the Quad Application Portal. You fill in your details once, each club’s essay prompts sit in their own tab, and you submit directly on Quad. For other clubs, Quad shows their timeline and links to their own application.</FaqItem>
        <FaqItem question="Does Quad guarantee I’ll get into a club?">No. Each club makes its own decisions. Quad just makes it easier to find clubs and apply.</FaqItem>
        <FaqItem question="Who can see my application?">Only the clubs you submit it to. Clubs never see drafts you haven’t submitted, and the Quad team cannot view your application or resume.</FaqItem>
        <FaqItem question="Can I delete my account?">Yes, anytime, in Settings. You can also download your data there.</FaqItem>
        <FaqItem question="Are the dates and deadlines always accurate?">We work with clubs to keep them up to date, but details can change. Always double-check important deadlines with the club.</FaqItem>
      </FaqSection>

      <FaqSection title="For clubs">
        <FaqItem question="What does Quad offer clubs?">
          <p>Two options, and you can use either or both:</p>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li><strong className="font-semibold text-ink">Information Listing:</strong> a club page with your recruitment timeline and events, shown to students whose interests match yours.</li>
            <li><strong className="font-semibold text-ink">Application Portal:</strong> collect applications, keep every resume in one place, screen and compare applicants, move applicants through each stage, and assign interviewers, all without Google Forms or spreadsheets.</li>
          </ul>
        </FaqItem>
        <FaqItem question="How much does it cost?">The Information Listing is free. The Application Portal is free for clubs for the Winter 2027 quarter.</FaqItem>
        <FaqItem question="How do we join?">Email {mailLink()} or message us on <a className="font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:text-ink-2" href="https://www.instagram.com/quad.ucla/" target="_blank" rel="noreferrer">Instagram @quad.ucla</a>, and we’ll send you our Club Onboarding Form. It takes about 10–15 minutes to fill out.</FaqItem>
        <FaqItem question="Can we still use our own application system?">Yes. Many clubs only use the Information Listing and link to their own application.</FaqItem>
        <FaqItem question="What can we do with applicant data?">Use it only for your club’s own recruitment. Don’t share it outside your recruiting team, and delete downloaded files once recruitment ends. See our <a className="font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:text-ink-2" href="/acceptable-use">Acceptable Use Policy</a>.</FaqItem>
        <FaqItem question="Who do we contact with questions?">Email {mailLink()} or message @quad.ucla on Instagram.</FaqItem>
      </FaqSection>
    </PageContainer>
  );
}
