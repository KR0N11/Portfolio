import Moved from "@/components/Moved";

export const metadata = { robots: { index: false } };

/* the old About page: the operator sticker holds it now */
export default function Page() {
  return <Moved to="/#/p/operator" />;
}
