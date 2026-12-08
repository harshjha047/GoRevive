import AboutPage from "@/components/module/About/AboutPage";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "About Us – Certified IT Refurbisher in Delhi",
  description:
    "GoRevive gives IT assets a second life: certified refurbishment, NIST 800-88 data erasure and CPCB-authorised e-waste recycling. Meet our leadership team.",
  path: "/about",
});

export default function AboutUs() {
  return <AboutPage />;
}
