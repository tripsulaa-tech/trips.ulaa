import type { UpcomingTrip, TripInclusionItem } from '../../types/types-index';
import { getTripHighlightIcon } from '../../constants/tripHighlightIcons';
import { getThingsToCarryIcon } from './tripDetailUtils';
import SectionTitle from '../../components/ui/SectionTitle';
import { useRef, useState } from 'react';
import { siteThumbImgProps } from '../../utils/imageUrls';
import { MapPin, NavigationArrow as Navigation } from '@phosphor-icons/react';
import { safeHref } from '../../utils/safeUrl';
import { usePackedOrder } from './usePackedOrder';

interface TripDetailsSectionProps {
  trip: UpcomingTrip;
}

// Things to Carry, Meeting Point, Trip Leader — grouped under one quick-jump
// anchor since none is substantial enough to warrant its own nav tab.
export default function TripDetailsSection({ trip }: TripDetailsSectionProps) {
  const hasThingsToCarry = (trip.things_to_carry_items?.length ?? 0) > 0;
  const carryRef = useRef<HTMLDivElement>(null);
  const [bioOpen, setBioOpen] = useState(false);
  const carryItems = trip.things_to_carry_items ?? [];
  // Icon (18) + gap (6) + horizontal padding (24)
  const carryOrder = usePackedOrder(carryRef, carryItems.map(x => x.description), 48);
  const leader = trip.trip_leader;
  const hasLeader = Boolean(leader && (leader.name || leader.photo));

  if (!hasThingsToCarry && !trip.meeting_point && !hasLeader) return null;

  return (
    <div id="details" className="scroll-mt-44 space-y-9 sm:space-y-12">
      {/* Things to Carry — kept directly above Meeting Point */}
      {hasThingsToCarry && (
        <section className="scroll-mt-44">
          <SectionTitle variant="plain" align="left" size="sm" label="Before you go" title="Things to Carry" titleClassName="mb-2" />
          <p className="text-dark-muted text-body mb-3 sm:mb-4">Pack smart. Travel light. Stay ready.</p>
          <div ref={carryRef} className="flex flex-wrap gap-2">
            {carryOrder.map(i => {
              const item: TripInclusionItem = carryItems[i];
              const Icon = (item.icon && getTripHighlightIcon(item.icon)?.Icon) || getThingsToCarryIcon(item.description);
              return (
                <span key={i} className="inline-flex items-center gap-1.5 bg-background-warm/60 rounded-lg px-3 py-2.5">
                  <Icon size={18} className="text-primary shrink-0" />
                  <span className="text-sm text-dark font-medium leading-snug whitespace-nowrap">{item.description}</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Meeting Point */}
      {trip.meeting_point && (
        <section className="bg-background-warm rounded-lg p-5 sm:p-6">
          <SectionTitle
            variant="plain"
            align="left"
            size="sm"
            icon={<Navigation size={22} className="text-primary" />}
            label="Where to meet"
            title="Meeting Point"
            titleClassName="mb-3"
          />
          <p className="text-dark font-semibold mb-1">{trip.meeting_point}</p>
          {trip.meeting_address && (
            <p className="text-dark-muted text-body mb-3">{trip.meeting_address}</p>
          )}
          {(trip.meeting_time || trip.meeting_terminal || trip.meeting_details) && (
            <dl className="mb-3 space-y-1 text-sm">
              {trip.meeting_time && (
                <div className="flex gap-1.5">
                  <dt className="font-semibold text-dark">Time:</dt>
                  <dd className="text-dark-muted">{trip.meeting_time}</dd>
                </div>
              )}
              {trip.meeting_terminal && (
                <div className="flex gap-1.5">
                  <dt className="font-semibold text-dark">Terminal:</dt>
                  <dd className="text-dark-muted">{trip.meeting_terminal}</dd>
                </div>
              )}
              {trip.meeting_details && (
                <div className="flex gap-1.5">
                  <dt className="font-semibold text-dark">Details:</dt>
                  <dd className="text-dark-muted">{trip.meeting_details}</dd>
                </div>
              )}
            </dl>
          )}
          <a
            href={safeHref(trip.meeting_point_map_url) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trip.meeting_point)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-button font-semibold text-primary hover:text-primary-dark transition-colors"
          >
            <MapPin size={15} className="text-contact-location" /> View on map
          </a>
        </section>
      )}

      {/* Trip Leader: photo and name side by side on phones, bio trimmed until "Read more" */}
      {hasLeader && (
        <section className="scroll-mt-44 bg-dark rounded-lg p-4 sm:px-10 sm:py-8">
          {/* Tablet/desktop: portrait on the left, title + bio on the right, so the wide card is filled */}
          <div className="hidden sm:grid grid-cols-[13rem_1fr] items-center gap-x-10">
            <div className="flex flex-col items-center text-center border-r border-white/10 pr-10 py-1">
              {leader!.photo ? (
                <img
                  {...siteThumbImgProps(leader!.photo)}
                  alt={leader!.name}
                  loading="lazy" decoding="async"
                  className="w-32 h-32 rounded-full object-cover border-4 border-primary/30 mb-3"
                />
              ) : (
                <div className="w-32 h-32 rounded-full bg-white/10 border-4 border-primary/30 flex items-center justify-center mb-3">
                  <span className="text-white/40 text-5xl font-display font-bold">{leader!.name.charAt(0)}</span>
                </div>
              )}
              {leader!.name && <h3 className="font-display text-xl font-bold text-white mb-0.5">{leader!.name}</h3>}
              {leader!.designation && <p className="text-primary text-body font-semibold">{leader!.designation}</p>}
            </div>
            <div className="min-w-0">
              <SectionTitle
                variant="plain"
                align="left"
                size="lg"
                light
                label="Your trip leader"
                title="Meet Your Trip Leader"
                titleClassName="mb-3"
              />
              {leader!.description && (
                <p className="text-white/70 text-base leading-relaxed whitespace-pre-line">{leader!.description}</p>
              )}
            </div>
          </div>

          {/* Phones */}
          <div className="sm:hidden">
          <SectionTitle
            variant="plain"
            align="center"
            size="lg"
            light
            label="Your trip leader"
            title="Meet Your Trip Leader"
            titleClassName="mb-3 sm:mb-4 max-sm:!text-2xl"
          />
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 sm:gap-y-2 max-w-3xl mx-auto">
            {leader!.photo ? (
              <img
                {...siteThumbImgProps(leader!.photo)}
                alt={leader!.name}
                loading="lazy" decoding="async"
                className="w-16 h-16 rounded-full object-cover border-2 sm:border-4 border-primary/30"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-white/10 border-2 sm:border-4 border-primary/30 flex items-center justify-center">
                <span className="text-white/40 text-2xl font-display font-bold">{leader!.name.charAt(0)}</span>
              </div>
            )}
            <div className="min-w-0 text-left">
              {leader!.name && (
                <h3 className="font-display text-lg sm:text-xl font-bold text-white mb-0.5">{leader!.name}</h3>
              )}
              {leader!.designation && (
                <p className="text-primary text-body font-semibold">{leader!.designation}</p>
              )}
            </div>
            {leader!.description && (
              <div className="col-span-2">
                <p className={`text-white/70 text-sm leading-relaxed whitespace-pre-line ${bioOpen ? '' : 'line-clamp-3 sm:line-clamp-none'}`}>{leader!.description}</p>
                {leader!.description.length > 140 && (
                  <button
                    type="button"
                    onClick={() => setBioOpen(v => !v)}
                    aria-expanded={bioOpen}
                    className="sm:hidden mt-1 text-sm font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    {bioOpen ? 'Show less' : 'Read more'}
                  </button>
                )}
              </div>
            )}
          </div>
          </div>
        </section>
      )}
    </div>
  );
}
