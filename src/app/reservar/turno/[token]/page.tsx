import ManageBookingClient from "@/components/ManageBookingClient";

export default async function ManageBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ManageBookingClient token={token} />;
}
