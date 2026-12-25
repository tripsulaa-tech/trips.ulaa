import { Bell, BellRinging, CheckCircle, ClockAfternoon, HandCoins, Handshake, NotePencil, Percent, PhoneCall, UsersThree } from '@phosphor-icons/react';
import { DeskGuide, GuideNotes, GuideSection, GuideStep } from './DeskChrome';

export function SalesDeskGuide() {
  return (
    <DeskGuide title="How the Daily Desk works">
      <GuideSection label="Working your day">
        <GuideStep icon={PhoneCall} title="Start with overdue calls">
          Work from the top: overdue and due-today customers come first.
        </GuideStep>
        <GuideStep icon={NotePencil} title="Log the outcome">
          After each call, log what happened or set the next callback so nobody is missed.
        </GuideStep>
        <GuideStep icon={ClockAfternoon} title="Use booking reminders">
          Use them for documents and balances. Clear a reminder once it is handled.
        </GuideStep>
        <GuideStep icon={UsersThree} title="Groups">
          Each traveller in a group has a separate record.
        </GuideStep>
        <GuideStep icon={UsersThree} title="Family not sure?">
          For Vietnam, open ⋯ on her lead, send “WhatsApp: Parents note”, then offer a short call with her family.
        </GuideStep>
      </GuideSection>
      <GuideSection label="Getting alerts" tinted>
        <GuideStep icon={Bell} title="Inbox bell">
          Check it for alerts that are due.
        </GuideStep>
        <GuideStep icon={BellRinging} title="Enable alerts">
          Allow device notifications so you hear about due items even when this page is closed.
        </GuideStep>
      </GuideSection>
      <GuideNotes
        items={[
          'The team shares reminders.',
          'All times are in India Standard Time (IST).',
          'No message is sent to a customer automatically.',
        ]}
      />
    </DeskGuide>
  );
}

export function CommissionGuide({ admin }: { admin: boolean }) {
  return (
    <DeskGuide title="How commission works">
      <GuideSection label="How it is worked out">
        <GuideStep icon={Percent} title="A share of the trip profit">
          Domestic trips pay 30% and international trips 15% of the positive profit, per booked traveller.
        </GuideStep>
        <GuideStep icon={CheckCircle} title="When it becomes payable">
          Estimates are published and figures finalised in Trip Finance. A commission becomes payable only with final
          figures, full payment and confirmed attendance.
        </GuideStep>
        <GuideStep icon={HandCoins} title="Marking it paid">
          Mark it paid only after the money has been sent.
        </GuideStep>
      </GuideSection>
      {!admin && (
        <GuideSection label="Getting credit" tinted>
          <GuideStep icon={Handshake} title="Ask for referral credit">
            Enquiries you add yourself are credited to you, unless that contact already has one for the trip. For others,
            open the enquiry to request credit once the traveller has paid in full. Handling calls or collecting money
            earns no automatic credit.
          </GuideStep>
        </GuideSection>
      )}
    </DeskGuide>
  );
}
