import { Link } from 'react-router-dom';

export default function HeroSection() {
  const HERO_IMAGE = (import.meta.env.VITE_HERO_IMAGE as string) || '';

  return (
    <section 
      className={`relative overflow-hidden rounded-lg border border-border-soft ${HERO_IMAGE ? 'bg-cover bg-center' : 'bg-primary'}`}
      style={HERO_IMAGE ? { 
        backgroundImage: `url('${HERO_IMAGE}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      } : undefined}
    >
      {HERO_IMAGE && (
        <div className="absolute inset-0 bg-black/25" />
      )}
      
      <div className="container-page relative z-10 grid gap-10 py-xl lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <div className="mb-md inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 backdrop-blur-md">
            <span className="material-symbols-outlined !text-base text-primary-fixed" style={{ fontVariationSettings: "'FILL' 1" }}>
              new_releases
            </span>
            <span className="text-caption font-semibold uppercase tracking-wider text-white">New Arrivals Weekly</span>
          </div>
          <h1 className="max-w-lg text-display-lg !text-4xl text-white sm:!text-display-lg">
            Personalize every device you own.
          </h1>
          <p className="mt-md max-w-md text-body-lg text-white/75">
            Covers, skins, tempered glass, watch straps, and cable accessories — premium quality, styled for you,
            fitted to your exact model.
          </p>
          <div className="mt-lg flex gap-3">
            <Link to="/shop/mobile-covers" className="btn-primary !bg-white !text-primary-deep hover:!bg-white/90">
              Shop Now
              <span className="material-symbols-outlined !text-base">arrow_forward</span>
            </Link>
            <Link to="/about" className="btn-secondary !border-white/40 !text-white hover:!bg-white/10">
              Learn More
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: 'verified_user', title: 'Secure Payments', desc: 'Encrypted checkout, every order.' },
            { icon: 'local_shipping', title: 'Fast Delivery', desc: '2-7 day dispatch, tracked.' },
            { icon: 'workspace_premium', title: 'Premium Quality', desc: 'Durable, trend-forward designs.' },
            { icon: 'support_agent', title: 'Real Support', desc: 'WhatsApp us, anytime.' },
          ].map((f) => (
            <div key={f.title} className="rounded-lg border border-white/15 bg-white/10 p-md backdrop-blur-md">
              <span className="material-symbols-outlined text-primary-fixed">{f.icon}</span>
              <p className="mt-2 text-label-sm font-semibold text-white">{f.title}</p>
              <p className="mt-0.5 text-caption text-white/65">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}