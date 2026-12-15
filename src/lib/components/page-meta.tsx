import { Link, Meta, Title } from "@solidjs/meta";
import { createMemo, Show } from "solid-js";
import type { ResolvedOgImage } from "../log/og-image";

export function PageMeta(props: {
  canonicalUrl: string;
  description: string;
  image: ResolvedOgImage;
  ogTitle?: string;
  ogType?: "article" | "website";
  title: string;
}) {
  const shareTitle = createMemo(() => props.ogTitle ?? props.title);
  const ogType = createMemo(() => props.ogType ?? "website");

  return (
    <>
      <Title>{props.title}</Title>
      <Meta content={props.description} name="description" />
      <Link href={props.canonicalUrl} rel="canonical" />
      <Meta content={shareTitle()} property="og:title" />
      <Meta content={props.description} property="og:description" />
      <Meta content={props.canonicalUrl} property="og:url" />
      <Meta content={ogType()} property="og:type" />
      <Meta content={props.image.url} property="og:image" />
      <Show when={props.image.type}>
        {(type) => <Meta content={type()} property="og:image:type" />}
      </Show>
      <Show when={props.image.width}>
        {(width) => <Meta content={width()} property="og:image:width" />}
      </Show>
      <Show when={props.image.height}>
        {(height) => <Meta content={height()} property="og:image:height" />}
      </Show>
      <Meta content={props.image.alt} property="og:image:alt" />
      <Meta content="summary_large_image" name="twitter:card" />
      <Meta content="@nyatinte" name="twitter:site" />
      <Meta content={shareTitle()} name="twitter:title" />
      <Meta content={props.description} name="twitter:description" />
      <Meta content={props.image.url} name="twitter:image" />
      <Meta content={props.image.alt} name="twitter:image:alt" />
    </>
  );
}
