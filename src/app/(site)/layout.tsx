import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="marketing">
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
    </div>
  );
}
