import { Link } from "@solidjs/meta";
import latinBold from "../lib/assets/fonts/mplus1p-bold-latin.woff2";
import latinRegular from "../lib/assets/fonts/mplus1p-regular-latin.woff2";
import { IcebergScene } from "../lib/components/iceberg-scene";
import { JsonLd } from "../lib/components/json-ld";
import { PageMeta } from "../lib/components/page-meta";
import { resolveArticleImage } from "../lib/log/og-image";
import {
  canonicalSiteUrl,
  siteIdentity,
} from "../lib/server/agent-ready/constants";
import { createHomeJsonLd } from "../lib/server/agent-ready/json-ld";
import { resolvePageOgImage } from "../lib/server/og-image";
import "./home.css";

const homeData = {
  canonicalUrl: canonicalSiteUrl("/"),
  image: resolveArticleImage({ sharedUrl: resolvePageOgImage() }),
  jsonLd: createHomeJsonLd(),
  siteDescription: siteIdentity.description,
};

export default function HomePage() {
  return (
    <>
      <JsonLd graphs={homeData.jsonLd} />
      <PageMeta
        canonicalUrl={homeData.canonicalUrl}
        description={homeData.siteDescription}
        image={homeData.image}
        ogTitle="nyatinte.com"
        title="nyatinte"
      />
      <Link
        as="image"
        fetchpriority="high"
        href="/images/adult-penguin.png"
        rel="preload"
      />
      <Link as="image" href="/images/chick-penguin.png" rel="preload" />
      <Link
        as="font"
        crossorigin="anonymous"
        href={latinRegular}
        rel="preload"
        type="font/woff2"
      />
      <Link
        as="font"
        crossorigin="anonymous"
        href={latinBold}
        rel="preload"
        type="font/woff2"
      />
      <main class="home">
        <IcebergScene />
        <h1>
          Hello<span class="dot">.</span>
          <span class="intro">I'm nyatinte</span>
        </h1>
      </main>
    </>
  );
}
