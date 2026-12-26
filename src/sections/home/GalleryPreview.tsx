import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { useState, useEffect } from 'react';
import SectionTitle from '../../components/ui/SectionTitle';
import GalleryViewer from '../../components/ui/GalleryViewer';
import CurvedGallery from './CurvedGallery';
import { getGalleryImages } from '../../services/api';
import { DEMO_GALLERY_IMAGES } from '../../dev/demoData';

export default function GalleryPreview() {
  const [images, setImages] = useState<string[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // `initial` falls back to the demo set on an error; a later quiet refresh keeps what is on screen.
  const load = (initial: boolean) =>
    getGalleryImages()
      .then(data => {
        if (data.length > 0) {
          setImages(data.map(img => img.image_url).slice(0, 9));
        } else {
          setImages(DEMO_GALLERY_IMAGES);
        }
      })
      .catch(err => {
        console.error(err);
        if (initial) setImages(DEMO_GALLERY_IMAGES);
      });
  const refresh = () => load(false);

  useEffect(() => { void load(true); }, []);
  // Live: photos added, removed or re-ordered by Admin show at once.
  useLiveRefresh(['gallery'], refresh, PUBLIC_LIVE);

  const open = (i: number) => {
    setSelectedIndex(i);
    setLightboxOpen(true);
  };

  // No gallery photos uploaded yet (or still loading): render nothing
  // instead of stock placeholder photos.
  if (images.length === 0) return null;

  return (
    <section className="py-8 px-4 sm:px-6 lg:px-8 bg-background">
      <div className="max-w-[84rem] mx-auto">
        <div className="flex flex-col items-center mb-5 sm:mb-0">
          <SectionTitle
            label="Instagram Moments"
            title="Frame by frame."
            subtitle="Every destination. Every memory. Every woman who dared to explore."
            align="center"
          />
        </div>

        {/* From 640px the heading and dots sit inside the top and bottom curves of the photos. */}
        <div className="sm:-mt-14">
          <CurvedGallery images={images} onOpen={open} />
        </div>

        <GalleryViewer
          images={images}
          initialIndex={selectedIndex}
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      </div>
    </section>
  );
}
