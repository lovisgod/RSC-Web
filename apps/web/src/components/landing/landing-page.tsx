"use client";

import { RecentOrderRatingPrompt } from "@/src/components/ratings/recent-order-rating-prompt";

import { getMenuItemCurrentPriceMinor, type MenuItemSummary } from "@rsc/contracts";
import { useQuery } from "@tanstack/react-query";
import {
  AwardIcon,
  BellIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  HeartIcon,
  HelpCircleIcon,
  HomeIcon,
  PlusIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  StarIcon,
  TagIcon,
  TruckIcon,
  UserIcon,
  UtensilsIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { OUTLETS_QUERY } from "@/src/hooks/use-outlets";
import { usePromoNotifications } from "@/src/hooks/use-notifications";
import { cartItemCount, formatNaira } from "@/src/lib/data/cart";
import { getDailySpecials, resolveSpecialImage } from "@/src/lib/data/daily-specials";
import { formatOutletRating, toDisplayOutlet } from "@/src/lib/data/outlets";
import { useAuthStore } from "@/src/stores/auth-store";
import { useCartStore } from "@/src/stores/cart-store";
import { BrandLogo } from "@/src/components/shared/brand-logo";

const trustPillars = [
  {
    title: "TOP QUALITY",
    subtitle: "Always the best",
    icon: AwardIcon,
  },
  {
    title: "FAST DELIVERY",
    subtitle: "On time, every time",
    icon: TruckIcon,
  },
  {
    title: "SAFE & SECURE",
    subtitle: "Your safety, our priority",
    icon: ShieldCheckIcon,
  },
  {
    title: "SUPPORT LOCAL",
    subtitle: "We grow together",
    icon: HeartIcon,
  },
] as const;

const steps = [
  {
    step: "01",
    title: "Pick Outlets",
    subtitle: "Explore live outlets",
    copy: "Browse our curated network of live DineOut NG. Discover specialized menus from authentic Nigerian delicacies to artisanal continental favorites.",
    icon: UtensilsIcon,
  },
  {
    step: "02",
    title: "Build one cart",
    subtitle: "Mix & match freely",
    copy: "Add Jollof from Outlet A and Lebanese Mezze from Outlet B into one single cart. No split app orders or juggling separate deliveries.",
    icon: ShoppingBagIcon,
  },
  {
    step: "03",
    title: "Pay & track live",
    subtitle: "Single checkout & updates",
    copy: "Pay once securely. Watch each kitchen prepare your meals in real-time, then track your unified dispatch right to your doorstep.",
    icon: TruckIcon,
  },
] as const;

const faqItems = [
  {
    question: "Can I really order from multiple DineOut NG Outlets in one transaction?",
    answer:
      "Yes! DineOut NG enables you to add meals from different outlets into a single master cart and pay once. Our dispatch coordination system manages the cooking and pickup so your complete order arrives together.",
  },
  {
    question: "How does delivery pricing work for multi-outlets orders?",
    answer:
      "You pay a transparent delivery fee calculated for your overall trip, without having to pay full separate delivery charges for every single kitchen you order from.",
  },
  {
    question: "How do I track my order if outlets prepare food at different speeds?",
    answer:
      "Our live order tracking screen breaks down the progress of each kitchen in real-time — from kitchen prep and cooking to driver dispatch and final delivery.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We accept all major debit cards, bank transfers, and digital wallets with instant payment confirmation.",
  },
] as const;

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const [activeDailyPage, setActiveDailyPage] = useState(0);
  const [activePromoPage, setActivePromoPage] = useState(0);
  const dailyScrollerRef = useRef<HTMLDivElement | null>(null);
  const promoScrollerRef = useRef<HTMLDivElement | null>(null);

  const isSignedIn = useAuthStore((s) => s.isSignedIn);
  const cart = useCartStore((s) => s.cart);
  const addItemToCart = useCartStore((s) => s.addItem);
  const totalCartCount = cartItemCount(cart);

  const outletsQuery = useQuery(OUTLETS_QUERY);
  const promosQuery = usePromoNotifications();

  const outlets = (outletsQuery.data ?? []).map((outlet, index) => toDisplayOutlet(outlet, index));
  const activePromos = (promosQuery.data ?? []).filter((promo) => promo.isActive);
  const dailySpecials = getDailySpecials(outletsQuery.data ?? []);
  const dailyPageCount = Math.max(1, Math.ceil(dailySpecials.length / 3));
  // Clamp active page so it never exceeds the current page count (avoids setState-in-effect)
  const clampedActivePage = Math.min(activeDailyPage, dailyPageCount - 1);
  const clampedPromoPage = Math.min(activePromoPage, Math.max(0, activePromos.length - 1));

  useEffect(() => {
    // Only update external DOM (scroll position) — no setState here
    dailyScrollerRef.current?.scrollTo({ left: 0 });
  }, [dailyPageCount]);

  useEffect(() => {
    if (!isHelpOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsHelpOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHelpOpen]);

  function handleQuickAddSpecial(special: MenuItemSummary & { outletName: string }) {
    addItemToCart({
      outletId: special.outletId,
      outletName: special.outletName,
      item: {
        id: special.id,
        name: special.name,
        notes: "",
        quantity: 1,
        unitPriceMinor: getMenuItemCurrentPriceMinor(special),
        modifiers: [],
      },
    });

    setAddedToast(`Added "${special.name}" to cart!`);
    setTimeout(() => setAddedToast(null), 2500);
  }

  function scrollPromoOffers(page: number) {
    const offer = promoScrollerRef.current?.children.item(page);
    offer?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
    setActivePromoPage(page);
  }

  function handlePromoScroll() {
    const scroller = promoScrollerRef.current;
    if (!scroller) return;
    const scrollerLeft = scroller.getBoundingClientRect().left;
    const offers = Array.from(scroller.children);
    const closest = offers.reduce(
      (best, offer, index) =>
        Math.abs(offer.getBoundingClientRect().left - scrollerLeft) < best.distance
          ? { index, distance: Math.abs(offer.getBoundingClientRect().left - scrollerLeft) }
          : best,
      { index: 0, distance: Number.POSITIVE_INFINITY },
    );
    setActivePromoPage(closest.index);
  }

  function handleDailyScroll() {
    const scroller = dailyScrollerRef.current;
    if (!scroller) return;

    const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
    if (maxScrollLeft <= 0) {
      setActiveDailyPage(0);
      return;
    }

    const scrollProgress = scroller.scrollLeft / maxScrollLeft;
    const nextPage = Math.round(scrollProgress * (dailyPageCount - 1));
    setActiveDailyPage(Math.min(Math.max(nextPage, 0), dailyPageCount - 1));
  }

  function scrollDailySpecials(page: number) {
    const scroller = dailyScrollerRef.current;
    if (!scroller) return;
    const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
    const targetLeft = dailyPageCount <= 1 ? 0 : (maxScrollLeft / (dailyPageCount - 1)) * page;

    scroller.scrollTo({
      left: targetLeft,
      behavior: "smooth",
    });
  }

  return (
    <main className="grab-landing-shell">
      {/* Toast Notification for quick add */}
      {addedToast && (
        <div className="grab-toast" role="status" aria-live="polite">
          <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="grab-toast__msg">{addedToast}</span>
          <Link href="/cart" className="grab-toast__link">
            View Cart ({totalCartCount}) →
          </Link>
        </div>
      )}

      {/* Top Banner Accent */}
      {!bannerDismissed && (
        <div className="landing-top-banner" aria-label="Announcement">
          <span className="landing-top-banner__message">Multiple orders, One payment,</span>
          <span className="landing-top-banner__badge">One delivery</span>
          <button
            type="button"
            className="landing-top-banner__close"
            aria-label="Dismiss announcement"
            onClick={() => setBannerDismissed(true)}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Clean Full-Width Header Navigation */}
      <header className="landing-header" aria-label="DineOut NG navigation">
        <div className="landing-header__spacer" aria-hidden="true" />

        <div className="landing-header__center">
          <Link
            href="/"
            className="inline-flex items-center justify-center"
            aria-label="DineOut NG home"
          >
            <BrandLogo className="w-44 sm:w-56 md:w-64" priority />
          </Link>
        </div>

        <div className="landing-header__right">
          <Link
            href="/notifications"
            className="landing-icon-btn landing-notif-btn"
            aria-label="View notifications"
          >
            <BellIcon className="w-5 h-5" />
            <span className="landing-notif-dot" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* ── SECTION 1: OUR OUTLETS (Portrait Cards with Full Image & Order Now CTA) ── */}
      <RecentOrderRatingPrompt />

      <section className="grab-section" id="outlets" aria-labelledby="grab-outlets-heading">
        <div className="grab-section__header">
          <h2 id="grab-outlets-heading" className="grab-section__title">
            OUR OUTLETS
          </h2>
        </div>

        {outletsQuery.isPending ? (
          <div className="grab-outlets-portrait-grid">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="grab-portrait-card grab-skeleton" />
            ))}
          </div>
        ) : outletsQuery.isError || outlets.length === 0 ? (
          <div className="grab-empty">
            <UtensilsIcon className="w-8 h-8 text-emerald-500 mb-2" />
            <p>No outlets are available right now. Please check back soon.</p>
          </div>
        ) : (
          <div className="grab-outlets-portrait-grid">
            {outlets.map((outlet) => {
              const isOffline = outlet.isOnline === false;
              const card = (
                <article
                  key={outlet.id}
                  className="grab-portrait-card"
                  data-disabled={isOffline}
                  style={{
                    backgroundColor: outlet.headerColor || "#0d1a12",
                    backgroundImage: `linear-gradient(180deg, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.08) 40%, rgba(0, 0, 0, 0.82) 100%), url(${outlet.image})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                >
                  {/* Card Header: status + rating always on top of image */}
                  <div className="grab-portrait-card__header">
                    <div className="grab-portrait-card__top-meta">
                      <span
                        className="grab-portrait-card__status"
                        data-online={outlet.isOnline !== false}
                      >
                        <span className="grab-portrait-card__status-dot" />
                        <span className="grab-portrait-card__status-label">
                          {outlet.isOnline !== false ? "Open" : "Closed"}
                        </span>
                      </span>
                      <span className="grab-portrait-card__rating">
                        <StarIcon className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {formatOutletRating(outlet.rating)}
                      </span>
                    </div>
                  </div>

                  {/* Spacer to push CTA cleanly to the bottom */}
                  <div className="grab-portrait-card__spacer" />

                  {/* ORDER NOW CTA Pill Button */}
                  <div className="grab-portrait-card__footer">
                    <span className="grab-order-now-btn" aria-hidden="true">
                      <span className="grab-order-now-btn__text">
                        {isOffline ? (
                          "Closed"
                        ) : (
                          <>
                            <span className="grab-order-now-btn__label-full">Order Now</span>
                            <span className="grab-order-now-btn__label-mobile">Order</span>
                          </>
                        )}
                      </span>
                      <span className="grab-order-now-btn__circle">
                        <ChevronRightIcon className="w-4 h-4" />
                      </span>
                    </span>
                  </div>
                </article>
              );
              return (
                <Link
                  key={outlet.id}
                  href={`/outlets/${outlet.id}`}
                  className="block"
                  aria-label={
                    isOffline
                      ? `View ${outlet.name} menu - currently offline`
                      : `Order from ${outlet.name}`
                  }
                >
                  {card}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Daily specials */}
      <section className="grab-section" id="specials" aria-labelledby="grab-specials-heading">
        <div className="grab-section__header">
          <div className="flex items-center gap-1.5">
            <span className="text-xl" role="img" aria-label="Fire">
              &#128293;
            </span>
            <h2 id="grab-specials-heading" className="grab-section__title">
              DAILY SPECIALS
            </h2>
          </div>
          <Link href="/daily-specials" className="grab-section__view-all">
            <span>View All</span>
            <ChevronRightIcon className="w-4 h-4" />
          </Link>
        </div>

        {dailySpecials.length === 0 ? (
          <div className="grab-empty">
            <UtensilsIcon className="w-8 h-8 text-emerald-500 mb-2" />
            <p>
              No daily specials set for today. Kitchens will publish today&apos;s specials soon!
            </p>
          </div>
        ) : (
          <>
            <div
              ref={dailyScrollerRef}
              className="grab-daily-specials-scroll"
              onScroll={handleDailyScroll}
              aria-label="Daily specials carousel"
            >
              {dailySpecials.map((special, idx) => {
                const discountPrice =
                  special.discountPriceMinor ?? special.currentPriceMinor ?? special.priceMinor;
                const originalPrice = special.priceMinor;
                const imageUrl = resolveSpecialImage(special);
                const isFirst = idx === 0;

                return (
                  <article key={special.id} className="grab-daily-special-card">
                    <div className="grab-daily-special-card__badge">
                      {isFirst ? (
                        "TODAY'S PICK"
                      ) : (
                        <>
                          <strong>{special.discountPercent}%</strong>
                          <span>OFF</span>
                        </>
                      )}
                    </div>

                    <div className="grab-daily-special-card__copy">
                      <h3 title={special.name}>{special.name}</h3>
                      <p>{special.description || special.outletName}</p>
                      <div className="grab-daily-special-card__prices">
                        <strong>{formatNaira(discountPrice)}</strong>
                        {originalPrice > discountPrice && <span>{formatNaira(originalPrice)}</span>}
                      </div>
                    </div>

                    <div className="grab-daily-special-card__image-wrap">
                      <img
                        src={imageUrl}
                        alt={special.name}
                        className="grab-daily-special-card__image"
                        loading="lazy"
                      />
                    </div>

                    <button
                      type="button"
                      className="grab-daily-special-card__add-btn"
                      aria-label={`Add ${special.name} to cart`}
                      onClick={() => handleQuickAddSpecial(special)}
                    >
                      <PlusIcon className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </article>
                );
              })}
            </div>

            {dailySpecials.length > 0 && (
              <div className="grab-pagination-dots" aria-label="Daily specials pages">
                {Array.from({ length: dailyPageCount }).map((_, page) => (
                  <button
                    key={page}
                    type="button"
                    aria-label={`Show daily specials page ${page + 1}`}
                    aria-current={clampedActivePage === page ? "true" : undefined}
                    className={`grab-pagination-dot${
                      clampedActivePage === page ? " grab-pagination-dot--active" : ""
                    }`}
                    onClick={() => scrollDailySpecials(page)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section
        className="grab-section"
        id="exclusive-discounts"
        aria-labelledby="grab-exclusive-discounts-heading"
      >
        <div className="grab-section__header">
          <div className="flex items-center gap-1.5">
            <TagIcon className="h-6 w-6 text-[var(--rsc-orange)]" aria-hidden="true" />
            <h2 id="grab-exclusive-discounts-heading" className="grab-section__title">
              EXCLUSIVE DISCOUNTS
            </h2>
          </div>
          {activePromos.length > 0 && (
            <Link href="/notifications" className="grab-section__view-all">
              <span>View All</span>
              <ChevronRightIcon className="w-4 h-4" />
            </Link>
          )}
        </div>

        {promosQuery.isPending ? (
          <div className="grab-promo-empty" aria-label="Loading exclusive discounts" />
        ) : promosQuery.isError ? (
          <div className="grab-promo-empty">
            <p>Discounts could not be loaded.</p>
            <button type="button" onClick={() => void promosQuery.refetch()}>
              Try again
            </button>
          </div>
        ) : activePromos.length === 0 ? (
          <div className="grab-promo-empty">
            <TagIcon className="h-7 w-7" aria-hidden="true" />
            <p>No exclusive discounts are available right now.</p>
          </div>
        ) : (
          <>
            <div
              className="grab-promo-banners-scroll"
              ref={promoScrollerRef}
              onScroll={handlePromoScroll}
              aria-label="Exclusive discount offers"
            >
              {activePromos.map((promo) =>
                promo.imageUrl ? (
                  <div className="grab-promo-image-banner" key={promo.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={promo.imageUrl} alt={promo.title} loading="lazy" />
                  </div>
                ) : (
                  <div className="grab-promo-banner" key={promo.id}>
                    <div className="grab-promo-banner__content">
                      <h3 className="grab-promo-banner__offer-title">{promo.title}</h3>
                      <p className="grab-promo-banner__copy">{promo.body}</p>
                      <span className="grab-promo-banner__code">Code {promo.code}</span>
                    </div>
                    <div className="grab-promo-banner__graphic">
                      <div
                        className="grab-promo-banner__circle-badge"
                        aria-label={`${promo.discountPercent} percent off ${promo.discountTarget === "DELIVERY" ? "delivery" : "orders"}`}
                      >
                        <small>GET</small>
                        <strong>{promo.discountPercent}%</strong>
                        <small>OFF</small>
                      </div>
                      <span className="grab-promo-banner__limited-ribbon">
                        {promo.discountTarget === "DELIVERY" ? "DELIVERY FEE" : "ORDER TOTAL"}
                      </span>
                    </div>
                  </div>
                ),
              )}
            </div>
            {activePromos.length > 1 && (
              <div className="grab-pagination-dots" aria-label="Exclusive discount pages">
                {activePromos.map((promo, page) => (
                  <button
                    key={promo.id}
                    type="button"
                    aria-label={`Show exclusive discount ${page + 1}`}
                    aria-current={clampedPromoPage === page ? "true" : undefined}
                    className={`grab-pagination-dot${clampedPromoPage === page ? " grab-pagination-dot--active" : ""}`}
                    onClick={() => scrollPromoOffers(page)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* ── SECTION 4: TRUST & BENEFIT FAB (hidden by default) ── */}
      <button
        type="button"
        className="grab-help-fab"
        aria-label="Why choose DineOut NG"
        aria-expanded={isHelpOpen}
        aria-controls="grab-help-popover"
        onClick={() => setIsHelpOpen((open) => !open)}
      >
        <HelpCircleIcon className="w-6 h-6" />
      </button>

      {isHelpOpen && (
        <>
          <div
            className="grab-help-backdrop"
            aria-hidden="true"
            onClick={() => setIsHelpOpen(false)}
          />
          <div
            id="grab-help-popover"
            className="grab-help-popover"
            role="dialog"
            aria-label="Why choose DineOut NG"
          >
            <div className="grab-help-popover__header">
              <span className="grab-help-popover__title">Why choose DineOut NG</span>
              <button
                type="button"
                className="grab-help-popover__close"
                aria-label="Close benefits"
                onClick={() => setIsHelpOpen(false)}
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="grab-help-popover__grid">
              {trustPillars.map((item) => {
                const IconComp = item.icon;
                return (
                  <div key={item.title} className="grab-trust-pillar">
                    <div className="grab-trust-pillar__icon-circle">
                      <IconComp className="w-5 h-5 text-emerald-400" />
                    </div>
                    <h3 className="grab-trust-pillar__title">{item.title}</h3>
                    <p className="grab-trust-pillar__subtitle">{item.subtitle}</p>
                  </div>
                );
              })}
            </div>

            <div className="grab-help-popover__scroll">
              <div className="grab-help-popover__block">
                <span className="grab-section-eyebrow">SIMPLE 3-STEP PROCESS</span>
                <h2 className="grab-steps-title grab-help-popover__heading">
                  How DineOut NG order works
                </h2>
                <p className="grab-steps-desc">
                  Ordering from multiple outlets used to mean multiple delivery fees and separate
                  app checkouts. DineOut NG simplifies everything into 3 steps.
                </p>

                <div className="grab-help-popover__steps">
                  {steps.map((step) => {
                    const IconComp = step.icon;
                    return (
                      <div key={step.title} className="grab-step-card">
                        <div className="grab-step-card__top">
                          <span className="grab-step-card__num">{step.step}</span>
                          <div className="grab-step-card__icon-box">
                            <IconComp className="w-5 h-5" />
                          </div>
                        </div>
                        <span className="grab-step-card__sub">{step.subtitle}</span>
                        <h3 className="grab-step-card__title">{step.title}</h3>
                        <p className="grab-step-card__copy">{step.copy}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grab-help-popover__block">
                <span className="grab-section-eyebrow">GOT QUESTIONS?</span>
                <h2 className="grab-section__title grab-help-popover__heading">
                  Frequently asked questions
                </h2>

                <div className="grab-faq-list">
                  {faqItems.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.question} className="grab-faq-item" data-open={isOpen}>
                        <button
                          type="button"
                          className="grab-faq-question"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                        >
                          <span className="flex items-center gap-2.5">
                            <HelpCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>{item.question}</span>
                          </span>
                          <ChevronDownIcon
                            className={`w-5 h-5 transition-transform duration-200 ${
                              isOpen ? "rotate-180 text-emerald-400" : "text-gray-400"
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="grab-faq-answer">
                            <p>{item.answer}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── BOTTOM TAGLINE BANNER ── */}
      <section className="grab-section grab-bottom-banner" aria-label="Order in three steps">
        <p className="grab-bottom-banner__lead">
          Single or multiple orders, <strong>one payment</strong>, <strong>one delivery</strong> —
          in 3 steps.
        </p>
        <div className="grab-bottom-banner__steps" aria-label="Ordering steps">
          <span className="grab-bottom-banner__step">
            <span className="grab-bottom-banner__step-num">1</span> Pick outlets
          </span>
          <span className="grab-bottom-banner__step">
            <span className="grab-bottom-banner__step-num">2</span> Build one cart
          </span>
          <span className="grab-bottom-banner__step">
            <span className="grab-bottom-banner__step-num">3</span> Pay & track live
          </span>
        </div>
      </section>

      {/* ── MOBILE STICKY BOTTOM NAVIGATION BAR ── */}
      <nav className="grab-bottom-nav" aria-label="Mobile bottom navigation">
        <Link href="/" className="grab-bottom-nav__item grab-bottom-nav__item--active">
          <HomeIcon className="w-5 h-5" />
          <span>Home</span>
        </Link>
        <Link href="/orders" className="grab-bottom-nav__item">
          <ReceiptIcon className="w-5 h-5" />
          <span>Orders</span>
        </Link>
        <Link
          href="/cart"
          className="grab-bottom-nav__item grab-bottom-nav__item--center-cart"
          aria-label="View Cart"
        >
          <div className="grab-bottom-nav__cart-circle">
            <ShoppingBagIcon className="w-5 h-5 text-white" />
            {totalCartCount > 0 && (
              <span className="grab-bottom-nav__cart-badge">{totalCartCount}</span>
            )}
          </div>
          <span>Cart</span>
        </Link>
        <Link href="/favorites" className="grab-bottom-nav__item">
          <HeartIcon className="w-5 h-5" />
          <span>Favourites</span>
        </Link>
        <Link href={isSignedIn ? "/profile" : "/sign-in"} className="grab-bottom-nav__item">
          <UserIcon className="w-5 h-5" />
          <span>Account</span>
        </Link>
      </nav>
    </main>
  );
}
