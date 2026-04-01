import Image from "next/image";

import { Card } from "@/components/Card";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage({
  searchParams
}: {
  searchParams?: { next?: string };
}) {
  return (
    <Card className="rounded-[26px] border border-[#e3dfd4] bg-white px-5 py-6 shadow-[0_18px_44px_rgba(35,47,34,0.1)] backdrop-blur-0 sm:rounded-[30px] sm:px-10 sm:py-9">
      <div className="mb-6 flex items-center justify-center rounded-2xl bg-[#1f5c0c] px-5 py-4 sm:mb-7 sm:px-7 sm:py-6">
        <Image
          src="/brand/aya-logo-white.png"
          alt="Aya Healing Retreats"
          width={807}
          height={568}
          className="h-auto w-[138px] sm:w-[174px]"
          priority
        />
      </div>

      <div className="mb-5 sm:mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#ea5013]">Get Started Now</p>
        <h1 className="mt-2 text-[34px] font-semibold leading-[1.06] tracking-[-0.02em] text-[#143538] sm:text-[42px] lg:text-[50px]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-[#5c6f67] sm:text-base">Sign in to continue your Aya learning journey.</p>
      </div>

      <LoginForm nextPath={searchParams?.next} />
    </Card>
  );
}
