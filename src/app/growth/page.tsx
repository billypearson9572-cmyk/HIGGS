import type { Metadata } from "next";
import Link from "next/link";
import {
  Globe,
  MessageSquareText,
  PhoneCall,
  Star,
  BarChart3,
  Check,
  Zap,
  ArrowRight,
} from "lucide-react";
import { Container, Section, Eyebrow, Card, GradientText } from "@/components/ui";
import { ContactForm } from "@/components/ContactForm";
import { VslPlayer } from "@/components/VslPlayer";

export const metadata: Metadata = {
  title: "Watch this first",
  description:
    "A new website included, an AI receptionist answering 24/7, instant lead follow-up, reviews and every lead in one inbox — set up and run for you, £300 a month. No contract, cancel anytime.",
  alternates: { canonical: "/growth" },
  // Campaign landing page for email and ads: kept out of the index so it
  // never competes with the homepage.
  robots: { index: false, follow: true },
};

/** Everything in the plan, grouped the way the buyer thinks about it. */
const included = [
  {
    icon: Globe,
    title: "Your new website",
    points: [
      "Designed, written and set up for you — included, not extra",
      "Fast, mobile-first and tuned for Google",
      "Enquiry form straight to your phone and email",
      "Hosting, security and updates handled",
      "Unlimited small changes, done by us",
    ],
  },
  {
    icon: MessageSquareText,
    title: "AI receptionist & chat",
    points: [
      "Answers every enquiry in seconds, 24/7",
      "Website chat, WhatsApp and socials in one place",
      "Asks the questions you'd ask, in your tone",
      "Hands over to a human the moment it should",
    ],
  },
  {
    icon: PhoneCall,
    title: "Leads & follow-up",
    points: [
      "Missed calls get a text back straight away",
      "Every form and message gets an instant reply",
      "Quiet leads are chased automatically, then left alone",
      "Bookings land straight in your calendar",
      "Everything logged in a built-in CRM",
    ],
  },
  {
    icon: Star,
    title: "Reviews & reputation",
    points: [
      "Review requests sent automatically after every job",
      "More five-star Google reviews on autopilot",
      "Replies drafted for you to approve",
    ],
  },
  {
    icon: BarChart3,
    title: "Reporting & support",
    points: [
      "A monthly report of calls, leads and bookings",
      "A real person to message — no ticket queue",
    ],
  },
];

const objections = [
  {
    q: "Been burned by an agency before?",
    a: "No contract, no setup fee, cancel anytime, and you keep your domain. And you get a real person to message whenever you need something — not a ticket queue.",
  },
  {
    q: "How much work is it for me?",
    a: "About an hour of your time, total. We put the site together from what you already have — your reviews, photos and socials — then run everything week to week. You approve things; we do them.",
  },
  {
    q: "Will the AI sound like a robot?",
    a: "You approve every message before it goes live, and it speaks in your words. Anything it isn't sure about goes straight to a human — you, or us.",
  },
  {
    q: "What if I miss a call?",
    a: "The caller gets a text back within seconds, and the enquiry lands in your inbox with everything logged. Most of the recovered revenue comes from exactly this.",
  },
  {
    q: "What's the catch at £300 a month?",
    a: "There isn't one — it's this price because the systems do the repetitive work and we run the same proven stack for every client. You're paying for the set-up, the tuning, and a real person keeping an eye on it.",
  },
  {
    q: "Do I have to get on a call?",
    a: "No. Fill in the form and you'll get everything back by message. If you'd rather talk it through, we're happy to — it's your choice, not a hoop.",
  },
];

const trustRow = [
  "No setup fee",
  "No contract — cancel anytime",
  "You keep your domain",
];

export default function GrowthLandingPage() {
  return (
    <>
      {/* ------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden border-b border-line/60">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="glow-radial pointer-events-none absolute -top-40 left-1/2 h-[30rem] w-[46rem] -translate-x-1/2" />
        <Container className="relative py-16 text-center sm:py-20">
          <div className="mx-auto max-w-3xl">
            <Eyebrow>
              <Zap className="h-3.5 w-3.5 text-brand-teal" />
              The growth plan
            </Eyebrow>
            <h1 className="mx-auto mt-6 max-w-2xl text-balance font-display text-[2.5rem] font-bold leading-[1.1] tracking-tight sm:text-5xl">
              More customers from every enquiry.{" "}
              <GradientText>We do the work, you take the bookings.</GradientText>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted">
              A brand-new website, an AI receptionist answering 24/7, instant
              lead follow-up, missed-call text-back, reviews and every lead in
              one inbox — all set up and run for you.{" "}
              <span className="font-semibold text-fg">£300 a month.</span>
            </p>
          </div>

          {/* --------------------------------------------------------- VSL */}
          <div className="mx-auto mt-10 max-w-3xl">
            <VslPlayer
              src="/vsl/voltara-growth-v1.mp4"
              poster="/vsl/voltara-growth-poster.jpg"
            />
          </div>

          <div className="mx-auto mt-8 max-w-2xl">
            <Link
              href="#book"
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-brand-gradient px-9 text-lg font-semibold text-[#04121f] shadow-[0_10px_34px_-12px_rgba(52,199,201,0.65)] transition-all duration-200 hover:-translate-y-0.5"
            >
              I&apos;m ready for more customers
              <ArrowRight className="h-5 w-5" />
            </Link>
            <p className="mt-3 text-sm text-muted">
              Takes about a minute · No call needed
            </p>
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted">
              {trustRow.map((t) => (
                <span key={t} className="inline-flex items-center gap-2">
                  <Check className="h-4 w-4 text-brand-teal" />
                  {t}
                </span>
              ))}
            </p>
          </div>
        </Container>
      </section>

      {/* ------------------------------------------------- Anchor + proof */}
      <Section className="py-14 sm:py-16">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-balance font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Most agencies charge £3–5k just for the website.{" "}
              <GradientText>Here, it&apos;s included.</GradientText>
            </p>
          </div>
          <div className="mx-auto mt-10 max-w-2xl">
            <Card className="text-center">
              <p className="text-base leading-relaxed text-fg/90">
                &ldquo;Voltara handled everything outside the product, site,
                workflows, ops, so I could stay heads-down on building. Exactly
                what done-for-you should mean.&rdquo;
              </p>
              <p className="mt-4 text-sm font-medium text-muted">
                Founder, Meridian · Voltara client
              </p>
            </Card>
          </div>
        </Container>
      </Section>

      {/* ---------------------------------------------------- What's included */}
      <Section className="bg-bg-soft">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>What&apos;s included</Eyebrow>
            <h2 className="mt-5 text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Everything your enquiries touch,{" "}
              <GradientText>run for you.</GradientText>
            </h2>
          </div>
          <div className="mx-auto mt-14 grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {included.map((group) => (
              <Card key={group.title}>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white/5 text-brand-teal">
                  <group.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-semibold">
                  {group.title}
                </h3>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {group.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />
                      {point}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
            <Card className="flex flex-col items-center justify-center border-transparent text-center [background:linear-gradient(var(--color-surface),var(--color-surface))_padding-box,var(--brand-gradient)_border-box]">
              <p className="font-display text-xl font-bold">
                All of it. <GradientText>£300/mo.</GradientText>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                One plan, one price, everything above. No setup fee, no
                contract, cancel anytime.
              </p>
              <Link
                href="#book"
                className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-gradient px-6 text-sm font-semibold text-[#04121f] transition-all duration-200 hover:-translate-y-0.5"
              >
                Get started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          </div>
        </Container>
      </Section>

      {/* -------------------------------------------------------------- FAQ */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl">
            <h2 className="text-center font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Questions owners ask
            </h2>
            <div className="mt-10 flex flex-col gap-4">
              {objections.map((item) => (
                <Card key={item.q}>
                  <h3 className="font-display text-base font-semibold">
                    {item.q}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {item.a}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* ------------------------------------------------------------- Book */}
      <Section id="book" className="scroll-mt-20 bg-bg-soft">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Next step</Eyebrow>
            <h2 className="mt-5 text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">
              See what it looks like{" "}
              <GradientText>for your business.</GradientText>
            </h2>
            <p className="mt-5 text-base leading-relaxed text-muted">
              Tell us about your business — it takes about a minute. We&apos;ll
              come back the same working day with what we&apos;d set up, what it
              replaces, and when it could be live. No call needed, no
              obligation.
            </p>
          </div>
          <div className="mx-auto mt-10 max-w-2xl">
            <ContactForm
              submitLabel="I'm ready for more customers"
              topic="growth-landing"
            />
          </div>
        </Container>
      </Section>
    </>
  );
}
