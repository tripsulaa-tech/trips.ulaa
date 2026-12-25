import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../layout/Layout';

interface LegalDocumentProps {
  title: string;
  /** Shown under the title, e.g. "19 December 2026". */
  updated: string;
  /** One or two sentences that say what this page is. */
  intro: string;
  children: ReactNode;
}

/** Shared page shell for the privacy policy and terms: readable column, same look as the sign-in card pages. */
export default function LegalDocument({ title, updated, intro, children }: LegalDocumentProps) {
  return (
    <Layout>
      <section className="bg-background px-4 pb-16 pt-28 sm:pt-32">
        <article className="mx-auto w-full max-w-3xl rounded-2xl bg-white p-6 shadow-warm sm:p-10">
          <h1 className="font-display text-3xl font-bold text-dark sm:text-4xl">{title}</h1>
          <p className="mt-2 text-body text-dark-muted">Last updated: {updated}</p>
          <p className="mt-6 text-base leading-relaxed text-dark">{intro}</p>
          <div className="mt-8 space-y-8">{children}</div>
          <p className="mt-10 border-t border-background-warm pt-6 text-body text-dark-muted">
            See also our{' '}
            <Link to="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</Link>
            {' '}and{' '}
            <Link to="/terms" className="font-medium text-primary hover:underline">Terms of Service</Link>.
          </p>
        </article>
      </section>
    </Layout>
  );
}

/** One numbered-style section: a heading and its body. */
export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-xl font-bold text-dark sm:text-2xl">{heading}</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed text-dark">{children}</div>
    </section>
  );
}

/** Bulleted list used inside a section. */
export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-6 marker:text-primary">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  );
}
