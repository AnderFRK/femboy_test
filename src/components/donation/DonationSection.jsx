import { Heart, Coffee, ShieldCheck, ExternalLink } from 'lucide-react';

const PAYPAL_ME = "https://paypal.me/VicHV21";

export default function DonationSection() {
  return (
    <div
      id="donar"
      className="surface-card text-center scroll-mt-24 animate-in fade-in slide-in-from-bottom-4 duration-700"
    >
      
      <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-pink-100 shadow-sm relative group cursor-default">
        <div className="absolute inset-0 rounded-full bg-pink-300 opacity-20 group-hover:animate-ping transition-all"></div>
        <Heart className="h-10 w-10 text-pink-500 fill-pink-500 animate-pulse" />
      </div>

      <h1 className="mb-2 text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
        Apoya este <span className="text-pink-500">Proyecto</span>
      </h1>

      <p className="text-slate-600 text-lg font-medium mb-2">
        Este test es <strong className="text-slate-900">100% gratuito</strong> y
        siempre lo será.
      </p>
      
      <div className="flex items-center justify-center gap-2 text-slate-600 text-sm mb-8">
        <span>Si te gustó la experiencia, puedes invitarnos un café</span>
        <Coffee className="h-4 w-4 text-[#c2dafd] fill-[#c2dafd]" />
      </div>

      <a
        href={PAYPAL_ME}
        target="_blank"
        rel="noopener noreferrer"
        className="action-secondary"
      >
        <Heart className="h-5 w-5 text-pink-500" />
        Donar con PayPal
        <ExternalLink className="h-4 w-4 text-slate-600 ml-1 opacity-70" />
      </a>

      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border-2 border-slate-100 w-fit mx-auto shadow-sm">
        <ShieldCheck className="h-5 w-5 text-green-500 shrink-0" />
        <p>
          Redirige a PayPal — tú eliges el monto. No almacenamos ningún dato de pago.
        </p>
      </div>
      
    </div>
  );
}