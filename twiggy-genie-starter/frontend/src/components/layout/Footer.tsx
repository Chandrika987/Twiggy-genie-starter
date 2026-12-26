export function Footer() {
  return (
    <footer className="mt-20 border-t border-forest/10 bg-forest text-ivory">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-display text-3xl">Twiggy Genie</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ivory/70">
            An editorial food-commerce atelier. Catalogue, cart, and confirmation live on the
            Twiggy Commerce API — never on invented kitchen data.
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-brass">Cities</p>
          <p className="mt-3 text-sm leading-7 text-ivory/80">
            Bengaluru · Mumbai · Delhi
            <br />
            Hyderabad · Chennai · Pune
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-brass">Ordering notes</p>
          <p className="mt-3 text-sm leading-relaxed text-ivory/80">
            Preparation time is kitchen-reported. A route-based delivery estimate is not configured.
            Orders above ₹2,000 need a second confirmation.
          </p>
        </div>
      </div>
    </footer>
  );
}
