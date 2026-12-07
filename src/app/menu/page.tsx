import { GuestMenu } from "@/components/guest/GuestMenu";

/**
 * Page in src/app/menu.
 * The public menu opened by a scan, a copied link, or Open app.
 * It stays outside the admin shell so a guest does not need to sign in.
 */
export default function GuestMenuPage() {
  return <GuestMenu initialScreen="menu" />;
}
