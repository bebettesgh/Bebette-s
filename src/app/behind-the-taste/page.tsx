import Link from "next/link";
import EyebrowBadge from "@/components/EyebrowBadge";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function BehindTheTastePage() {
  return (
    <>
      <SiteHeader />

      <main className="band">
        <div className="wrap">
          <EyebrowBadge>Behind the Taste</EyebrowBadge>
          <h1 style={{ marginTop: 12 }}>Stories from Bebette’s Kitchen</h1>
          <p className="note" style={{ fontSize: 16, maxWidth: "60ch" }}>
            Notes on Ghanaian ingredients, Taste Atlas culinary journeys, seasonal recipes and kitchen craft.
          </p>

          <div className="grid" style={{ marginTop: 24 }}>
            <article className="boxp" style={{ margin: 0 }}>
              <span className="bd">Kitchen Notes</span>
              <h3 style={{ marginTop: 8 }}>The Craft Behind Small-Batch Shito</h3>
              <p className="note">
                Slow-simmered dried shrimp, smoked fish, ginger and black pepper—why patience gives our pantry jars their signature depth.
              </p>
              <Link href="/categories/our-store" className="btn alt" style={{ marginTop: 8 }}>
                Explore Our Store →
              </Link>
            </article>

            <article className="boxp" style={{ margin: 0 }}>
              <span className="bd">Taste Atlas powered by Bebette’s</span>
              <h3 style={{ marginTop: 8 }}>Mapping Flavours Across Regions</h3>
              <p className="note">
                How our intimate 8–12 seat supper club brings coastal, forest and northern culinary traditions to one table in Accra.
              </p>
              <Link href="/taste-atlas" className="btn alt" style={{ marginTop: 8 }}>
                View Taste Atlas →
              </Link>
            </article>

            <article className="boxp" style={{ margin: 0 }}>
              <span className="bd">Bakery &amp; Hospitality</span>
              <h3 style={{ marginTop: 8 }}>Morning Bakes &amp; Celebration Tables</h3>
              <p className="note">
                From morning butter croissants to custom event catering menus designed around warm Ghanaian hospitality.
              </p>
              <Link href="/catering" className="btn alt" style={{ marginTop: 8 }}>
                Explore Catering →
              </Link>
            </article>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
