import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="band">
        <div className="wrap">
          <h1>Privacy Policy</h1>
          <div className="boxp">
            <p>
              Bebette’s collects customer name, phone/WhatsApp number, and delivery address solely to process food orders, verify payments, manage Taste Atlas bookings, and deliver order updates.
            </p>
            <p className="note">
              Questions? Contact bebettesgh@gmail.com or WhatsApp +233553446635.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
