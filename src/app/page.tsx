import { LandingNav } from "@/components/landing/LandingNav";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Categories } from "@/components/landing/Categories";
import { AIEngine } from "@/components/landing/AIEngine";
import { RankShowcase } from "@/components/landing/RankShowcase";
import { CoinEconomy } from "@/components/landing/CoinEconomy";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { coinShop } from "@/lib/coinShop";
import { Footer } from "@/components/landing/Footer";

export default function LandingPage() {
  const shop = coinShop();
  return (
    <main className="bg-cosmos text-haze">
      <LandingNav />
      <div data-legacy-aesthetic>
        <Hero />
      </div>
      <HowItWorks />
      <Categories />
      <AIEngine />
      <RankShowcase />
      <CoinEconomy showBundles={shop.paystack || shop.stripe} />
      <FinalCTA />
      <Footer />
    </main>
  );
}
