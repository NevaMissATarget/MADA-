import { redirect } from "next/navigation";
import { EnquiryInbox } from "@/components/enquiries/enquiry-inbox";
import { getActiveUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function EnquiriesPage() {
  const user = await getActiveUser();
  if (!user) redirect("/login?next=/enquiries");
  if (user.role === "vendor") redirect("/vendor/enquiries");
  if (user.role !== "buyer") redirect("/");
  return <EnquiryInbox mode="buyer" />;
}
