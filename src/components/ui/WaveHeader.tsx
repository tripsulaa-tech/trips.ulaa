import { ArrowRight } from '@phosphor-icons/react';
import Button from './Button';
import WaveClipPaths from '../../sections/home/WaveClipPaths';
import { localSiteImage } from '../../utils/imageUrls';
import '../../sections/home/home-stage.css';

interface WaveHeaderProps {
  image: string;
  imageAlt: string;
  /** Three headline lines, like Home: plain, highlighted (italic, primary), plain. */
  headingLine1: string;
  headingHighlight: string;
  headingLine2: string;
  subtitle: string;
  ctaLabel: string;
  onCta: () => void;
}

/** The Home page header (headline left, media in a flowing shape) with a still photo. */
export default function WaveHeader({ image, imageAlt, headingLine1, headingHighlight, headingLine2, subtitle, ctaLabel, onCta }: WaveHeaderProps) {
  return (
    <div className="ulaa-wave">
      <WaveClipPaths />

      <div className="ulaa-wave-copy">
        <h1 className="ulaa-stage-heading">
          <span>{headingLine1}</span>
          <span><em>{headingHighlight}</em></span>
          <span>{headingLine2}</span>
        </h1>
        <p className="ulaa-wave-text">{subtitle}</p>
        <span className="ulaa-wave-button">
          <Button variant="primary" size="md" onClick={onCta}>{ctaLabel} <ArrowRight size={16} aria-hidden="true" /></Button>
        </span>
      </div>

      <div className="ulaa-wave-art">
        <div className="ulaa-stage-media ulaa-wave-media">
          <picture className="ulaa-hero-poster">
            <img src={localSiteImage(image)} alt={imageAlt} fetchPriority="high" />
          </picture>
        </div>
      </div>
    </div>
  );
}
