import Link from "next/link";
import { redirect } from "next/navigation";
import { EnquiryInbox } from "@/components/enquiries/enquiry-inbox";
import { getActiveUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function VendorEnquiriesPage() {
  const user = await getActiveUser();
  if (!user) redirect("/login?next=/vendor/enquiries");
  if (user.role !== "vendor") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="card p-6">
          <h1 className="font-display text-2xl text-foreground">Vendor access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in with a vendor account to view enquiries sent to your stall.</p>
          <Link href="/vendor" className="btn btn-primary mt-5">Open Vendor Hub</Link>
        </div>
      </div>
    );
  }
  return <EnquiryInbox mode="vendor" />;
}
