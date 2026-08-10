/*!
 * recovered-animations.js
 *
 * This static snapshot of the Red Bull Amber Edition PDP kept the rendered
 * DOM + CSS but lost the Next.js/React application bundle, so none of the
 * live GSAP/ScrollTrigger/Embla wiring runs. This file is a clean-room
 * vanilla-JS reconstruction of that behaviour, written against:
 *
 *   - assets/js/page-6971e9f2fc543b2c.js  (product page chunk: hero /
 *     ProductEditionStage[Desktop|Mobile], QaSummary accordion+tabs)
 *   - assets/js/2019-2b464f9341fcede6.js  (ProductRail carousel, module 16012)
 *   - assets/js/1542-a0e881d4feb282e1.js  (AthleteTeaser, CarouselIndicator,
 *     CompanyTeaser, ProductBanderoleTeaser)
 *   - assets/js/2769-b0035003defe0b6a.js  (RailFlyOver / RailFlyOverModal)
 *
 * Every ScrollTrigger start/end/scrub value, GSAP tween target and Embla
 * option below was copied from those bundles (grep the module numbers
 * referenced in each function's comment to find the source). Where the
 * live code depends on GSAP Club plugins (ScrollSmoother/SplitText) or on
 * Embla's `internalEngine()` advanced API, this file uses the free
 * GSAP core + ScrollTrigger and the public embla-carousel package, with a
 * documented fallback if an internal API shape has drifted.
 */
(function () {
  "use strict";

  // Tell the offline-fix inline script (index.html, end of <body>) to
  // stand down: its generic "force opacity:1/transform:none on any
  // parked inline style" pass would otherwise race our real
  // ScrollTrigger-driven reveals and snap them to their end state
  // regardless of scroll position.
  window.__rbAnimationsRecovered = true;

  function q(root, sel) {
    return (root || document).querySelector(sel);
  }
  function qa(root, sel) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function byClass(root, partial) {
    return q(root, '[class*="' + partial + '"]');
  }
  function allByClass(root, partial) {
    return qa(root, '[class*="' + partial + '"]');
  }
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }
  function safe(name, fn) {
    try {
      fn();
    } catch (err) {
      if (window.console) {
        console.warn("[recovered-animations] " + name + " failed:", err);
      }
    }
  }

  ready(function () {
    var hasGSAP = typeof window.gsap !== "undefined";
    var hasST = hasGSAP && !!window.ScrollTrigger;
    if (hasGSAP && hasST) {
      gsap.registerPlugin(ScrollTrigger);
    }

    safe("ProductRail carousel", initProductRail);
    safe("Hero ProductEditionStage", function () {
      if (!hasGSAP || !hasST) return;
      initHeroDesktop();
      initHeroMobile();
    });
    safe("AthleteTeaser carousel", initAthleteTeaser);
    safe("CompanyTeaser", function () {
      if (!hasGSAP || !hasST) return;
      initCompanyTeaser();
    });
    safe("ProductBanderoleTeaser", function () {
      if (!hasGSAP || !hasST) return;
      initProductBanderoleTeaser();
    });
    safe("QaSummary accordion/tabs", initQaSummary);
    safe("RailFlyOver modal", initRailFlyOver);

    // Give layout one more pass once images/fonts settle so pinned/scrub
    // sections measure correctly.
    if (hasST) {
      window.addEventListener("load", function () {
        setTimeout(function () {
          ScrollTrigger.refresh();
        }, 300);
      });
    }
  });

  // ---------------------------------------------------------------------
  // ProductRail carousel (Embla) — source: 2019-2b464f9341fcede6.js #16012
  // ---------------------------------------------------------------------
  function initProductRail() {
    var hasEmbla = typeof window.EmblaCarousel !== "undefined";
    var containers = allByClass(document, "ProductRail_container__");
    containers.forEach(function (container) {
      var viewport = byClass(container, "ProductRail_embla__viewport__");
      var emblaContainer = byClass(container, "ProductRail_embla__container__");
      var slides = allByClass(container, "ProductRail_embla__slide__");
      var rotatorCards = allByClass(container, "ProductRail_rotator-card__");
      var prevBtn = byClass(container, "ProductRail_slider-button--prev__");
      var nextBtn = byClass(container, "ProductRail_slider-button--next__");
      if (!viewport || !emblaContainer || !slides.length) return;

      var isDesktop = window.matchMedia("(width >= 1000px)").matches;
      var DESKTOP_SLIDE_W = 172;
      var MOBILE_SLIDE_W = 144;
      var S = 168 / 144 - 1;

      var emblaApi = null;
      if (hasEmbla) {
        var options = {
          align: isDesktop ? "start" : "center",
          loop: true,
          skipSnaps: true,
          direction: "ltr",
          watchDrag: true,
        };
        try {
          emblaApi = window.EmblaCarousel(viewport, options);
        } catch (e) {
          emblaApi = null;
        }
      }

      // "is-dragging" class toggle (source used an Embla class-names
      // plugin; reproduced directly with pointer events).
      var addDragClass = function () {
        emblaContainer.classList.add("ProductRail_is-dragging__M8b3k", "is-dragging");
      };
      var removeDragClass = function () {
        emblaContainer.classList.remove("ProductRail_is-dragging__M8b3k", "is-dragging");
      };
      if (emblaApi) {
        emblaApi.on("pointerDown", addDragClass);
        emblaApi.on("pointerUp", removeDragClass);
      }

      // Buttons.
      if (emblaApi && prevBtn) {
        prevBtn.addEventListener("click", function () {
          emblaApi.scrollPrev();
        });
      }
      if (emblaApi && nextBtn) {
        nextBtn.addEventListener("click", function () {
          emblaApi.scrollNext();
        });
      }

      // Visual "rotator" 3D fan effect — replicates the CSS custom
      // properties (--desktop-rotation / --mobile-rotation / --mobile-scale)
      // and data-desktop-* attributes the CSS in
      // 406df53a73d16c66_5854a04b3a2f9bf5.css keys off of.
      function updateRotator() {
        if (!emblaApi || !rotatorCards.length) return;
        var desktopNow = window.matchMedia("(width >= 1000px)").matches;
        try {
          var engine = emblaApi.internalEngine();
          var loopPoints = engine.slideLooper && engine.slideLooper.loopPoints;
          var a = engine.location.get();
          var dirMul = 1; // ltr
          rotatorCards.forEach(function (el, r) {
            var loopPoint = loopPoints && loopPoints[r] ? loopPoints[r].loopPoint : 0;
            var n = (a || 0) < loopPoint;
            var h = n
              ? ((a || 0) + (engine.containerRect.width || 0) - loopPoint) / DESKTOP_SLIDE_W * dirMul
              : ((a || 0) / DESKTOP_SLIDE_W + r) * dirMul;
            var pastSelected = h < 0;
            var selected = h < 1;
            var v = rotatorCards.length;
            var lp = loopPoints && loopPoints.filter(function (lpEntry) {
              return lpEntry.index === r;
            })[0];
            var m = !!(lp && lp.loopPoint) && (lp.loopPoint > 0 ? a > lp.loopPoint : a < lp.loopPoint);
            var p = (0 - (500 - a - 72 - 144 * r) / 144) * dirMul;
            var _p = a > 0
              ? (0 - (500 - a - 72 - 144 * r) / 144 - v) * dirMul
              : (0 - (500 - a - 72 - 144 * r) / 144 + v) * dirMul;
            var x = m ? _p : p;
            var g = Math.min(Math.max(x > 0 ? (1 - x) * S + 1 : (1 + x) * S + 1, 1), S + 1);
            el.style.setProperty("--desktop-rotation", String(h));
            el.style.setProperty("--mobile-rotation", String(x));
            el.style.setProperty("--mobile-scale", String(g));
            el.style.setProperty("--mobile-start-index", String(Math.abs(x)));
            el.setAttribute("data-desktop-past-selected", JSON.stringify(pastSelected));
            el.setAttribute("data-desktop-selected", JSON.stringify(selected));
            el.setAttribute("data-desktop-looped", JSON.stringify(n));
          });
        } catch (e) {
          // Fallback: internalEngine() shape drifted from the version this
          // was captured against. Approximate with a simple index-delta
          // rotation so the carousel still looks intentional.
          var selectedIndex = emblaApi.selectedScrollSnap();
          rotatorCards.forEach(function (el, r) {
            var delta = r - selectedIndex;
            el.style.setProperty("--desktop-rotation", String(delta));
            el.style.setProperty("--mobile-rotation", String(delta));
            el.style.setProperty("--mobile-scale", "1");
            el.setAttribute("data-desktop-selected", JSON.stringify(delta === 0));
            el.setAttribute("data-desktop-past-selected", JSON.stringify(delta < 0));
            el.setAttribute("data-desktop-looped", "false");
          });
        }
        rotatorCards.forEach(function (el) {
          el.style.setProperty("--selected-index", String(emblaApi.selectedScrollSnap()));
        });
      }

      if (emblaApi) {
        var raf = 0;
        var onScroll = function () {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(updateRotator);
        };
        emblaApi.on("select", updateRotator);
        emblaApi.on("reInit", updateRotator);
        emblaApi.on("scroll", onScroll);
        emblaApi.on("resize", onScroll);
        updateRotator();

        // "is-in-view" bookkeeping used purely for the CSS that hides
        // offscreen clones from assistive tech / avoids flicker.
        slides.forEach(function (slide) {
          slide.classList.add("is-in-view");
        });
      }
    });
  }

  // ---------------------------------------------------------------------
  // Hero — ProductEditionStageDesktop
  // source: page-6971e9f2fc543b2c.js, function D (module using t(80354))
  // ---------------------------------------------------------------------
  function initHeroDesktop() {
    var root = byClass(document, "ProductEditionStage_wide__");
    if (!root) return;
    var stageContainer = byClass(root, "ProductEditionStageDesktop_stage-container__");
    var stageBgImg = byClass(root, "ProductEditionStageDesktop_stage-bg-img-desktop__");
    var focusContainer = byClass(root, "ProductEditionStageDesktop_focus-container__");
    var flavorText = byClass(root, "ProductEditionStageDesktop_flavor-text__");
    var benefitsInner = byClass(root, "ProductEditionStageDesktop_benefits-inner__");
    var ingredientSquare = byClass(root, "ProductEditionStageDesktop_ingredient-square-desktop__");
    var canMaskSquare = byClass(root, "ProductEditionStageDesktop_can-mask-square-desktop__");
    var ingredientsContainer = byClass(root, "ProductEditionStageDesktop_ingredients-container__");
    var canPulltab = byClass(root, "ProductEditionStageDesktop_can-pulltab-desktop__");
    var ingredientsSpacer = byClass(root, "ProductEditionStageDesktop_ingredients-spacer-desktop__");
    var ingredientCards = allByClass(root, "IngredientsList_ingredients-ingredient-wrap__");

    var mm = gsap.matchMedia();
    mm.add("(width >= 1000px)", function () {
      // Benefits kicker/title + each benefits-point fade up on enter.
      setupBenefitsReveal(root, "ProductEditionStageDesktop_benefits-content__");

      // Ingredients pulltab "opens" as the ingredients section reaches
      // the top of the viewport (100px of scrub).
      if (ingredientsContainer && canPulltab) {
        gsap.timeline({
          scrollTrigger: { trigger: ingredientsContainer, start: "top top", end: "+=100px", scrub: 0 },
        }).fromTo(canPulltab, { attr: { "data-opened": "false" } }, { attr: { "data-opened": "true" } });
      }

      // Corner treatment hides once benefits section is nearly scrolled past.
      if (benefitsInner && ingredientSquare) {
        ScrollTrigger.create({
          trigger: benefitsInner,
          start: "bottom top+=10%",
          scrub: false,
          onEnter: function () { ingredientSquare.setAttribute("data-hide-corners", "true"); },
          onLeaveBack: function () { ingredientSquare.removeAttribute("data-hide-corners"); },
          toggleActions: "play none none reverse",
        });
      }

      // Ingredient square + can mask square both grow to fill their box.
      if (benefitsInner && ingredientSquare && canMaskSquare) {
        var tl = gsap.timeline({
          scrollTrigger: { trigger: benefitsInner, start: "center center", end: "bottom top", scrub: true },
        });
        tl.to(ingredientSquare, { maxWidth: "100%", height: "100%", ease: "none", duration: 0.5 });
        tl.to(canMaskSquare, { maxWidth: "100%", height: "100%", ease: "none", duration: 0.5 }, "<");
      }

      // Background can image parallax.
      if (stageContainer && stageBgImg) {
        gsap.timeline({
          scrollTrigger: { trigger: stageContainer, start: "bottom bottom", end: "bottom top", scrub: true },
        }).to(stageBgImg, { y: "+=25%", ease: "none", duration: 0.5 });
      }

      // "Flavor text" giant background-image-clipped headline parallax.
      if (focusContainer && flavorText) {
        gsap.timeline({
          scrollTrigger: { trigger: focusContainer, start: "top bottom", end: "bottom top", scrub: true },
        }).to(flavorText, { backgroundPositionY: "-=25%", ease: "none", duration: 0.5 });
      }

      // Ingredient cards: staggered stacked reveal (250px offset per card).
      if (ingredientsSpacer && ingredientCards.length) {
        ingredientCards.forEach(function (card, r) {
          gsap.fromTo(
            card,
            { y: "100%", "--scale": 1, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.5,
              ease: "power1.out",
              scrollTrigger: {
                trigger: ingredientsSpacer,
                toggleActions: "play none none reverse",
                start: "top+=" + 250 * r + " center",
                onEnter: function () {
                  card.setAttribute("data-layer", "true");
                  for (var i = r - 1; i >= 0; i--) {
                    gsap.to(ingredientCards[i], {
                      duration: 0.3,
                      "--indexminusi": r - i,
                      "--index": r,
                      "--scale": 1 - 0.1 * (r - i),
                      ease: "power1.out",
                      attr: { "data-hidden": "true", "data-layer": r - i <= 2 ? "true" : "" },
                    });
                  }
                },
                onLeaveBack: function () {
                  card.removeAttribute("data-hidden");
                  for (var i = r - 1; i >= 0; i--) {
                    gsap.to(ingredientCards[i], {
                      duration: 0.3,
                      "--indexminusi": r - i - 1,
                      "--index": r,
                      "--scale": 1 - 0.1 * (r - i - 1),
                      ease: "power1.out",
                      attr: { "data-hidden": "true", "data-layer": r - i - 1 <= 2 ? "true" : "" },
                    });
                  }
                },
              },
            }
          );
        });
      }
    });
  }

  // ---------------------------------------------------------------------
  // Hero — ProductEditionStageMobile
  // source: page-6971e9f2fc543b2c.js, function O (module using t(63316))
  // ---------------------------------------------------------------------
  function initHeroMobile() {
    var root = byClass(document, "ProductEditionStage_narrow__");
    if (!root) return;
    var stage = byClass(root, "ProductEditionStageMobile_stage__");
    var bgImg = byClass(root, "ProductEditionStageMobile_bg-img__");
    var focus = byClass(root, "ProductEditionStageMobile_focus__");
    var flavorTextWrap = byClass(root, "ProductEditionStageMobile_flavor-text-wrap__");
    var flavorText = byClass(root, "ProductEditionStageMobile_flavor-text__");
    var focusButtonSticky = byClass(root, "ProductEditionStageMobile_focus-button-sticky__");
    var ingredientCardsContainer = byClass(root, "ProductEditionStageMobile_ingredient-cards-container__");
    var ingredientCardsSpacerAfter = byClass(root, "ProductEditionStageMobile_ingredient-cards-spacer-after-mobile__");
    var pulltab = byClass(root, "ProductEditionStageMobile_ingredient-cards-pulltab__");
    var ingredientCards = allByClass(root, "IngredientsList_ingredients-ingredient-wrap__");

    var mm = gsap.matchMedia();
    mm.add("(width < 1000px)", function () {
      setupBenefitsReveal(root, "ProductEditionStageMobile_benefits-content__");

      if (ingredientCardsContainer && pulltab) {
        gsap.timeline({
          scrollTrigger: { trigger: ingredientCardsContainer, start: "top top", end: "+=100px", scrub: 0 },
        }).fromTo(pulltab, { attr: { "data-opened": "false" } }, { attr: { "data-opened": "true" } });
      }

      if (stage && bgImg) {
        gsap.timeline({
          scrollTrigger: { trigger: stage, start: "top top", end: "bottom bottom", scrub: true },
        }).to(bgImg, { scale: 1.1, ease: "none" });
      }

      if (focus && flavorTextWrap && flavorText) {
        gsap.timeline({
          scrollTrigger: { trigger: focus, start: "top bottom", endTrigger: flavorTextWrap, end: "bottom top", scrub: true },
        }).to(flavorText, { backgroundPositionY: "-=100%", ease: "none", duration: 0.5 });
      }

      if (stage && focusButtonSticky) {
        ScrollTrigger.create({
          trigger: stage,
          start: "center center",
          onEnter: function () { focusButtonSticky.setAttribute("data-show", "true"); },
          onLeaveBack: function () { focusButtonSticky.setAttribute("data-show", "false"); },
        });
      }

      if (ingredientCardsSpacerAfter && ingredientCards.length) {
        var spacingVar = parseInt(
          getComputedStyle(document.documentElement).getPropertyValue("--cosmos-spacing-x-loose"),
          10
        ) || 0;
        ingredientCards.forEach(function (card, r) {
          gsap.fromTo(
            card,
            { y: 250, opacity: 0, "--scale": 1 },
            {
              y: 0,
              opacity: 1,
              duration: 0.5,
              ease: "power1.out",
              scrollTrigger: {
                trigger: ingredientCardsSpacerAfter,
                toggleActions: "play none none reverse",
                start: "top+=" + (r + 1) * (250 + spacingVar) + " bottom",
                onEnter: function () {
                  card.setAttribute("data-layer", "true");
                  for (var i = r - 1; i >= 0; i--) {
                    gsap.to(ingredientCards[i], {
                      duration: 0.3,
                      "--indexminusi": r - i,
                      "--index": r,
                      "--scale": 1 - 0.1 * (r - i),
                      ease: "power1.out",
                      attr: { "data-hidden": "true", "data-layer": r - i <= 2 ? "true" : "" },
                    });
                  }
                },
                onLeaveBack: function () {
                  card.removeAttribute("data-hidden");
                  for (var i = r - 1; i >= 0; i--) {
                    gsap.to(ingredientCards[i], {
                      duration: 0.3,
                      "--indexminusi": r - i - 1,
                      "--index": r,
                      "--scale": 1 - 0.1 * (r - i - 1),
                      ease: "power1.out",
                      attr: { "data-hidden": "true", "data-layer": r - i - 1 <= 2 ? "true" : "" },
                    });
                  }
                },
              },
            }
          );
        });
      }
    });
  }

  // Shared by both hero variants — kicker/title block + each benefits
  // point fades up + in when its wrapping `[data-active]` block is 75%
  // up the viewport. source: identical in both function D and function O.
  function setupBenefitsReveal(root, contentPartialClass) {
    var contentEl = byClass(root, contentPartialClass);
    if (!contentEl) return;
    var groups = [];
    var headingWrap = contentEl.children[0];
    if (headingWrap && headingWrap.children[0]) {
      groups.push({ trigger: headingWrap, target: headingWrap.children[0] });
    }
    qa(contentEl, "[data-active]").forEach(function (activeWrap) {
      var point = byClass(activeWrap, "benefits-point__");
      if (point) groups.push({ trigger: activeWrap, target: point });
    });
    groups.forEach(function (g) {
      gsap.fromTo(
        g.target,
        { autoAlpha: 0, y: "100%" },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.5,
          scrollTrigger: { trigger: g.trigger, start: "top 75%", toggleActions: "play none none reverse" },
        }
      );
    });
  }

  // ---------------------------------------------------------------------
  // AthleteTeaser carousel + CarouselIndicator (autoplay progress bar)
  // source: 1542-a0e881d4feb282e1.js #75038
  // ---------------------------------------------------------------------
  function initAthleteTeaser() {
    var container = byClass(document, "AthleteTeaser_container__");
    if (!container) return;
    var items = allByClass(container, "AthleteTeaser_item__");
    var indicatorWrap = byClass(container, "AthleteTeaser_carousel-indicator__");
    if (!items.length || !indicatorWrap) return;
    var indicators = allByClass(indicatorWrap, "CarouselIndicator_indicator__");
    var length = items.length;
    var PAGE_DURATION = 5000;
    var active = 0;
    var timer = null;

    function render() {
      items.forEach(function (item, i) {
        if (i === active) {
          item.setAttribute("data-role", "active");
        } else if (i === (active + 1) % length) {
          item.setAttribute("data-role", "next");
        } else {
          item.removeAttribute("data-role");
        }
      });
      indicators.forEach(function (ind, i) {
        var isActive = i === active;
        ind.setAttribute("data-active", isActive ? "true" : "false");
        var progress = byClass(ind, "CarouselIndicator_progress__");
        if (!progress) return;
        // Force reflow so the width:0 -> width:100% transition replays
        // every time this indicator becomes active again.
        progress.style.transition = "none";
        progress.style.width = "0%";
        if (isActive) {
          // eslint-disable-next-line no-unused-expressions
          progress.offsetWidth;
          progress.style.transition = "width " + PAGE_DURATION + "ms linear";
          progress.style.width = "100%";
        }
      });
    }

    function goTo(nextIndex) {
      var current = items[active];
      var finish = function () {
        active = nextIndex;
        render();
        startTimer();
      };
      if (current) {
        current.dataset.status = "animate-out";
        var done = false;
        var onEnd = function () {
          if (done) return;
          done = true;
          current.removeEventListener("transitionend", onEnd);
          current.dataset.status = "";
          finish();
        };
        current.addEventListener("transitionend", onEnd);
        setTimeout(onEnd, 700); // safety net if no transition fires
      } else {
        finish();
      }
    }

    function advance() {
      goTo((active + 1) % length);
    }

    function startTimer() {
      stopTimer();
      timer = setTimeout(advance, PAGE_DURATION);
    }
    function stopTimer() {
      if (timer) clearTimeout(timer);
      timer = null;
    }

    indicators.forEach(function (ind, i) {
      ind.addEventListener("click", function () {
        stopTimer();
        goTo(i);
      });
    });

    render();
    startTimer();
  }

  // ---------------------------------------------------------------------
  // CompanyTeaser — source: 1542-a0e881d4feb282e1.js #1603
  // ---------------------------------------------------------------------
  function initCompanyTeaser() {
    var container = byClass(document, "CompanyTeaser_container__");
    if (!container) return;
    var inner = byClass(container, "CompanyTeaser_inner__");
    var videoWrap = byClass(container, "CompanyTeaser_video__wrapper__");
    var video = byClass(container, "CompanyTeaser_video__video__");
    var teaserContainer = byClass(container, "CompanyTeaser_teaser__container__");
    if (!inner) return;

    var scaleTween = videoWrap ? gsap.to(videoWrap, { scale: 1, paused: true }) : null;
    var textTl = teaserContainer
      ? gsap.timeline({ paused: true, ease: "none" }).from(teaserContainer, { opacity: 0, yPercent: 15 }).to(teaserContainer, { opacity: 1, yPercent: 0 })
      : null;

    if (textTl) {
      ScrollTrigger.create({ trigger: inner, start: "top 50%", end: "top 25%", animation: textTl, scrub: true });
    }
    if (scaleTween) {
      ScrollTrigger.create({ trigger: inner, start: "top 66%", end: "top 25%", animation: scaleTween, scrub: true });
    }
    if (video) {
      ScrollTrigger.create({
        trigger: inner,
        start: "top bottom",
        end: "bottom top",
        onEnter: function () { video.play && video.play(); },
        onEnterBack: function () { video.play && video.play(); },
        onLeave: function () { video.pause && video.pause(); },
        onLeaveBack: function () { video.pause && video.pause(); },
      });
    }
    ScrollTrigger.create({
      trigger: inner,
      start: "top 35%",
      end: "top 25%",
      scrub: false,
      toggleActions: "play none none reverse",
      onEnter: function () { inner.setAttribute("data-hide-corners", "true"); },
      onLeaveBack: function () { inner.removeAttribute("data-hide-corners"); },
    });
  }

  // ---------------------------------------------------------------------
  // ProductBanderoleTeaser — source: 1542-a0e881d4feb282e1.js #88352
  // ---------------------------------------------------------------------
  function initProductBanderoleTeaser() {
    var container = byClass(document, "ProductBanderoleTeaser_container__");
    if (!container) return;
    var textWrapInner = byClass(container, "ProductBanderoleTeaser_banderole-text-wrap-inner__");
    var expander = byClass(container, "ProductBanderoleTeaser_expander__");
    var expanderInnerPadding = byClass(container, "ProductBanderoleTeaser_expander-inner-padding__");
    var image = byClass(container, "ProductBanderoleTeaser_image__");

    if (textWrapInner) {
      gsap.to(textWrapInner, {
        x: -800,
        ease: "none",
        scrollTrigger: { trigger: container, start: "top top", end: "+=1500px", scrub: true },
      });
      gsap.to(textWrapInner, {
        opacity: 0,
        ease: "none",
        scrollTrigger: { trigger: container, start: "1000px top", end: "+=500px", scrub: true },
      });
    }
    if (expander) {
      gsap.timeline({
        scrollTrigger: { trigger: container, start: "1000px top", end: "+=500px", scrub: true },
      }).fromTo(expander, { height: 0 }, { height: "auto" });
    }
    if (image) {
      gsap.timeline({
        scrollTrigger: { trigger: container, start: "1000px top", end: "+=500px", scrub: true },
      }).fromTo(image, { scale: 1 }, { scale: 1.4 });
    }
    if (expanderInnerPadding) {
      gsap.timeline({
        scrollTrigger: { trigger: container, start: "1500px top", end: "+=500px", scrub: true },
      }).fromTo(expanderInnerPadding, { translateY: "-100%", opacity: 0 }, { translateY: "0%", opacity: 1 });
    }
    var pinST = ScrollTrigger.create({
      trigger: container,
      start: "top top",
      end: "+=2500",
      scrub: true,
      pin: true,
    });
    if (typeof ResizeObserver !== "undefined") {
      var ro = new ResizeObserver(function () { pinST.refresh(); });
      ro.observe(document.body);
    }
  }

  // ---------------------------------------------------------------------
  // QaSummary — accordion (mobile) + tabs (desktop)
  // source: page-6971e9f2fc543b2c.js #32427
  // ---------------------------------------------------------------------
  function initQaSummary() {
    var container = byClass(document, "QaSummary_container__");
    if (!container) return;

    // Accordion (single-open, CSS grid-template-rows handles the
    // expand/collapse animation off the `hidden` attribute + [hidden] rule
    // in 406df53a73d16c66_5854a04b3a2f9bf5.css).
    var accordionItems = allByClass(container, "QaSummary_accordion-item__");
    accordionItems.forEach(function (item) {
      var btn = byClass(item, "QaSummary_question-button__");
      var panel = byClass(item, "QaSummary_accordion-answer__");
      if (!btn || !panel) return;
      btn.addEventListener("click", function () {
        var isOpen = btn.getAttribute("aria-expanded") === "true";
        accordionItems.forEach(function (other) {
          var otherBtn = byClass(other, "QaSummary_question-button__");
          var otherPanel = byClass(other, "QaSummary_accordion-answer__");
          if (!otherBtn || !otherPanel) return;
          otherBtn.removeAttribute("aria-expanded");
          otherPanel.setAttribute("hidden", "");
        });
        if (!isOpen) {
          btn.setAttribute("aria-expanded", "true");
          panel.removeAttribute("hidden");
        }
      });
    });

    // Tabs (desktop variant of the same data).
    var tabButtons = allByClass(container, "QaSummary_tab-buttons__")[0];
    if (tabButtons) {
      var buttons = qa(tabButtons, 'button[role="tab"]');
      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var panelId = btn.getAttribute("aria-controls");
          var isSelected = btn.getAttribute("aria-selected") === "true";
          buttons.forEach(function (other) {
            other.removeAttribute("aria-selected");
            var otherPanel = document.getElementById(other.getAttribute("aria-controls"));
            if (otherPanel) otherPanel.setAttribute("hidden", "");
          });
          if (!isSelected) {
            btn.setAttribute("aria-selected", "true");
            var panel = document.getElementById(panelId);
            if (panel) panel.removeAttribute("hidden");
          }
        });
      });
    }
  }

  // ---------------------------------------------------------------------
  // RailFlyOver / RailFlyOverModal
  // source: 2769-b0035003defe0b6a.js #9345
  // The flyout's data was already resolved server-side, so the full modal
  // markup (data-is-open="false") is present in the static DOM — we only
  // need to wire up open/close.
  // ---------------------------------------------------------------------
  function initRailFlyOver() {
    var overlay = byClass(document, "RailFlyOverModal_modalOverlay__");
    if (!overlay) return;
    var flyOverContainer = byClass(overlay, "RailFlyOverModal_flyOverContainer__");
    var closeBtn = q(overlay, ".close-button, [button-aria-label='Close']");

    function open() {
      overlay.setAttribute("data-is-open", "true");
      if (flyOverContainer) flyOverContainer.setAttribute("data-is-open", "true");
      document.body.setAttribute("data-railflyover-open", "true");
    }
    function close() {
      overlay.setAttribute("data-is-open", "false");
      if (flyOverContainer) flyOverContainer.setAttribute("data-is-open", "false");
      document.body.removeAttribute("data-railflyover-open");
    }

    // "Select your flavor" cover-up buttons inside ProductRail open the
    // flyover. These are <cosmos-button kind="cover-up"> elements with no
    // href, matched by their visible label (there's no other selector to
    // key off in the static markup).
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest('cosmos-button[kind="cover-up"]');
      if (!btn) return;
      var label = (btn.textContent || "").trim();
      if (label === "Select your flavor") {
        open();
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", close);
    }
    // Clicking the semi-transparent overlay outside the panel closes it.
    if (flyOverContainer) {
      flyOverContainer.addEventListener("click", function (e) {
        if (e.target === flyOverContainer) close();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay.getAttribute("data-is-open") === "true") {
        close();
      }
    });
  }
})();
