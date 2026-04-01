import Image from "next/image";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#eceae4] p-0 sm:p-4 lg:p-6">
      <div className="mx-auto grid min-h-screen w-full max-w-[1320px] overflow-hidden rounded-none border-0 bg-[#eceae4] shadow-none sm:min-h-[calc(100vh-2rem)] sm:rounded-[30px] sm:border sm:border-[#dad6ca] sm:shadow-[0_30px_80px_rgba(33,47,31,0.12)] lg:grid-cols-2 xl:grid-cols-[0.93fr_1.07fr]">
        <section className="order-2 flex items-center justify-center p-5 sm:p-8 lg:order-1 lg:p-12 xl:p-14">
          <div className="w-full max-w-[540px]">{children}</div>
        </section>

        <section className="relative order-1 min-h-[210px] sm:min-h-[240px] lg:order-2 lg:min-h-full">
          <Image
            src="/login/hero-ext-04.webp"
            alt="Bungalow in retreat facilities in the Amazon jungle"
            fill
            priority
            className="object-cover object-[78%_50%]"
          />
        </section>
      </div>
    </main>
  );
}
