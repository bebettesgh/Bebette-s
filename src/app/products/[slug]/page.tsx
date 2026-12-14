import { notFound } from "next/navigation";
import ProductDetailClient from "@/components/ProductDetailClient";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { loadStorefrontProductBySlug } from "@/lib/storefrontCatalog";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { dbAvailable, product, category } = await loadStorefrontProductBySlug(slug);

  if (!dbAvailable) {
    return (
      <>
        <SiteHeader />
        <main className="band">
          <div className="wrap">
            <div className="boxp hl">
              <h1>Product Temporarily Unavailable</h1>
              <p className="note">
                We could not load live product pricing and availability right now. Please refresh in a moment.
              </p>
            </div>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} category={category} />;
}
