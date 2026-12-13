import ResidentBillingPanel from "../components/billing/ResidentBillingPanel.jsx";
import { PageHeader } from "../components/ui/Visuals.jsx";

export default function ResidentBillsPage() {
  return (
    <section>
      <PageHeader
        title="Hoá đơn & Quỹ"
        subtitle="Giấy báo phí theo kỳ, biên lai đã nộp và các đợt đóng góp tự nguyện của hộ."
      />
      <ResidentBillingPanel />
    </section>
  );
}
