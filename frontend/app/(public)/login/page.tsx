import Image from "next/image";

import { Card } from "@/components/Card";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage({
  searchParams
}: {
  searchParams?: { next?: string };
}) {
  return (
    <Card className="rounded-[30px] border border-[#e3dfd4] bg-white px-6 py-7 shadow-[0_18px_44px_rgba(35,47,34,0.1)] backdrop-blur-0 sm:px-10 sm:py-9">
      <div className="mb-7 flex items-center justify-center rounded-2xl bg-[#1f5c0c] px-6 py-5 sm:px-7 sm:py-6">
        <Image
          src="/brand/aya-logo-white.png"
          alt="Aya Healing Retreats"
          width={807}
          height={568}
          className="h-auto w-[153px] sm:w-[174px]"
          priority
        />
      </div>

      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#ea5013]">Get Started Now</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-[1.04] tracking-[-0.02em] text-[#143538] sm:text-[50px]">
          Welcome back
        </h1>
        <p className="mt-2 text-base text-[#5c6f67]">Sign in to continue your Aya learning journey.</p>
      </div>

      <LoginForm nextPath={searchParams?.next} />
    </Card>
  );
}
