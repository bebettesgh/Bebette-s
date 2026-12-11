import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main className="band">
        <div className="wrap">
          <h1>Terms &amp; Conditions</h1>
          <div className="boxp">
            <p>
              Orders placed on Bebette’s include a 30-minute payment verification window. Bulk Meals require 72 hours advance notice. Today’s Lunch Menu orders are accepted until the daily published cutoff time while stock lasts.
            </p>
            <p className="note">
              For enquiries or order adjustments, message us on WhatsApp at +233553446635.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
