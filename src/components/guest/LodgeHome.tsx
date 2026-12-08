const lodgeShots = [
  {
    src: "/lodge/pool-lapa.jpg",
    alt: "Thatched dining lapa beside the lodge swimming pool",
    className: "lodge-shot wide",
  },
  {
    src: "/lodge/balcony.jpg",
    alt: "A quiet balcony table looking over the trees and the stream",
    className: "lodge-shot",
  },
  {
    src: "/lodge/chalets.jpg",
    alt: "Thatched chalets set among trees and wooden walkways",
    className: "lodge-shot",
  },
  {
    src: "/lodge/pool-fountain.jpg",
    alt: "The lodge pool with blue tiles and a fountain",
    className: "lodge-shot wide",
  },
] as const;

type LodgeHomeProps = {
  onViewMenu: () => void;
  viewMenuLabel: string;
  openingHours?: { day: string; opens: string; closes: string }[];
  promotions?: { id: string; title: string; details: string; active: boolean }[];
};

/**
 * Presentational screen in src/components/guest.
 * The guest HOME tab. Photos stay in fixed frames so they are cropped, not stretched,
 * and each frame, link, and button responds when the pointer moves over it.
 */
export function LodgeHome({ onViewMenu, viewMenuLabel, openingHours = [], promotions = [] }: LodgeHomeProps) {
  const visiblePromotions = promotions.filter((promotion) => promotion.active);
  return (
    <article className="lodge-home">
      <section className="lodge-hero">
        <img src="/lodge/forest-path.jpg" alt="A shaded path leading to thatched lodges in the forest" />
        <div className="lodge-hero-copy">
          <p className="lodge-kicker">Galaxy Forest Lodge</p>
          <h2>Welcome to Galaxy Forest Lodge</h2>
          <blockquote>“In every walk with nature one receives far more than he seeks.”</blockquote>
          <button type="button" className="lodge-menu-button light" onClick={onViewMenu}>
            {viewMenuLabel}
          </button>
        </div>
      </section>

      <section className="lodge-intro">
        <p>
          Our Lodge ensure that you get the experience you deserve with high service from our trained and skilled
          employees and travel with our team to explore the beautiful environment filled with animals and enjoy our
          activities.
        </p>
      </section>

      <section className="lodge-gallery" aria-label="Why choose us">
        <header>
          <p className="lodge-kicker">The grounds</p>
          <h2>Why choose us</h2>
        </header>
        <div className="lodge-mosaic">
          {lodgeShots.map((shot) => (
            <figure key={shot.src} className={shot.className}>
              <img src={shot.src} alt={shot.alt} />
              <figcaption>Why choose us</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="lodge-about">
        <div className="lodge-copy">
          <p className="lodge-kicker">Manguzi forest</p>
          <h2>About Galaxy Forest Lodge</h2>
          <p className="lodge-treat">Get the best treatment and luxury Treats!</p>
          <p>
            Nestled in the heart of Manguzi forest, this newly-built lodge offers a haven of relaxation for
            nature-loving guests. With 24 fully-furnished units accommodating up to 61 people, this lodge provides a
            unique blend of comfort and serenity. Surrounded by lush vegetation and the soothing sounds of a pristine
            water stream, guests can marvel at the diverse birdlife and protected Samango monkeys. Enjoy delicious meals
            at the on-site restaurant or unwind by the poolside, capturing unforgettable moments along the scenic
            boardwalk.
          </p>
        </div>
        <ul className="lodge-facts">
          <li>
            <strong>24</strong>
            <span>Fully-furnished units</span>
          </li>
          <li>
            <strong>61</strong>
            <span>Guests at full lodge</span>
          </li>
          <li>
            <strong>7</strong>
            <span>Days open, all day</span>
          </li>
        </ul>
      </section>

      <section className="lodge-why">
        <div className="lodge-copy">
          <p className="lodge-kicker">A natural paradise</p>
          <h2>Why choose us?</h2>
          <p className="lodge-treat">Nature is having the best experience all the time</p>
          <p>
            The beauty of staying at this lodge lies in its ability to transport you to a natural paradise, far from the
            hustle and bustle of modern life. Immerse yourself in the serene sounds of birdsong and the tranquility of
            the flowing water stream, restoring your mind, body, and soul. Whether you're seeking a romantic getaway, a
            family vacation, or a peaceful retreat, the lodge's combination of comfort, wildlife, and enchanting scenery
            makes it the perfect choice for any nature lover
          </p>
        </div>
      </section>

      {visiblePromotions.length > 0 ? (
        <section className="lodge-contact">
          <div className="lodge-card">
            <h2>Promotions</h2>
            {visiblePromotions.map((promotion) => (
              <p key={promotion.id}>
                <span>{promotion.title}</span>
                {promotion.details}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      <section className="lodge-contact">
        <div className="lodge-card">
          <h2>Contact us</h2>
          <p>
            <span>Email</span>
            <a href="mailto:forestlodge@thegalaxyspace.co.za">forestlodge@thegalaxyspace.co.za</a>
          </p>
          <p>
            <span>Number</span>
            <a href="tel:+27711900015">+27711900015</a>
          </p>
          <p>
            <span>Address</span>
            KwaNgwanase, Manguzi, South Africa, 3973
          </p>
        </div>
        <div className="lodge-card">
          <h2>Opening hours</h2>
          <dl>
            {(openingHours.length > 0
              ? openingHours
              : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({
                  day,
                  opens: "00:00",
                  closes: "23:59",
                }))
            ).map((openingDay) => (
              <div key={openingDay.day}>
                <dt>{openingDay.day}</dt>
                <dd>
                  {openingDay.opens} - {openingDay.closes}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <footer className="lodge-footer">© 2026 Galaxy Forest Lodge. All rights reserved</footer>
    </article>
  );
}
