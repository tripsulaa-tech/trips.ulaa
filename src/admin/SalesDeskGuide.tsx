import { useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Bell, BellRinging, ClockAfternoon, Info, NotePencil, PhoneCall, UsersThree } from '@phosphor-icons/react';
import Modal from '../components/ui/Modal';

type IconType = ComponentType<{ size?: number; weight?: 'bold' | 'regular'; className?: string; 'aria-hidden'?: boolean | 'true' }>;

function Step({ icon: Icon, title, children }: { icon: IconType; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center" aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-button font-bold text-dark">{title}</p>
        <p className="text-sm text-dark-muted leading-relaxed">{children}</p>
      </div>
    </li>
  );
}

/** "How it works" button for the Daily Desk header. Opens a short, scannable guide instead of a block of text on the page. */
export default function SalesDeskGuide({ buttonClass }: { buttonClass: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={buttonClass} onClick={() => setOpen(true)} aria-haspopup="dialog" title="How the Daily Desk works">
        <Info size={16} aria-hidden="true" />
        <span className="hidden sm:inline text-xs font-button font-semibold">How it works</span>
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="How the Daily Desk works" size="md">
        <div className="space-y-5">
          <section aria-label="Working your day">
            <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mb-3">Working your day</p>
            <ol className="space-y-4">
              <Step icon={PhoneCall} title="Start with overdue calls">
                Work from the top: overdue and due-today customers come first.
              </Step>
              <Step icon={NotePencil} title="Log the outcome">
                After each call, log what happened or set the next callback so nobody is missed.
              </Step>
              <Step icon={ClockAfternoon} title="Use booking reminders">
                Use them for documents and balances. Clear a reminder once it is handled.
              </Step>
              <Step icon={UsersThree} title="Groups">
                Each traveller in a group has a separate record.
              </Step>
            </ol>
          </section>

          <section aria-label="Getting alerts" className="rounded-lg bg-background-warm/60 p-4">
            <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mb-3">Getting alerts</p>
            <ul className="space-y-3">
              <Step icon={Bell} title="Inbox bell">
                Check it for alerts that are due.
              </Step>
              <Step icon={BellRinging} title="Enable alerts">
                Allow device notifications so you hear about due items even when this page is closed.
              </Step>
            </ul>
          </section>

          <ul className="text-xs text-dark-muted space-y-1 list-disc pl-5">
            <li>The team shares reminders.</li>
            <li>All times are in India Standard Time (IST).</li>
            <li>No message is sent to a customer automatically.</li>
          </ul>
        </div>
      </Modal>
    </>
  );
}
