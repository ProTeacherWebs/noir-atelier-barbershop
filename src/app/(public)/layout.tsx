import { SmoothScrollProvider } from "@/components/site/SmoothScrollProvider";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SmoothScrollProvider>
      <div className="film-grain" aria-hidden="true" />
      <Header />
      <main className="relative z-10 min-h-screen">{children}</main>
      <Footer />
    </SmoothScrollProvider>
  );
}
