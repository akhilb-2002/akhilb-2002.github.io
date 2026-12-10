"use client";

import Image from "next/image";
import { useEffect, useRef, type VideoHTMLAttributes } from "react";

const VIDEO = /\.(mp4|webm)$/i;

export const isVideo = (src: string) => VIDEO.test(src);

// React leaves `muted` out of server-rendered HTML, so the browser blocks
// autoplay there; set it on the element and start playback after hydration.
function LoopVideo(props: VideoHTMLAttributes<HTMLVideoElement>) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, [props.src]);
  return <video ref={ref} autoPlay muted loop playsInline preload="metadata" {...props} />;
}

/**
 * A project picture: a muted, looping, autoplaying video for .mp4 / .webm
 * files (plays like a GIF, at a fraction of the size), otherwise an image.
 */
export function PortfolioMedia({
  src,
  alt,
  poster,
  width,
  height,
  className,
}: {
  src: string;
  alt: string;
  poster?: string; // still shown while a video loads
  width: number;
  height: number;
  className?: string;
}) {
  if (isVideo(src)) {
    return (
      <LoopVideo
        src={src}
        poster={poster}
        width={width}
        height={height}
        className={className}
        aria-label={alt}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
    />
  );
}
