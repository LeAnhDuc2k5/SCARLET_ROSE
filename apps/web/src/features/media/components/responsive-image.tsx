import imageManifest from "../data/image-manifest.json";
interface ResponsiveImageProps {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  hero?: boolean;
}
interface AssetInfo {
  width: number;
  height: number;
  widths: number[];
}
export function ResponsiveImage({
  src,
  alt,
  className = "",
  sizes = "100vw",
  priority = false,
}: ResponsiveImageProps) {
  const asset = (imageManifest as Record<string, AssetInfo>)[src];
  if (!asset) throw new Error("Unknown local image: " + src);
  const widths = asset.widths;
  return (
    <picture className={className}>
      <source
        type="image/webp"
        srcSet={widths
          .map((width) => src + "-" + width + ".webp " + width + "w")
          .join(", ")}
        sizes={sizes}
      />
      <img
        src={src + "-" + widths[Math.min(1, widths.length - 1)] + ".webp"}
        alt={alt}
        width={asset.width}
        height={asset.height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}
